export function escapeRegex(value = '') {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

export function getPagination(query = {}) {
  const page = Number.isInteger(query.page) && query.page > 0 ? query.page : 1;
  const limit =
    Number.isInteger(query.limit) && query.limit > 0
      ? Math.min(query.limit, 100)
      : 20;
  const skip = (page - 1) * limit;

  return { page, limit, skip };
}

export function buildPaginationMeta(total, page, limit) {
  return {
    page,
    limit,
    total,
    totalPages: Math.max(1, Math.ceil(total / limit)),
  };
}
