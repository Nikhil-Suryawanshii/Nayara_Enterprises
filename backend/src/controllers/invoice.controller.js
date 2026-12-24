import {
  cancelInvoice,
  createDraftInvoice,
  getInvoiceById,
  issueInvoice,
  listInvoices,
  previewInvoiceCalculation,
  updateDraftInvoice,
} from '../services/invoice.service.js';
import { getInvoicePayments } from '../services/payment.service.js';
import { generateInvoicePdfById } from '../services/pdf.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function calculateInvoiceHandler(req, res) {
  const result = await previewInvoiceCalculation(req.validated.body);
  return sendSuccess(res, { data: result });
}

export async function createInvoiceHandler(req, res) {
  const result = await createDraftInvoice(req.validated.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Draft invoice created successfully',
    data: result,
  });
}

export async function listInvoicesHandler(req, res) {
  const { items, meta } = await listInvoices(req.validated.query);
  return sendSuccess(res, { data: items, meta });
}

export async function getInvoiceHandler(req, res) {
  const result = await getInvoiceById(req.validated.params.id);
  return sendSuccess(res, { data: result });
}

export async function updateInvoiceHandler(req, res) {
  const result = await updateDraftInvoice(req.validated.params.id, req.validated.body);
  return sendSuccess(res, {
    message: 'Draft invoice updated successfully',
    data: result,
  });
}

export async function issueInvoiceHandler(req, res) {
  const result = await issueInvoice(req.validated.params.id);
  return sendSuccess(res, {
    message: 'Invoice issued successfully',
    data: result,
  });
}

export async function cancelInvoiceHandler(req, res) {
  const result = await cancelInvoice(
    req.validated.params.id,
    req.validated.body.cancellationReason
  );
  return sendSuccess(res, {
    message: 'Invoice cancelled successfully',
    data: result,
  });
}

export async function getInvoicePaymentsHandler(req, res) {
  const payments = await getInvoicePayments(req.validated.params.id);
  return sendSuccess(res, { data: payments });
}

export async function getInvoicePdfHandler(req, res) {
  const { buffer, filename } = await generateInvoicePdfById(req.validated.params.id);
  const isDownload = req.query.download === 'true';

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader(
    'Content-Disposition',
    `${isDownload ? 'attachment' : 'inline'}; filename="${filename}"`
  );
  res.setHeader('Content-Length', String(buffer.length));
  return res.status(200).send(buffer);
}
