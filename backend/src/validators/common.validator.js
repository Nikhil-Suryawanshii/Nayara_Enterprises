import mongoose from 'mongoose';
import { z } from 'zod';

export const objectIdSchema = z
  .string()
  .trim()
  .refine((value) => mongoose.Types.ObjectId.isValid(value), {
    message: 'Invalid ID format',
  });

export const idParamSchema = z.object({
  id: objectIdSchema,
});

export const optionalBooleanQuery = z
  .enum(['true', 'false'])
  .transform((val) => val === 'true')
  .optional();

export function createListQuerySchema(allowedSortFields, defaultSortBy = 'createdAt') {
  return z.object({
    page: z.coerce.number().int().min(1).default(1),
    limit: z.coerce.number().int().min(1).max(100).default(20),
    search: z.string().trim().max(150).optional().default(''),
    sortBy: z.enum(allowedSortFields).default(defaultSortBy),
    sortOrder: z.enum(['asc', 'desc']).default('desc'),
  });
}
