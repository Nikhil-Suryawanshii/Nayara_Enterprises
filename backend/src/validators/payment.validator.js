import { z } from 'zod';
import { createListQuerySchema, objectIdSchema } from './common.validator.js';

const isoDateSchema = z
  .string()
  .trim()
  .refine((val) => !Number.isNaN(Date.parse(val)), 'Invalid date format')
  .transform((val) => new Date(val));

export const createPaymentBodySchema = z
  .object({
    invoiceId: objectIdSchema,
    amountPaise: z.number().int('amountPaise must be an integer').positive('Payment amount must be greater than 0'),
    paymentMode: z.enum(['cash', 'upi', 'bank_transfer', 'cheque', 'card', 'other']),
    transactionRef: z.string().trim().max(100).optional().default(''),
    paymentDate: isoDateSchema,
    notes: z.string().trim().max(500).optional().default(''),
  })
  .strict();

export const listPaymentsQuerySchema = createListQuerySchema(
  ['paymentDate', 'amountPaise', 'createdAt'],
  'paymentDate'
).extend({
  invoiceId: objectIdSchema.optional(),
  paymentMode: z.enum(['cash', 'upi', 'bank_transfer', 'cheque', 'card', 'other']).optional(),
  status: z.enum(['completed', 'reversed']).optional(),
  fromDate: isoDateSchema.optional(),
  toDate: isoDateSchema.optional(),
});

export const reportSummaryQuerySchema = z.object({
  fromDate: isoDateSchema.optional(),
  toDate: isoDateSchema.optional(),
  invoiceType: z.enum(['simple', 'gst']).optional(),
});
