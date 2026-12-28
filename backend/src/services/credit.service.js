import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { env } from '../config/env.js';
import {
  BusinessSetting,
  CreditLedger,
  CreditPackage,
  CreditPaymentRequest,
  InvoiceCreditBalance,
} from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { buildPaginationMeta, escapeRegex, getPagination } from '../utils/pagination.js';

export async function getPrimaryBusiness(session = null) {
  const query = BusinessSetting.findOne({ singletonKey: 'NAYARA_PRIMARY' });
  if (session) query.session(session);
  const business = await query.lean();

  if (!business) {
    throw new AppError(
      422,
      'SETTINGS_NOT_FOUND',
      'Business settings must be initialized before using invoice credits.'
    );
  }
  return business;
}

export async function ensureCreditBalanceExists(businessId, session = null) {
  const query = InvoiceCreditBalance.findOne({ businessId });
  if (session) query.session(session);
  const existing = await query.lean();
  if (existing) return existing;

  throw new AppError(
    422,
    'CREDIT_BALANCE_NOT_INITIALIZED',
    'Invoice credit balance has not been initialized. Run "npm run seed:credits" first.'
  );
}

/**
 * Atomically deducts 1 invoice credit inside an active MongoDB transaction session.
 * Never allows negative balance (enforced via availableCredits >= 1 filter)
 * and prevents duplicate deduction on retries via unique CreditLedger.idempotencyKey.
 */
export async function consumeCreditForInvoice({
  businessId,
  invoiceId,
  invoiceNumber,
  session,
}) {
  if (!session) {
    throw new Error('consumeCreditForInvoice requires an active MongoDB session');
  }

  const updatedBalance = await InvoiceCreditBalance.findOneAndUpdate(
    { businessId, availableCredits: { $gte: 1 } },
    { $inc: { availableCredits: -1, totalUsedCredits: 1 } },
    { session, returnDocument: 'after' }
  ).lean();

  if (!updatedBalance) {
    const exists = await InvoiceCreditBalance.exists({ businessId }).session(session);
    if (!exists) {
      throw new AppError(
        422,
        'CREDIT_BALANCE_NOT_INITIALIZED',
        'Invoice credit balance has not been initialized. Run "npm run seed:credits" first.'
      );
    }

    throw new AppError(
      402,
      'INSUFFICIENT_CREDITS',
      'All invoice credits have been used. Please request more credits to issue new invoices.'
    );
  }

  const balanceAfter = updatedBalance.availableCredits;
  const balanceBefore = balanceAfter + 1;
  const invoiceIdStr = String(invoiceId);

  await CreditLedger.create(
    [
      {
        businessId,
        entryType: 'INVOICE_CONSUMED',
        direction: 'debit',
        credits: 1,
        balanceBefore,
        balanceAfter,
        referenceType: 'invoice',
        referenceId: invoiceIdStr,
        invoiceNumber: String(invoiceNumber || '').trim(),
        idempotencyKey: `INVOICE:${invoiceIdStr}`,
        description: `1 credit consumed for invoice ${invoiceNumber}`,
      },
    ],
    { session }
  );

  return updatedBalance;
}

export function buildUpiPaymentDetails() {
  const upiId = env.developerUpiId || '';
  const payeeName = env.developerUpiName || '';
  const qrUrl = env.developerUpiQrUrl || '';

  // Intentionally NO `am=` amount parameter — credit-point-only flow
  let upiIntentUri = '';
  if (upiId) {
    const params = new URLSearchParams({
      pa: upiId,
      ...(payeeName ? { pn: payeeName } : {}),
      cu: 'INR',
      tn: 'NAYARA-Invoice-Credits',
    });
    upiIntentUri = `upi://pay?${params.toString()}`;
  }

  return {
    configured: Boolean(upiId || qrUrl),
    upiId,
    payeeName,
    qrUrl,
    upiIntentUri,
  };
}

function generateRequestId() {
  const now = new Date();
  const y = now.getUTCFullYear();
  const m = String(now.getUTCMonth() + 1).padStart(2, '0');
  const d = String(now.getUTCDate()).padStart(2, '0');
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  return `NYR-PAY-${y}${m}${d}-${rand}`;
}

export async function getCreditSummary() {
  const business = await getPrimaryBusiness();
  const [balance, pendingRequestsCount] = await Promise.all([
    ensureCreditBalanceExists(business._id),
    CreditPaymentRequest.countDocuments({ businessId: business._id, status: 'pending' }),
  ]);

  const isExhausted = balance.availableCredits === 0;
  const isLow = !isExhausted && balance.availableCredits <= balance.lowCreditThreshold;

  return {
    totalGrantedCredits: balance.totalGrantedCredits,
    totalPurchasedCredits: balance.totalPurchasedCredits,
    totalUsedCredits: balance.totalUsedCredits,
    availableCredits: balance.availableCredits,
    lowCreditThreshold: balance.lowCreditThreshold,
    isLow,
    isExhausted,
    lastPurchaseAt: balance.lastPurchaseAt,
    pendingRequestsCount,
  };
}

