import { z } from 'zod';
import { createListQuerySchema, objectIdSchema } from './common.validator.js';

const isoDateSchema = z
  .string()
  .trim()
  .refine((val) => !Number.isNaN(Date.parse(val)), 'Invalid date format')
  .transform((val) => new Date(val));

const optionalUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine(
    (val) => val === '' || /^https?:\/\/.+/i.test(val),
    'Screenshot URL must start with http:// or https://'
  )
  .optional()
  .default('');

export const submitPaymentRequestBodySchema = z
  .object({
    packageId: objectIdSchema,
    utrNumber: z
      .string()
      .trim()
      .min(4, 'UTR / transaction reference must be at least 4 characters')
      .max(80, 'UTR / transaction reference cannot exceed 80 characters')
      .transform((val) => val.toUpperCase()),
    payerUpiId: z.string().trim().max(120).optional().default(''),
    paymentDate: isoDateSchema,
    notes: z.string().trim().max(500).optional().default(''),
    screenshotUrl: optionalUrlSchema,
  })
  .strict();

export const listPaymentRequestsQuerySchema = createListQuerySchema(
  ['createdAt', 'paymentDate', 'status'],
  'createdAt'
).extend({
  status: z.enum(['pending', 'approved', 'rejected']).optional(),
});

export const listCreditLedgerQuerySchema = createListQuerySchema(['createdAt'], 'createdAt').extend({
  entryType: z
    .enum(['INITIAL_GRANT', 'INVOICE_CONSUMED', 'CREDIT_PURCHASE_APPROVED', 'ADMIN_ADJUSTMENT'])
    .optional(),
});

export const requestIdParamSchema = z.object({
  requestId: z
    .string()
    .trim()
    .min(3)
    .max(60)
    .transform((val) => val.toUpperCase()),
});

export const approvePaymentRequestBodySchema = z
  .object({
    reviewedBy: z.string().trim().max(100).optional().default('developer-admin'),
  })
  .strict();

export const rejectPaymentRequestBodySchema = z
  .object({
    rejectionReason: z
      .string()
      .trim()
      .min(1, 'Rejection reason is required')
      .max(500, 'Rejection reason cannot exceed 500 characters'),
    reviewedBy: z.string().trim().max(100).optional().default('developer-admin'),
  })
  .strict();

export const createCreditPackageBodySchema = z
  .object({
    packageCode: z
      .string()
      .trim()
      .min(2)
      .max(40)
      .transform((v) => v.toUpperCase()),
    packageName: z.string().trim().min(2).max(120),
    description: z.string().trim().max(500).optional().default(''),
    credits: z.number().int().positive('Credits must be a positive integer'),
    displayOrder: z.number().int().min(0).optional().default(1),
    isActive: z.boolean().optional().default(true),
  })
  .strict();

export const updateCreditPackageBodySchema = z
  .object({
    packageName: z.string().trim().min(2).max(120).optional(),
    description: z.string().trim().max(500).optional(),
    credits: z.number().int().positive('Credits must be a positive integer').optional(),
    displayOrder: z.number().int().min(0).optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });
