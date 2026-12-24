import { listPayments, recordPayment } from '../services/payment.service.js';
import { sendSuccess } from '../utils/apiResponse.js';

export async function createPaymentHandler(req, res) {
  const result = await recordPayment(req.validated.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Payment recorded successfully',
    data: result,
  });
}

export async function listPaymentsHandler(req, res) {
  const { items, meta } = await listPayments(req.validated.query);
  return sendSuccess(res, { data: items, meta });
}