export async function listActivePackages() {
  const packages = await CreditPackage.find({ isActive: true })
    .sort({ displayOrder: 1, createdAt: 1 })
    .lean();

  return {
    packages,
    upi: buildUpiPaymentDetails(),
  };
}

export async function submitPaymentRequest(payload) {
  const business = await getPrimaryBusiness();
  const pkg = await CreditPackage.findOne({ _id: payload.packageId, isActive: true }).lean();
  if (!pkg) {
    throw new AppError(404, 'PACKAGE_NOT_FOUND', 'Selected credit package is unavailable');
  }

  const normalizedUtr = payload.utrNumber.trim().toUpperCase();
  const duplicateUtr = await CreditPaymentRequest.exists({ utrNumber: normalizedUtr });
  if (duplicateUtr) {
    throw new AppError(
      409,
      'DUPLICATE_UTR',
      'A payment request with this UTR / transaction reference already exists.'
    );
  }

  try {
    const request = await CreditPaymentRequest.create({
      businessId: business._id,
      requestId: generateRequestId(),
      packageId: pkg._id,
      packageName: pkg.packageName,
      credits: pkg.credits,
      paymentMethod: 'upi',
      utrNumber: normalizedUtr,
      payerUpiId: payload.payerUpiId,
      paymentDate: payload.paymentDate,
      notes: payload.notes,
      screenshotUrl: payload.screenshotUrl,
      status: 'pending',
      creditsActivated: false,
    });

    return request.toObject();
  } catch (err) {
    if (err?.code === 11000 && err?.keyPattern?.utrNumber) {
      throw new AppError(
        409,
        'DUPLICATE_UTR',
        'A payment request with this UTR / transaction reference already exists.'
      );
    }
    throw err;
  }
}

export async function listPaymentRequests({ query, scopeToBusiness = true }) {
  const { page, limit, skip } = getPagination(query);
  const filter = {};

  if (scopeToBusiness) {
    const business = await getPrimaryBusiness();
    filter.businessId = business._id;
  }
  if (query.status) filter.status = query.status;
  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [
      { requestId: pattern },
      { utrNumber: pattern },
      { packageName: pattern },
      { payerUpiId: pattern },
    ];
  }

  const sort = { [query.sortBy]: query.sortOrder === 'asc' ? 1 : -1, createdAt: -1 };
  const [items, total] = await Promise.all([
    CreditPaymentRequest.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    CreditPaymentRequest.countDocuments(filter),
  ]);

  return {
    items,
    meta: buildPaginationMeta(total, page, limit),
  };
}

export async function listCreditLedger({ query, forcedEntryType = null }) {
  const business = await getPrimaryBusiness();
  const { page, limit, skip } = getPagination(query);
  const filter = { businessId: business._id };

  if (forcedEntryType) {
    filter.entryType = forcedEntryType;
  } else if (query.entryType) {
    filter.entryType = query.entryType;
  }

  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [
      { invoiceNumber: pattern },
      { referenceId: pattern },
      { description: pattern },
    ];
  }

  const sort = { createdAt: query.sortOrder === 'asc' ? 1 : -1 };
  const [items, total] = await Promise.all([
    CreditLedger.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    CreditLedger.countDocuments(filter),
  ]);

  return {
    items,
    meta: buildPaginationMeta(total, page, limit),
  };
}

/**
 * Developer Admin ONLY — atomically approves a pending payment request and adds credits.
 * Idempotent: concurrent or duplicate approvals can never double-credit.
 */
