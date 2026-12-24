import { Invoice, Payment } from '../models/index.js';

export async function getReportSummary({ fromDate, toDate, invoiceType } = {}) {
  const invoiceMatch = {};
  if (invoiceType) invoiceMatch.invoiceType = invoiceType;
  if (fromDate || toDate) {
    invoiceMatch.invoiceDate = {};
    if (fromDate) invoiceMatch.invoiceDate.$gte = fromDate;
    if (toDate) invoiceMatch.invoiceDate.$lte = toDate;
  }

  const paymentMatch = { status: 'completed' };
  if (fromDate || toDate) {
    paymentMatch.paymentDate = {};
    if (fromDate) paymentMatch.paymentDate.$gte = fromDate;
    if (toDate) paymentMatch.paymentDate.$lte = toDate;
  }

  const [statusCountsRaw, salesAggRaw, paymentsAggRaw, recentInvoices] = await Promise.all([
    Invoice.aggregate([
      { $match: invoiceMatch },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]),
    Invoice.aggregate([
      {
        $match: {
          ...invoiceMatch,
          status: { $in: ['issued', 'partially_paid', 'paid'] },
        },
      },
      {
        $group: {
          _id: null,
          activeInvoiceCount: { $sum: 1 },
          taxableAmountPaise: { $sum: '$taxSummary.taxableAmountPaise' },
          cgstPaise: { $sum: '$taxSummary.cgstPaise' },
          sgstPaise: { $sum: '$taxSummary.sgstPaise' },
          igstPaise: { $sum: '$taxSummary.igstPaise' },
          totalTaxPaise: { $sum: '$taxSummary.totalTaxPaise' },
          grandTotalPaise: { $sum: '$grandTotalPaise' },
          amountPaidPaise: { $sum: '$amountPaidPaise' },
          balanceAmountPaise: { $sum: '$balanceAmountPaise' },
        },
      },
    ]),
    Payment.aggregate([
      { $match: paymentMatch },
      {
        $group: {
          _id: null,
          paymentCount: { $sum: 1 },
          collectedInPeriodPaise: { $sum: '$amountPaise' },
        },
      },
    ]),
    Invoice.find({ ...invoiceMatch, status: { $ne: 'cancelled' } })
      .sort({ invoiceDate: -1, createdAt: -1 })
      .limit(5)
      .select('invoiceNumber invoiceDate invoiceType billTo.customerName grandTotalPaise balanceAmountPaise status')
      .lean(),
  ]);

  const countsByStatus = {
    draft: 0,
    issued: 0,
    partially_paid: 0,
    paid: 0,
    cancelled: 0,
  };
  for (const row of statusCountsRaw) {
    if (row._id in countsByStatus) {
      countsByStatus[row._id] = row.count;
    }
  }

  const sales = salesAggRaw[0] ?? {
    activeInvoiceCount: 0,
    taxableAmountPaise: 0,
    cgstPaise: 0,
    sgstPaise: 0,
    igstPaise: 0,
    totalTaxPaise: 0,
    grandTotalPaise: 0,
    amountPaidPaise: 0,
    balanceAmountPaise: 0,
  };

  const payments = paymentsAggRaw[0] ?? {
    paymentCount: 0,
    collectedInPeriodPaise: 0,
  };

  return {
    filters: {
      fromDate: fromDate ? fromDate.toISOString() : null,
      toDate: toDate ? toDate.toISOString() : null,
      invoiceType: invoiceType ?? null,
    },
    countsByStatus,
    totals: {
      activeInvoiceCount: sales.activeInvoiceCount,
      taxableAmountPaise: sales.taxableAmountPaise,
      cgstPaise: sales.cgstPaise,
      sgstPaise: sales.sgstPaise,
      igstPaise: sales.igstPaise,
      totalTaxPaise: sales.totalTaxPaise,
      grandTotalPaise: sales.grandTotalPaise,
      amountPaidPaise: sales.amountPaidPaise,
      balanceAmountPaise: sales.balanceAmountPaise,
    },
    paymentsInPeriod: {
      paymentCount: payments.paymentCount,
      collectedPaise: payments.collectedInPeriodPaise,
    },
    recentInvoices,
  };
}
