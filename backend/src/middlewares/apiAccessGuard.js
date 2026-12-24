import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

function safeEqualStrings(a, b) {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

/**
 * Option A private API access guard.
 * Validates the X-API-Key header against API_ACCESS_KEY from backend env vars.
 * If API_ACCESS_KEY is unset in non-production, requests are allowed for local dev convenience.
 */
export function apiAccessGuard(req, _res, next) {
  if (!env.apiAccessKey) {
    if (env.isProduction) {
      return next(new AppError(500, 'AUTH_CONFIG_ERROR', 'API access key is not configured'));
    }
    return next();
  }

  const providedKey = req.header('X-API-Key');
  if (!providedKey) {
    return next(new AppError(401, 'UNAUTHORIZED', 'Missing X-API-Key header'));
  }

  if (!safeEqualStrings(providedKey, env.apiAccessKey)) {
    return next(new AppError(403, 'FORBIDDEN', 'Invalid API access key'));
  }

  return next();
}
