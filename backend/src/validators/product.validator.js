import { z } from 'zod';
import {
  createListQuerySchema,
  objectIdSchema,
  optionalBooleanQuery,
} from './common.validator.js';

const nullableCategoryId = z.union([objectIdSchema, z.null()]).optional();

const nonNegativePaise = z
  .number()
  .int('Amount must be an integer in paise')
  .min(0, 'Amount cannot be negative');

const nullableNonNegativePaise = z.union([nonNegativePaise, z.null()]).optional();

const nullableGstRate = z
  .union([
    z
      .number()
      .min(0, 'GST rate cannot be negative')
      .max(100, 'GST rate cannot exceed 100%'),
    z.null(),
  ])
  .optional();

export const listProductsQuerySchema = createListQuerySchema(
  ['productName', 'sellingPricePaise', 'gstRate', 'createdAt', 'updatedAt'],
  'createdAt'
).extend({
  categoryId: objectIdSchema.optional(),
  isActive: optionalBooleanQuery,
});

export const createProductBodySchema = z
  .object({
    productName: z
      .string()
      .trim()
      .min(1, 'Product name is required')
      .max(200, 'Product name cannot exceed 200 characters'),
    categoryId: nullableCategoryId.default(null),
    description: z.string().trim().max(1000).optional().default(''),
    hsnSacCode: z.string().trim().max(20).optional().default(''),
    unit: z.string().trim().max(30).optional().default(''),
    purchasePricePaise: nullableNonNegativePaise.default(null),
    sellingPricePaise: nonNegativePaise,
    gstRate: nullableGstRate.default(null),
    isActive: z.boolean().optional().default(true),
  })
  .strict();

export const updateProductBodySchema = z
  .object({
    productName: z
      .string()
      .trim()
      .min(1, 'Product name cannot be empty')
      .max(200, 'Product name cannot exceed 200 characters')
      .optional(),
    categoryId: nullableCategoryId,
    description: z.string().trim().max(1000).optional(),
    hsnSacCode: z.string().trim().max(20).optional(),
    unit: z.string().trim().max(30).optional(),
    purchasePricePaise: nullableNonNegativePaise,
    sellingPricePaise: nonNegativePaise.optional(),
    gstRate: nullableGstRate,
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });
