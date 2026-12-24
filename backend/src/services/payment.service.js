import { Invoice, Payment } from '../models/index.js';
import { AppError } from '../utils/AppError.js';
import { buildPaginationMeta, getPagination } from '../utils/pagination.js';

export async function recordPayment(payload) {
  const { invoiceId, amountPaise, paymentMode, transactionRef, paymentDate, notes } = payload;

  const invoice = await Invoice.findById(invoiceId).lean();
  if (!invoice) {
    throw new AppError(404, 'INVOICE_NOT_FOUND', 'Invoice not found');
  }

  if (invoice.status === 'draft') {
    throw new AppError(422, 'INVOICE_IS_DRAFT', 'Cannot record payment against a draft invoice');
  }
  if (invoice.status === 'cancelled') {
    throw new AppError(
      422,
      'INVOICE_CANCELLED',
      'Cannot record payment against a cancelled invoice'
    );
  }
  if (invoice.status === 'paid' || invoice.balanceAmountPaise === 0) {
    throw new AppError(422, 'INVOICE_ALREADY_PAID', 'Invoice is already fully paid');
  }
  if (amountPaise > invoice.balanceAmountPaise) {
    throw new AppError(
      422,
      'OVERPAYMENT_NOT_ALLOWED',
      `Payment amount (${amountPaise} paise) exceeds remaining balance (${invoice.balanceAmountPaise} paise)`
    );
  }

  const nextStatus = amountPaise === invoice.balanceAmountPaise ? 'paid' : 'partially_paid';

  // Atomic conditional update prevents concurrent overpayment races
  const updatedInvoice = await Invoice.findOneAndUpdate(
    {
      _id: invoiceId,
      status: { $in: ['issued', 'partially_paid'] },
      balanceAmountPaise: { $gte: amountPaise },
    },
    [
      {
        $set: {
          amountPaidPaise: { $add: ['$amountPaidPaise', amountPaise] },
          balanceAmountPaise: { $subtract: ['$balanceAmountPaise', amountPaise] },
          status: {
            $cond: [
              { $eq: [{ $subtract: ['$balanceAmountPaise', amountPaise] }, 0] },
              'paid',
              'partially_paid',
            ],
          },
        },
      },
    ],
    { returnDocument: 'after', updatePipeline: true }
  ).lean();

  if (!updatedInvoice) {
    throw new AppError(
      409,
      'PAYMENT_CONFLICT',
      `Invoice balance changed concurrently before recording ${nextStatus} payment. Please refresh and retry.`
    );
  }

  try {
    const payment = await Payment.create({
      invoiceId,
      amountPaise,
      paymentMode,
      transactionRef,
      paymentDate,
      notes,
      status: 'completed',
    });

    return { payment: payment.toObject(), invoice: updatedInvoice };
  } catch (err) {
    // Roll back invoice balance/status if payment document insert fails
    await Invoice.findByIdAndUpdate(invoiceId, {
      $set: {
        amountPaidPaise: invoice.amountPaidPaise,
        balanceAmountPaise: invoice.balanceAmountPaise,
        status: invoice.status,
      },
    });
    throw err;
  }
}

export async function listPayments(query) {
  const { page, limit, skip } = getPagination(query);

  const filter = {};
  if (query.invoiceId) filter.invoiceId = query.invoiceId;
  if (query.paymentMode) filter.paymentMode = query.paymentMode;
  if (query.status) filter.status = query.status;
  if (query.fromDate || query.toDate) {
    filter.paymentDate = {};
    if (query.fromDate) filter.paymentDate.$gte = query.fromDate;
    if (query.toDate) filter.paymentDate.$lte = query.toDate;
  }

  const sort = { [query.sortBy]: query.sortOrder === 'asc' ? 1 : -1, createdAt: -1 };

  const [items, total] = await Promise.all([
    Payment.find(filter)
      .populate('invoiceId', 'invoiceNumber billTo.customerName grandTotalPaise status')
      .sort(sort)
      .skip(skip)
      .limit(limit)
      .lean(),
    Payment.countDocuments(filter),
  ]);

  return {
    items,
    meta: buildPaginationMeta(total, page, limit),
  };
}

export async function getInvoicePayments(invoiceId) {
  const exists = await Invoice.exists({ _id: invoiceId });
  if (!exists) {
    throw new AppError(404, 'INVOICE_NOT_FOUND', 'Invoice not found');
  }

  const payments = await Payment.find({ invoiceId })
    .sort({ paymentDate: -1, createdAt: -1 })
    .lean();

  return payments;
}
