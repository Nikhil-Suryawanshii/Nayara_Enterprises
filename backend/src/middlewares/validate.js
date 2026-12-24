import { AppError } from '../utils/AppError.js';

function formatIssues(source, error) {
  const issues = error.issues ?? error.errors ?? [];
  return issues.map((issue) => ({
    field: [source, ...issue.path].filter(Boolean).join('.'),
    message: issue.message,
  }));
}

export function validate(schemas = {}) {
  return (req, _res, next) => {
    const details = [];
    const validated = {};

    for (const source of ['params', 'query', 'body']) {
      const schema = schemas[source];
      if (!schema) continue;

      const result = schema.safeParse(req[source] ?? {});
      if (!result.success) {
        details.push(...formatIssues(source, result.error));
      } else {
        validated[source] = result.data;
        if (source === 'body') {
          req.body = result.data;
        } else if (source === 'params') {
          req.params = result.data;
        }
      }
    }

    if (details.length > 0) {
      return next(new AppError(400, 'VALIDATION_ERROR', 'Invalid request data', details));
    }

    // Store all validated slices safely (Express 5 makes req.query a read-only getter)
    req.validated = validated;
    return next();
  };
}
