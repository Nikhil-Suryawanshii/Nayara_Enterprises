import crypto from 'node:crypto';
import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';

function safeEqualStrings(a, b) {
  const digestA = crypto.createHash('sha256').update(a).digest();
  const digestB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(digestA, digestB);
}

/**
 * Protects /api/v1/developer/* routes exclusively for the Developer Admin Platform.
 * Always fails closed if DEVELOPER_API_KEY is not configured — even in development.
 */
export function developerAccessGuard(req, _res, next) {
  if (!env.developerApiKey) {
    return next(
      new AppError(
        503,
        'DEVELOPER_AUTH_NOT_CONFIGURED',
        'Developer admin access key is not configured on the server.'
      )
    );
  }

  const providedKey = req.header('X-Developer-Key');
  if (!providedKey) {
    return next(new AppError(401, 'UNAUTHORIZED', 'Missing X-Developer-Key header'));
  }

  if (!safeEqualStrings(providedKey, env.developerApiKey)) {
    return next(new AppError(403, 'FORBIDDEN', 'Invalid developer access key'));
  }

  return next();
}
