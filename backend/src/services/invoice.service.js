import mongoose from 'mongoose';
import { BusinessSetting, Invoice, Product } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { amountInWords } from '../utils/amountInWords.js';
import { buildPaginationMeta, escapeRegex, getPagination } from '../utils/pagination.js';
import { consumeCreditForInvoice } from './credit.service.js';
import { calculateInvoiceTotals } from './gstCalculator.service.js';
import { allocateInvoiceNumber } from './invoiceNumber.service.js';

const EMPTY_PARTY = {
  customerName: '',
  address: '',
  pan: '',
  email: '',
  mobile: '',
  gstinUin: '',
};

function buildSupplyWarnings(invoice, settings) {
  const warnings = [];
  if (invoice.invoiceType !== 'gst') return warnings;

  const businessGstin = settings?.gstin || invoice.businessSnapshot?.gstin || '';
  const customerGstin = invoice.billTo?.gstinUin || '';

  if (businessGstin.length >= 2 && customerGstin.length >= 2) {
    const sameStateCode = businessGstin.slice(0, 2) === customerGstin.slice(0, 2);
    if (sameStateCode && invoice.supplyType === 'inter_state') {
      warnings.push(
        'Business GSTIN and Bill To GSTIN share the same state code, but supplyType is set to "inter_state". Please verify.'
      );
    } else if (!sameStateCode && invoice.supplyType === 'intra_state') {
      warnings.push(
        'Business GSTIN and Bill To GSTIN have different state codes, but supplyType is set to "intra_state". Please verify.'
      );
    }
  } else if (!settings?.address?.state && !invoice.placeOfSupply) {
    warnings.push(
      'Business state and place of supply are blank. Please review supplyType before filing GST.'
    );
  }

  return warnings;
}

function resolveShippedTo(sameAsBillTo, billTo, shippedTo) {
  if (sameAsBillTo) {
    return { ...EMPTY_PARTY, ...billTo };
  }
  return { ...EMPTY_PARTY, ...(shippedTo ?? {}) };
}

function buildBusinessSnapshot(settings) {
  return {
    businessName: settings.businessName || '',
    address: {
      street: settings.address?.street || '',
      road: settings.address?.road || '',
      area: settings.address?.area || '',
      city: settings.address?.city || '',
      state: settings.address?.state || '',
      pincode: settings.address?.pincode || '',
    },
    mobile: settings.mobile || '',
    email: settings.email || '',
    pan: settings.pan || '',
    gstin: settings.gstin || '',
    logo: {
      url: settings.logo?.url || '',
      key: settings.logo?.key || '',
    },
    showLogo: Boolean(settings.invoiceSettings?.showLogo),
    currency: settings.invoiceSettings?.currency || 'INR',
  };
}

function buildBankSnapshot(settings) {
  return {
    bankName: settings.bankDetails?.bankName || '',
    branch: settings.bankDetails?.branch || '',
    accountHolderName: settings.bankDetails?.accountHolderName || '',
    accountNumber: settings.bankDetails?.accountNumber || '',
    ifscCode: settings.bankDetails?.ifscCode || '',
  };
}

async function ensureReferencedProductsExist(items) {
  const productIds = [
    ...new Set(items.map((item) => item.productId).filter((id) => Boolean(id))),
  ];
  if (productIds.length === 0) return;

  const foundCount = await Product.countDocuments({ _id: { $in: productIds } });
  if (foundCount !== productIds.length) {
    throw new AppError(400, 'PRODUCT_NOT_FOUND', 'One or more selected products do not exist');
  }
}

export async function previewInvoiceCalculation(payload) {
  const calculated = calculateInvoiceTotals(payload);
  return {
    ...calculated,
    amountInWords: amountInWords(calculated.grandTotalPaise),
  };
}

