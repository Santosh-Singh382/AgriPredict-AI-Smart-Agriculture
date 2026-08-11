export function startOfDay(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

export function endOfDay(date) {
  const d = new Date(date);
  d.setHours(23, 59, 59, 999);
  return d;
}

export function resolveRangeStart(range = '7d', from = null) {
  if (from) return new Date(from);
  const now = new Date();
  switch (range) {
    case '30d':
      return new Date(now.setDate(now.getDate() - 30));
    case '6m':
      return new Date(now.setMonth(now.getMonth() - 6));
    case '1y':
      return new Date(now.setFullYear(now.getFullYear() - 1));
    case 'custom':
      return new Date(now.setDate(now.getDate() - 7));
    default:
      return new Date(now.setDate(now.getDate() - 7));
  }
}

export function resolveRangeEnd(to = null) {
  return to ? endOfDay(to) : new Date();
}

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

export function monthLabel(month) {
  return MONTHS[Math.max(0, Math.min(11, month - 1))];
}
