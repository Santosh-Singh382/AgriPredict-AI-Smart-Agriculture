export function getPasswordStrength(password) {
  if (!password) return { score: 0, label: 'No password', color: 'bg-slate-300 dark:bg-slate-600' };

  let score = 0;
  if (password.length >= 8) score += 1;
  if (password.length >= 12) score += 1;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score += 1;
  if (/\d/.test(password) && /[^A-Za-z0-9]/.test(password)) score += 1;

  const configs = [
    { label: 'Too weak', color: 'bg-red-500' },
    { label: 'Weak', color: 'bg-red-500' },
    { label: 'Fair', color: 'bg-amber-500' },
    { label: 'Good', color: 'bg-yellow-400' },
    { label: 'Strong', color: 'bg-primary-500' },
  ];

  return { score, ...configs[score] };
}

export const PHONE_REGEX = /^\+?[1-9]\d{9,14}$/;