export async function createDraftInvoice(payload) {
  await ensureReferencedProductsExist(payload.items);

  const settings = await BusinessSetting.findOne({ singletonKey: 'NAYARA_PRIMARY' }).lean();
  const billTo = { ...EMPTY_PARTY, ...payload.billTo };
  const shippedTo = resolveShippedTo(payload.sameAsBillTo, billTo, payload.shippedTo);

  const calculated = calculateInvoiceTotals({
    invoiceType: payload.invoiceType,
    pricingMode: payload.pricingMode,
    supplyType: payload.supplyType,
    items: payload.items,
    invoiceDiscountPaise: payload.invoiceDiscountPaise,
    applyRoundOff: payload.applyRoundOff,
  });

  const draft = await Invoice.create({
    // invoiceNumber intentionally omitted on drafts so sparse unique index allows multiple drafts
    referenceNumber: payload.referenceNumber,
    invoiceDate: payload.invoiceDate,
    dueDate: payload.dueDate,
    invoiceType: calculated.invoiceType,
    pricingMode: calculated.pricingMode,
    supplyType: calculated.supplyType,
    placeOfSupply: payload.placeOfSupply,
    reverseCharge: payload.reverseCharge,
    status: 'draft',
    billTo,
    shippedTo,
    sameAsBillTo: payload.sameAsBillTo,
    businessSnapshot: settings ? buildBusinessSnapshot(settings) : {},
    bankDetailsSnapshot: settings ? buildBankSnapshot(settings) : {},
    declarationSnapshot:
      payload.declaration !== undefined
        ? payload.declaration
        : settings?.defaultDeclaration || '',
    termsSnapshot:
      payload.terms !== undefined ? payload.terms : settings?.defaultTerms || '',
    items: calculated.items,
    subtotalPaise: calculated.subtotalPaise,
    invoiceDiscountPaise: calculated.invoiceDiscountPaise,
    taxSummary: calculated.taxSummary,
    taxBreakup: calculated.taxBreakup,
    roundOffPaise: calculated.roundOffPaise,
    grandTotalPaise: calculated.grandTotalPaise,
    amountPaidPaise: 0,
    balanceAmountPaise: 0,
  });

  const warnings = buildSupplyWarnings(draft, settings);
  return {
    invoice: draft.toObject(),
    amountInWords: amountInWords(draft.grandTotalPaise),
    warnings,
  };
}

export async function updateDraftInvoice(id, payload) {
  const existing = await Invoice.findById(id);
  if (!existing) {
    throw new AppError(404, 'INVOICE_NOT_FOUND', 'Invoice not found');
  }
  if (existing.status !== 'draft') {
    throw new AppError(
      422,
      'INVOICE_NOT_EDITABLE',
      `Only draft invoices can be edited (current status: "${existing.status}")`
    );
  }

  await ensureReferencedProductsExist(payload.items);

  const settings = await BusinessSetting.findOne({ singletonKey: 'NAYARA_PRIMARY' }).lean();
  const billTo = { ...EMPTY_PARTY, ...payload.billTo };
  const shippedTo = resolveShippedTo(payload.sameAsBillTo, billTo, payload.shippedTo);

  const calculated = calculateInvoiceTotals({
    invoiceType: payload.invoiceType,
    pricingMode: payload.pricingMode,
    supplyType: payload.supplyType,
    items: payload.items,
    invoiceDiscountPaise: payload.invoiceDiscountPaise,
    applyRoundOff: payload.applyRoundOff,
  });

  const updateFields = {
    referenceNumber: payload.referenceNumber,
    invoiceDate: payload.invoiceDate,
    dueDate: payload.dueDate,
    invoiceType: calculated.invoiceType,
    pricingMode: calculated.pricingMode,
    supplyType: calculated.supplyType,
    placeOfSupply: payload.placeOfSupply,
    reverseCharge: payload.reverseCharge,
    billTo,
    shippedTo,
    sameAsBillTo: payload.sameAsBillTo,
    businessSnapshot: settings ? buildBusinessSnapshot(settings) : existing.businessSnapshot,
    bankDetailsSnapshot: settings ? buildBankSnapshot(settings) : existing.bankDetailsSnapshot,
    declarationSnapshot:
      payload.declaration !== undefined ? payload.declaration : existing.declarationSnapshot,
    termsSnapshot: payload.terms !== undefined ? payload.terms : existing.termsSnapshot,
    items: calculated.items,
    subtotalPaise: calculated.subtotalPaise,
    invoiceDiscountPaise: calculated.invoiceDiscountPaise,
    taxSummary: calculated.taxSummary,
    taxBreakup: calculated.taxBreakup,
    roundOffPaise: calculated.roundOffPaise,
    grandTotalPaise: calculated.grandTotalPaise,
  };

  const updated = await Invoice.findOneAndUpdate(
    { _id: id, status: 'draft' },
    { $set: updateFields },
    { returnDocument: 'after', runValidators: true }
  ).lean();

  if (!updated) {
    throw new AppError(422, 'INVOICE_NOT_EDITABLE', 'Invoice is no longer a draft');
  }

  return {
    invoice: updated,
    amountInWords: amountInWords(updated.grandTotalPaise),
    warnings: buildSupplyWarnings(updated, settings),
  };
}

