export function getPagination(req, defaultLimit = 20, maxLimit = 100) {
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || defaultLimit, 1), maxLimit);
  return { page, limit, skip: (page - 1) * limit };
}

export function getSort(query, allowedFields = [], defaultSort = '-createdAt') {
  if (!query.sort) return defaultSort;
  const [field, order] = String(query.sort).split(':');
  if (!allowedFields.includes(field)) return defaultSort;
  return { [field]: order === 'asc' ? 1 : -1 };
}
