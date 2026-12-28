import cors from 'cors';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import morgan from 'morgan';
import { ensureDBConnected } from './config/db.js';
import { env } from './config/env.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { notFound } from './middlewares/notFound.js';
import v1Routes from './routes/v1/index.js';
import { sendError, sendSuccess } from './utils/apiResponse.js';

export function createApp() {
  const app = express();

  // Required on Render/proxies so rate limiting sees the real client IP
  if (env.isProduction) {
    app.set('trust proxy', 1);
  }

  // Security headers
  app.use(helmet());

  // Strict CORS configuration
  app.use(
    cors({
      origin(origin, callback) {
        // Allow server-to-server, curl, Postman, and mobile apps (no Origin header)
        if (!origin) return callback(null, true);
        const normalizedOrigin = origin.replace(/\/+$/, '');
        if (env.corsOrigins.includes('*') || env.corsOrigins.includes(normalizedOrigin)) {
          return callback(null, true);
        }
        return callback(new Error('Not allowed by CORS'));
      },
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'X-API-Key', 'X-Developer-Key'],
      credentials: false,
    })
  );

  // Request logging
  if (!env.isTest) {
    app.use(morgan(env.isProduction ? 'combined' : 'dev'));
  }

  // Body size limit
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ extended: false, limit: '1mb' }));

  // Rate limiting for /api routes (skip health check probe & allow higher limit in local dev)
  const apiLimiter = rateLimit({
    windowMs: env.rateLimitWindowMs,
    max: env.isProduction ? env.rateLimitMax : Math.max(env.rateLimitMax, 1000),
    standardHeaders: true,
    legacyHeaders: false,
    skip: (req) => req.path === '/v1/health' || req.path === '/v1/health/',
    handler: (_req, res) =>
      sendError(res, {
        statusCode: 429,
        code: 'RATE_LIMITED',
        message: 'Too many requests. Please try again shortly.',
      }),
  });
  app.use('/api', apiLimiter);

  // Friendly root status & quiet favicon handling
  app.get('/', (_req, res) =>
    sendSuccess(res, {
      message: 'NAYARA Enterprises Invoice API is running',
      data: {
        service: 'nayara-invoice-backend',
        health: '/api/v1/health',
      },
    })
  );
  app.get(['/favicon.ico', '/favicon.png'], (_req, res) => res.status(204).end());

  // Versioned routes
  app.use('/api/v1', v1Routes);

  // 404 & centralized error handling
  app.use(notFound);
  app.use(errorHandler);

  return app;
}

// Default export for Vercel's zero-config Express runtime
const defaultApp = createApp();
const SKIP_DB_PATHS = new Set(['/', '/favicon.ico', '/favicon.png']);

export default async function handler(req, res) {
  const pathname = (req.url || '/').split('?')[0];
  if (!SKIP_DB_PATHS.has(pathname)) {
    try {
      await ensureDBConnected(env.mongoUri);
    } catch (err) {
      console.error('[Serverless Handler] Database connection failed:', err.message);
      res.statusCode = 503;
      res.setHeader('Content-Type', 'application/json');
      return res.end(
        JSON.stringify({
          success: false,
          error: {
            code: 'DATABASE_UNAVAILABLE',
            message: 'Database connection is currently unavailable. Please try again shortly.',
          },
        })
      );
    }
  }
  return defaultApp(req, res);
}
