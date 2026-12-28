import {
  approvePaymentRequest,
  createCreditPackage,
  getCreditSummary,
  getDeveloperCreditSummary,
  listActivePackages,
  listCreditLedger,
  listPaymentRequests,
  rejectPaymentRequest,
  submitPaymentRequest,
  updateCreditPackage,
} from '../services/credit.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

// Client handlers (/api/v1/credits/*)
export async function getCreditSummaryHandler(_req, res) {
  const summary = await getCreditSummary();
  return sendSuccess(res, { data: summary });
}

export async function listActivePackagesHandler(_req, res) {
  const data = await listActivePackages();
  return sendSuccess(res, { data });
}

export async function submitPaymentRequestHandler(req, res) {
  const request = await submitPaymentRequest(req.validated.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Payment request submitted. Credits will be added after manual verification.',
    data: request,
  });
}

export async function listMyPaymentRequestsHandler(req, res) {
  const { items, meta } = await listPaymentRequests({
    query: req.validated.query,
    scopeToBusiness: true,
  });
  return sendSuccess(res, { data: items, meta });
}

export async function listCreditUsageHandler(req, res) {
  const { items, meta } = await listCreditLedger({
    query: req.validated.query,
    forcedEntryType: 'INVOICE_CONSUMED',
  });
  return sendSuccess(res, { data: items, meta });
}

export async function listCreditLedgerHandler(req, res) {
  const { items, meta } = await listCreditLedger({
    query: req.validated.query,
    forcedEntryType: null,
  });
  return sendSuccess(res, { data: items, meta });
}

// Developer Admin handlers (/api/v1/developer/*)
export async function listAllPaymentRequestsHandler(req, res) {
  const { items, meta } = await listPaymentRequests({
    query: req.validated.query,
    scopeToBusiness: false,
  });
  return sendSuccess(res, { data: items, meta });
}

export async function approvePaymentRequestHandler(req, res) {
  const result = await approvePaymentRequest({
    requestId: req.validated.params.requestId,
    reviewedBy: req.validated.body.reviewedBy,
  });
  return sendSuccess(res, {
    message: `Approved! Added ${result.request.credits} invoice credits.`,
    data: result,
  });
}

export async function rejectPaymentRequestHandler(req, res) {
  const rejected = await rejectPaymentRequest({
    requestId: req.validated.params.requestId,
    rejectionReason: req.validated.body.rejectionReason,
    reviewedBy: req.validated.body.reviewedBy,
  });
  return sendSuccess(res, {
    message: 'Payment request rejected.',
    data: rejected,
  });
}

export async function getDeveloperCreditSummaryHandler(_req, res) {
  const summary = await getDeveloperCreditSummary();
  return sendSuccess(res, { data: summary });
}

export async function createCreditPackageHandler(req, res) {
  const pkg = await createCreditPackage(req.validated.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Credit package created',
    data: pkg,
  });
}

export async function updateCreditPackageHandler(req, res) {
  const pkg = await updateCreditPackage(req.validated.params.id, req.validated.body);
  return sendSuccess(res, {
    message: 'Credit package updated',
    data: pkg,
  });
}
