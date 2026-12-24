const ONES = [
  '',
  'One',
  'Two',
  'Three',
  'Four',
  'Five',
  'Six',
  'Seven',
  'Eight',
  'Nine',
  'Ten',
  'Eleven',
  'Twelve',
  'Thirteen',
  'Fourteen',
  'Fifteen',
  'Sixteen',
  'Seventeen',
  'Eighteen',
  'Nineteen',
];

const TENS = [
  '',
  '',
  'Twenty',
  'Thirty',
  'Forty',
  'Fifty',
  'Sixty',
  'Seventy',
  'Eighty',
  'Ninety',
];

function twoDigitsToWords(num) {
  if (num < 20) return ONES[num];
  const ten = Math.floor(num / 10);
  const rest = num % 10;
  return rest > 0 ? `${TENS[ten]} ${ONES[rest]}` : TENS[ten];
}

function threeDigitsToWords(num) {
  const hundred = Math.floor(num / 100);
  const rest = num % 100;
  const parts = [];
  if (hundred > 0) parts.push(`${ONES[hundred]} Hundred`);
  if (rest > 0) parts.push(twoDigitsToWords(rest));
  return parts.join(' ');
}

function integerToIndianWords(num) {
  if (num === 0) return 'Zero';

  const parts = [];
  const crore = Math.floor(num / 10000000);
  let remaining = num % 10000000;
  const lakh = Math.floor(remaining / 100000);
  remaining %= 100000;
  const thousand = Math.floor(remaining / 1000);
  remaining %= 1000;

  if (crore > 0) {
    parts.push(`${integerToIndianWords(crore)} Crore`);
  }
  if (lakh > 0) {
    parts.push(`${twoDigitsToWords(lakh)} Lakh`);
  }
  if (thousand > 0) {
    parts.push(`${twoDigitsToWords(thousand)} Thousand`);
  }
  if (remaining > 0) {
    parts.push(threeDigitsToWords(remaining));
  }

  return parts.join(' ');
}

/**
 * Converts an integer amount in paise to Indian currency words.
 * Example: 125450 -> "Rupees One Thousand Two Hundred Fifty Four and Fifty Paise Only"
 */
export function amountInWords(amountPaise) {
  if (!Number.isInteger(amountPaise) || amountPaise < 0) {
    throw new RangeError('amountPaise must be a non-negative integer');
  }

  const rupees = Math.floor(amountPaise / 100);
  const paise = amountPaise % 100;

  const rupeePart = `Rupees ${integerToIndianWords(rupees)}`;
  if (paise === 0) {
    return `${rupeePart} Only`;
  }
  return `${rupeePart} and ${twoDigitsToWords(paise)} Paise Only`;
}
