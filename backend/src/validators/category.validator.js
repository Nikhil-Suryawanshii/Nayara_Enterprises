import { z } from 'zod';
import { createListQuerySchema, optionalBooleanQuery } from './common.validator.js';

export const listCategoriesQuerySchema = createListQuerySchema(
  ['categoryName', 'createdAt', 'updatedAt'],
  'categoryName'
).extend({
  isActive: optionalBooleanQuery,
});

export const createCategoryBodySchema = z
  .object({
    categoryName: z
      .string()
      .trim()
      .min(1, 'Category name is required')
      .max(100, 'Category name cannot exceed 100 characters'),
    description: z.string().trim().max(500).optional().default(''),
    isActive: z.boolean().optional().default(true),
  })
  .strict();

export const updateCategoryBodySchema = z
  .object({
    categoryName: z
      .string()
      .trim()
      .min(1, 'Category name cannot be empty')
      .max(100, 'Category name cannot exceed 100 characters')
      .optional(),
    description: z.string().trim().max(500).optional(),
    isActive: z.boolean().optional(),
  })
  .strict()
  .refine((data) => Object.keys(data).length > 0, {
    message: 'At least one field must be provided for update',
  });
