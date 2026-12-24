import { z } from 'zod';
import { createListQuerySchema, objectIdSchema } from './common.validator.js';

const optionalTrimmed = (max = 500) => z.string().trim().max(max).optional().default('');

const partySchema = z
  .object({
    customerName: optionalTrimmed(200),
    address: optionalTrimmed(1000),
    pan: z
      .string()
      .trim()
      .transform((v) => v.toUpperCase())
      .refine((v) => v === '' || /^[A-Z]{5}[0-9]{4}[A-Z]$/.test(v), 'Invalid PAN format')
      .optional()
      .default(''),
    email: z
      .string()
      .trim()
      .transform((v) => v.toLowerCase())
      .refine((v) => v === '' || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), 'Invalid email address')
      .optional()
      .default(''),
    mobile: optionalTrimmed(20),
    gstinUin: z
      .string()
      .trim()
      .transform((v) => v.toUpperCase())
      .refine(
        (v) => v === '' || /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(v),
        'Invalid GSTIN/UIN format'
      )
      .optional()
      .default(''),
  })
  .strict();

const invoiceItemInputSchema = z
  .object({
    productId: z.union([objectIdSchema, z.null()]).optional().default(null),
    description: z.string().trim().min(1, 'Item description is required').max(1000),
    hsnSacCode: optionalTrimmed(20),
    quantity: z.coerce.number().positive('Quantity must be greater than 0'),
    unit: optionalTrimmed(30),
    unitPricePaise: z.number().int('unitPricePaise must be an integer').min(0),
    discountPaise: z.number().int('discountPaise must be an integer').min(0).optional().default(0),
    gstRate: z.number().min(0).max(100).nullable().optional(),
  })
  .strict();

const isoDateSchema = z
  .string()
  .trim()
  .refine((val) => !Number.isNaN(Date.parse(val)), 'Invalid date format')
  .transform((val) => new Date(val));

export const calculateInvoiceBodySchema = z
  .object({
    invoiceType: z.enum(['simple', 'gst']),
    pricingMode: z.enum(['exclusive', 'inclusive']).optional().default('exclusive'),
    supplyType: z.enum(['intra_state', 'inter_state']).nullable().optional().default(null),
    items: z.array(invoiceItemInputSchema).min(1, 'At least one item is required'),
    invoiceDiscountPaise: z
      .number()
      .int('invoiceDiscountPaise must be an integer')
      .min(0)
      .optional()
      .default(0),
    applyRoundOff: z.boolean().optional().default(false),
  })
  .strict();

export const createInvoiceBodySchema = z
  .object({
    referenceNumber: optionalTrimmed(100),
    invoiceDate: isoDateSchema,
    dueDate: z.union([isoDateSchema, z.null()]).optional().default(null),
    invoiceType: z.enum(['simple', 'gst']),
    pricingMode: z.enum(['exclusive', 'inclusive']).optional().default('exclusive'),
    supplyType: z.enum(['intra_state', 'inter_state']).nullable().optional().default(null),
    placeOfSupply: optionalTrimmed(100),
    reverseCharge: z.boolean().optional().default(false),
    sameAsBillTo: z.boolean().optional().default(true),
    billTo: partySchema.default(() => ({
      customerName: '',
      address: '',
      pan: '',
      email: '',
      mobile: '',
      gstinUin: '',
    })),
    shippedTo: partySchema.optional(),
    items: z.array(invoiceItemInputSchema).min(1, 'At least one line item is required'),
    invoiceDiscountPaise: z
      .number()
      .int('invoiceDiscountPaise must be an integer')
      .min(0)
      .optional()
      .default(0),
    applyRoundOff: z.boolean().optional().default(false),
    declaration: z.string().trim().max(2000).optional(),
    terms: z.string().trim().max(2000).optional(),
  })
  .strict();

export const updateInvoiceBodySchema = createInvoiceBodySchema;

export const cancelInvoiceBodySchema = z
  .object({
    cancellationReason: z.string().trim().max(500).optional().default(''),
  })
  .strict();

export const listInvoicesQuerySchema = createListQuerySchema(
  ['invoiceDate', 'invoiceNumber', 'grandTotalPaise', 'createdAt', 'updatedAt'],
  'invoiceDate'
).extend({
  status: z.enum(['draft', 'issued', 'partially_paid', 'paid', 'cancelled']).optional(),
  invoiceType: z.enum(['simple', 'gst']).optional(),
  fromDate: isoDateSchema.optional(),
  toDate: isoDateSchema.optional(),
});
