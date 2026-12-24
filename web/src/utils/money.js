const inrFormatter = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/**
 * Formats integer paise to INR string for display only.
 * Never performs tax or invoice total calculation on the frontend.
 */
export function formatPaise(paise, withSymbol = true) {
  const safe = Number.isInteger(paise) ? paise : Math.round(Number(paise || 0));
  const sign = safe < 0 ? '-' : '';
  const text = inrFormatter.format(Math.abs(safe) / 100);
  return withSymbol ? `${sign}₹ ${text}` : `${sign}${text}`;
}

export function paiseToRupeeInput(paise) {
  if (paise === null || paise === undefined) return '';
  return (Number(paise) / 100).toFixed(2);
}

/**
 * Converts a user-entered rupee string (e.g. "125.50") to integer paise (12550).
 */
export function rupeesToPaise(value) {
  if (value === '' || value === null || value === undefined) return null;
  const num = Number(value);
  if (!Number.isFinite(num) || num < 0) return null;
  return Math.round(num * 100);
}
