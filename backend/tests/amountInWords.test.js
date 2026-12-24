import assert from 'node:assert/strict';
import test from 'node:test';
import { amountInWords } from '../src/utils/amountInWords.js';

test('formats zero paise', () => {
  assert.equal(amountInWords(0), 'Rupees Zero Only');
});

test('formats whole rupees in Indian numbering system', () => {
  assert.equal(amountInWords(100), 'Rupees One Only');
  assert.equal(amountInWords(12500000), 'Rupees One Lakh Twenty Five Thousand Only');
  assert.equal(amountInWords(1000000000), 'Rupees One Crore Only');
});

test('formats rupees and paise together', () => {
  assert.equal(
    amountInWords(125450),
    'Rupees One Thousand Two Hundred Fifty Four and Fifty Paise Only'
  );
});

test('rejects negative or non-integer values', () => {
  assert.throws(() => amountInWords(-1), RangeError);
  assert.throws(() => amountInWords(12.5), RangeError);
});