export async function issueInvoice(id) {
  const existing = await Invoice.findById(id).lean();
  if (!existing) {
    throw new AppError(404, 'INVOICE_NOT_FOUND', 'Invoice not found');
  }
  if (existing.status !== 'draft') {
    throw new AppError(
      422,
      'INVOICE_ALREADY_PROCESSED',
      `Only draft invoices can be issued (current status: "${existing.status}")`
    );
  }

  if (!existing.billTo?.customerName?.trim()) {
    throw new AppError(
      422,
      'BILL_TO_REQUIRED',
      'Customer name in Bill To is required before issuing an invoice'
    );
  }

  if (!Array.isArray(existing.items) || existing.items.length === 0) {
    throw new AppError(422, 'ITEMS_REQUIRED', 'At least one line item is required to issue');
  }

  const settings = await BusinessSetting.findOne({ singletonKey: 'NAYARA_PRIMARY' }).lean();
  if (!settings) {
    throw new AppError(
      422,
      'SETTINGS_NOT_FOUND',
      'Business settings must be initialized before issuing an invoice'
    );
  }

  // Fail fast before opening a transaction if invoice prefix is not configured
  const prefix = String(settings.invoiceSettings?.prefix || '').trim().toUpperCase();
  if (!prefix) {
    throw new AppError(
      422,
      'INVOICE_PREFIX_MISSING',
      'Please configure an invoice prefix in Business Settings before issuing an invoice.'
    );
  }

  // Re-run backend calculation to guarantee totals integrity at issue time
  const calculated = calculateInvoiceTotals({
    invoiceType: existing.invoiceType,
    pricingMode: existing.pricingMode,
    supplyType: existing.supplyType,
    items: existing.items,
    invoiceDiscountPaise: existing.invoiceDiscountPaise,
    applyRoundOff: existing.roundOffPaise !== 0,
  });

  // Execute sequence allocation, invoice issue, credit debit & ledger write atomically.
  // If any step fails (e.g., 0 credits or conflict), the entire transaction rolls back.
  let issued = null;
  let remainingCredits = 0;

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      const lockedDraft = await Invoice.findOne({ _id: id, status: 'draft' })
        .session(session)
        .lean();
      if (!lockedDraft) {
        throw new AppError(
          409,
          'ISSUE_CONFLICT',
          'Invoice was already issued by another request'
        );
      }

      const { financialYear, invoiceNumber } = await allocateInvoiceNumber({
        prefix,
        invoiceDate: lockedDraft.invoiceDate,
        session,
      });

      const updatedBalance = await consumeCreditForInvoice({
        businessId: settings._id,
        invoiceId: lockedDraft._id,
        invoiceNumber,
        session,
      });
      remainingCredits = updatedBalance.availableCredits;

      issued = await Invoice.findOneAndUpdate(
        { _id: id, status: 'draft' },
        {
          $set: {
            invoiceNumber,
            financialYear,
            status: 'issued',
            issuedAt: new Date(),
            businessSnapshot: buildBusinessSnapshot(settings),
            bankDetailsSnapshot: buildBankSnapshot(settings),
            declarationSnapshot: lockedDraft.declarationSnapshot || settings.defaultDeclaration || '',
            termsSnapshot: lockedDraft.termsSnapshot || settings.defaultTerms || '',
            items: calculated.items,
            subtotalPaise: calculated.subtotalPaise,
            invoiceDiscountPaise: calculated.invoiceDiscountPaise,
            taxSummary: calculated.taxSummary,
            taxBreakup: calculated.taxBreakup,
            roundOffPaise: calculated.roundOffPaise,
            grandTotalPaise: calculated.grandTotalPaise,
            amountPaidPaise: 0,
            balanceAmountPaise: calculated.grandTotalPaise,
          },
        },
        { session, returnDocument: 'after', runValidators: true }
      ).lean();

      if (!issued) {
        throw new AppError(409, 'ISSUE_CONFLICT', 'Invoice was already issued by another request');
      }
    });
  } finally {
    await session.endSession();
  }

  return {
    invoice: issued,
    amountInWords: amountInWords(issued.grandTotalPaise),
    remainingCredits,
    warnings: buildSupplyWarnings(issued, settings),
  };
}