export async function approvePaymentRequest({ requestId, reviewedBy = 'developer-admin' }) {
  const normalizedId = String(requestId || '').trim().toUpperCase();
  const session = await mongoose.startSession();

  let approvedRequest = null;
  let updatedBalance = null;

  try {
    await session.withTransaction(async () => {
      const existing = await CreditPaymentRequest.findOne({ requestId: normalizedId })
        .session(session)
        .lean();

      if (!existing) {
        throw new AppError(404, 'PAYMENT_REQUEST_NOT_FOUND', 'Payment request not found');
      }
      if (existing.status !== 'pending' || existing.creditsActivated) {
        throw new AppError(
          422,
          'ALREADY_PROCESSED',
          `Payment request has already been processed (status: "${existing.status}")`
        );
      }

      const now = new Date();
      approvedRequest = await CreditPaymentRequest.findOneAndUpdate(
        { requestId: normalizedId, status: 'pending', creditsActivated: false },
        {
          $set: {
            status: 'approved',
            creditsActivated: true,
            activatedAt: now,
            reviewedAt: now,
            reviewedBy: String(reviewedBy || 'developer-admin').trim(),
            rejectionReason: '',
          },
        },
        { session, returnDocument: 'after' }
      ).lean();

      if (!approvedRequest) {
        throw new AppError(409, 'APPROVE_CONFLICT', 'Payment request was already processed');
      }

      updatedBalance = await InvoiceCreditBalance.findOneAndUpdate(
        { businessId: approvedRequest.businessId },
        {
          $inc: {
            availableCredits: approvedRequest.credits,
            totalPurchasedCredits: approvedRequest.credits,
          },
          $set: {
            lastPurchaseAt: now,
          },
        },
        { session, returnDocument: 'after' }
      ).lean();

      if (!updatedBalance) {
        throw new AppError(
          422,
          'CREDIT_BALANCE_NOT_INITIALIZED',
          'Invoice credit balance has not been initialized for this business.'
        );
      }

      const balanceAfter = updatedBalance.availableCredits;
      const balanceBefore = balanceAfter - approvedRequest.credits;

      await CreditLedger.create(
        [
          {
            businessId: approvedRequest.businessId,
            entryType: 'CREDIT_PURCHASE_APPROVED',
            direction: 'credit',
            credits: approvedRequest.credits,
            balanceBefore,
            balanceAfter,
            referenceType: 'payment_request',
            referenceId: approvedRequest.requestId,
            invoiceNumber: '',
            idempotencyKey: `PAYMENT_REQ:${approvedRequest.requestId}`,
            description: `Approved ${approvedRequest.packageName} (UTR: ${approvedRequest.utrNumber})`,
          },
        ],
        { session }
      );
    });
  } finally {
    await session.endSession();
  }

  return { request: approvedRequest, balance: updatedBalance };
}

export async function rejectPaymentRequest({
  requestId,
  rejectionReason,
  reviewedBy = 'developer-admin',
}) {
  const normalizedId = String(requestId || '').trim().toUpperCase();
  const existing = await CreditPaymentRequest.findOne({ requestId: normalizedId }).lean();

  if (!existing) {
    throw new AppError(404, 'PAYMENT_REQUEST_NOT_FOUND', 'Payment request not found');
  }
  if (existing.status !== 'pending') {
    throw new AppError(
      422,
      'ALREADY_PROCESSED',
      `Payment request has already been processed (status: "${existing.status}")`
    );
  }

  const rejected = await CreditPaymentRequest.findOneAndUpdate(
    { requestId: normalizedId, status: 'pending' },
    {
      $set: {
        status: 'rejected',
        rejectionReason: String(rejectionReason || '').trim(),
        reviewedAt: new Date(),
        reviewedBy: String(reviewedBy || 'developer-admin').trim(),
      },
    },
    { returnDocument: 'after' }
  ).lean();

  if (!rejected) {
    throw new AppError(409, 'REJECT_CONFLICT', 'Payment request was already processed');
  }

  return rejected;
}

export async function getDeveloperCreditSummary() {
  const [countsRaw, approvedAggRaw] = await Promise.all([
    CreditPaymentRequest.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    CreditPaymentRequest.aggregate([
      { $match: { status: 'approved' } },
      {
        $group: {
          _id: null,
          approvedPacksCount: { $sum: 1 },
          totalCreditsIssued: { $sum: '$credits' },
        },
      },
    ]),
  ]);

  const countsByStatus = { pending: 0, approved: 0, rejected: 0 };
  for (const row of countsRaw) {
    if (row._id in countsByStatus) countsByStatus[row._id] = row.count;
  }

  const approved = approvedAggRaw[0] ?? { approvedPacksCount: 0, totalCreditsIssued: 0 };
  return {
    countsByStatus,
    approvedPacksCount: approved.approvedPacksCount,
    totalCreditsIssued: approved.totalCreditsIssued,
  };
}

export async function createCreditPackage(payload) {
  return (await CreditPackage.create(payload)).toObject();
}

export async function updateCreditPackage(id, payload) {
  const pkg = await CreditPackage.findByIdAndUpdate(
    id,
    { $set: payload },
    { returnDocument: 'after', runValidators: true }
  ).lean();

  if (!pkg) {
    throw new AppError(404, 'PACKAGE_NOT_FOUND', 'Credit package not found');
  }
  return pkg;
}
