import cors from 'cors';
import express from 'express';
import { rateLimit } from 'express-rate-limit';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { errorHandler } from './middlewares/errorHandler.js';
import { notFound } from './middlewares/notFound.js';
import v1Routes from './routes/v1/index.js';
import { sendError } from './utils/apiResponse.js';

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
        if (env.corsOrigins.includes(origin)) return callback(null, true);
        return callback(new Error('Not allowed by CORS'));
      },
      methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'X-API-Key'],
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

  // Rate limiting for /api routes (skip health check probe)
  const apiLimiter = rateLimit({
    windowMs: env.rateLimitWindowMs,
    max: env.rateLimitMax,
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

  // Versioned routes
  app.use('/api/v1', v1Routes);

  // 404 & centralized error handling
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