export async function cancelInvoice(id, cancellationReason = '') {
  const existing = await Invoice.findById(id).lean();
  if (!existing) {
    throw new AppError(404, 'INVOICE_NOT_FOUND', 'Invoice not found');
  }

  if (existing.status === 'draft') {
    throw new AppError(
      422,
      'CANNOT_CANCEL_DRAFT',
      'Draft invoices have not been issued and cannot be cancelled'
    );
  }
  if (existing.status === 'cancelled') {
    throw new AppError(422, 'ALREADY_CANCELLED', 'Invoice is already cancelled');
  }
  if (existing.amountPaidPaise > 0) {
    throw new AppError(
      422,
      'HAS_RECORDED_PAYMENTS',
      'Cannot cancel an invoice that has recorded payments'
    );
  }

  const cancelled = await Invoice.findOneAndUpdate(
    { _id: id, status: 'issued', amountPaidPaise: 0 },
    {
      $set: {
        status: 'cancelled',
        cancelledAt: new Date(),
        cancellationReason: cancellationReason.trim(),
        balanceAmountPaise: 0,
      },
    },
    { returnDocument: 'after', runValidators: true }
  ).lean();

  if (!cancelled) {
    throw new AppError(409, 'CANCEL_CONFLICT', 'Invoice state changed; please refresh and retry');
  }

  return {
    invoice: cancelled,
    amountInWords: amountInWords(cancelled.grandTotalPaise),
  };
}

export async function listInvoices(query) {
  const { page, limit, skip } = getPagination(query);

  const filter = {};
  if (query.status) filter.status = query.status;
  if (query.invoiceType) filter.invoiceType = query.invoiceType;
  if (query.fromDate || query.toDate) {
    filter.invoiceDate = {};
    if (query.fromDate) filter.invoiceDate.$gte = query.fromDate;
    if (query.toDate) filter.invoiceDate.$lte = query.toDate;
  }
  if (query.search) {
    const pattern = new RegExp(escapeRegex(query.search), 'i');
    filter.$or = [
      { invoiceNumber: pattern },
      { referenceNumber: pattern },
      { 'billTo.customerName': pattern },
      { 'billTo.mobile': pattern },
    ];
  }

  const sort = { [query.sortBy]: query.sortOrder === 'asc' ? 1 : -1, createdAt: -1 };

  const [items, total] = await Promise.all([
    Invoice.find(filter).sort(sort).skip(skip).limit(limit).lean(),
    Invoice.countDocuments(filter),
  ]);

  return {
    items,
    meta: buildPaginationMeta(total, page, limit),
  };
}

export async function getInvoiceById(id) {
  const invoice = await Invoice.findById(id).lean();
  if (!invoice) {
    throw new AppError(404, 'INVOICE_NOT_FOUND', 'Invoice not found');
  }

  return {
    invoice,
    amountInWords: amountInWords(invoice.grandTotalPaise),
  };
}
