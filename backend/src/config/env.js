import 'dotenv/config';
import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().min(1).max(65535).default(5001),
  MONGODB_URI: z
    .string()
    .trim()
    .min(1, 'MONGODB_URI is required')
    .refine(
      (val) => val.startsWith('mongodb://') || val.startsWith('mongodb+srv://'),
      'MONGODB_URI must start with mongodb:// or mongodb+srv://'
    ),
  CORS_ORIGIN: z.string().trim().default('http://localhost:5173'),
  API_ACCESS_KEY: z.string().trim().default(''),
  DEVELOPER_API_KEY: z.string().trim().default(''),
  DEVELOPER_UPI_ID: z.string().trim().default(''),
  DEVELOPER_UPI_NAME: z.string().trim().default(''),
  DEVELOPER_UPI_QR_URL: z.string().trim().default(''),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(15 * 60 * 1000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(100),
});

const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  const issues = parsed.error.issues ?? parsed.error.errors ?? [];
  const details = issues
    .map((issue) => `  - ${issue.path.join('.') || 'env'}: ${issue.message}`)
    .join('\n');
  console.error(`Invalid environment configuration:\n${details}`);
  process.exit(1);
}

const data = parsed.data;

if (data.NODE_ENV === 'production' && !data.API_ACCESS_KEY) {
  console.error(
    'Invalid environment configuration:\n  - API_ACCESS_KEY: required in production to prevent an open writable API'
  );
  process.exit(1);
}

const corsOrigins = data.CORS_ORIGIN.split(',')
  .map((origin) =>
    origin
      .trim()
      .replace(/^["']|["']$/g, '')
      .replace(/\/+$/, '')
  )
  .filter(Boolean);

export const env = Object.freeze({
  nodeEnv: data.NODE_ENV,
  isProduction: data.NODE_ENV === 'production',
  isTest: data.NODE_ENV === 'test',
  port: data.PORT,
  mongoUri: data.MONGODB_URI,
  corsOrigins,
  apiAccessKey: data.API_ACCESS_KEY,
  developerApiKey: data.DEVELOPER_API_KEY,
  developerUpiId: data.DEVELOPER_UPI_ID,
  developerUpiName: data.DEVELOPER_UPI_NAME,
  developerUpiQrUrl: data.DEVELOPER_UPI_QR_URL,
  rateLimitWindowMs: data.RATE_LIMIT_WINDOW_MS,
  rateLimitMax: data.RATE_LIMIT_MAX,
});
