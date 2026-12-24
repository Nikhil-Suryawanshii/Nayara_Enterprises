import { env } from '../config/env.js';
import { AppError } from '../utils/AppError.js';
import { sendError } from '../utils/apiResponse.js';

function formatZodIssues(err) {
  const issues = err.issues ?? err.errors ?? [];
  return issues.map((issue) => ({
    field: issue.path.join('.') || 'request',
    message: issue.message,
  }));
}

export function errorHandler(err, _req, res, _next) {
  // Operational AppError
  if (err instanceof AppError) {
    return sendError(res, {
      statusCode: err.statusCode,
      code: err.code,
      message: err.message,
      details: err.details,
    });
  }

  // Malformed JSON payload from express.json()
  if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
    return sendError(res, {
      statusCode: 400,
      code: 'INVALID_JSON',
      message: 'Malformed JSON request body',
    });
  }

  // Zod validation error
  if (err?.name === 'ZodError') {
    return sendError(res, {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: 'Invalid request payload',
      details: formatZodIssues(err),
    });
  }

  // Mongoose invalid ObjectId / cast error
  if (err?.name === 'CastError') {
    return sendError(res, {
      statusCode: 400,
      code: 'INVALID_ID',
      message: `Invalid value for field "${err.path}"`,
    });
  }

  // Mongoose schema validation error
  if (err?.name === 'ValidationError' && err.errors) {
    const details = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    return sendError(res, {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: 'Database validation failed',
      details,
    });
  }

  // MongoDB duplicate key error
  if (err?.code === 11000) {
    const fields = Object.keys(err.keyPattern ?? err.keyValue ?? {});
    return sendError(res, {
      statusCode: 409,
      code: 'DUPLICATE_KEY',
      message: fields.length
        ? `Duplicate value for field(s): ${fields.join(', ')}`
        : 'A record with the same unique value already exists',
    });
  }

  // CORS origin rejection
  if (err?.message === 'Not allowed by CORS') {
    return sendError(res, {
      statusCode: 403,
      code: 'CORS_FORBIDDEN',
      message: 'Origin is not allowed by CORS policy',
    });
  }

  // Unexpected errors
  console.error('[Unhandled Error]', err);
  return sendError(res, {
    statusCode: 500,
    code: 'INTERNAL_ERROR',
    message: env.isProduction ? 'Internal server error' : err?.message || 'Internal server error',
  });
}
