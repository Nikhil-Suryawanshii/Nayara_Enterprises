import { InvoiceSequence } from '../models/index.js';
import { AppError } from '../utils/AppError.js';

/**
 * Computes the Indian financial year (April 1 - March 31) in IST (Asia/Kolkata).
 * Example: 2026-04-01 -> "2026-27", 2026-03-31 -> "2025-26".
 */
export function getIndianFinancialYear(dateInput = new Date()) {
  const date = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(date.getTime())) {
    throw new AppError(400, 'INVALID_DATE', 'Invalid invoiceDate for financial year calculation');
  }

  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
  });
  const parts = Object.fromEntries(
    formatter.formatToParts(date).map((part) => [part.type, part.value])
  );

  const year = Number(parts.year);
  const month = Number(parts.month); // 1..12

  const startYear = month >= 4 ? year : year - 1;
  const endYearShort = String((startYear + 1) % 100).padStart(2, '0');
  return `${startYear}-${endYearShort}`;
}

/**
 * Atomically allocates the next sequential invoice number scoped to (financialYear, prefix).
 * Retries safely if simultaneous first-time upserts race on the unique compound index.
 */
export async function allocateInvoiceNumber({
  prefix,
  invoiceDate,
  padding = 4,
  session = null,
}) {
  const normalizedPrefix = String(prefix ?? '').trim().toUpperCase();
  if (!normalizedPrefix) {
    throw new AppError(
      422,
      'INVOICE_PREFIX_MISSING',
      'Please configure an invoice prefix in Business Settings before issuing an invoice.'
    );
  }

  const financialYear = getIndianFinancialYear(invoiceDate);
  const maxAttempts = session ? 1 : 5;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const options = { returnDocument: 'after', upsert: true };
      if (session) options.session = session;

      const seq = await InvoiceSequence.findOneAndUpdate(
        { financialYear, prefix: normalizedPrefix },
        { $inc: { currentNumber: 1 } },
        options
      ).lean();

      const numberPart = String(seq.currentNumber).padStart(padding, '0');
      return {
        financialYear,
        prefix: normalizedPrefix,
        sequenceNumber: seq.currentNumber,
        invoiceNumber: `${normalizedPrefix}/${financialYear}/${numberPart}`,
      };
    } catch (err) {
      if (err?.code === 11000 && attempt < maxAttempts) {
        continue;
      }
      throw err;
    }
  }

  throw new AppError(
    500,
    'SEQUENCE_ALLOCATION_FAILED',
    'Could not allocate a unique invoice number. Please retry.'
  );
}
