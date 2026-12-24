import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateInvoiceTotals } from '../src/services/gstCalculator.service.js';
import { getIndianFinancialYear } from '../src/services/invoiceNumber.service.js';

test('simple invoice calculates subtotal with zero tax', () => {
  const result = calculateInvoiceTotals({
    invoiceType: 'simple',
    items: [
      { description: 'Item A', quantity: 2, unitPricePaise: 15000 },
      { description: 'Item B', quantity: 1.5, unitPricePaise: 10000, discountPaise: 1000 },
    ],
  });

  assert.equal(result.subtotalPaise, 44000);
  assert.equal(result.taxSummary.totalTaxPaise, 0);
  assert.equal(result.taxBreakup.length, 0);
  assert.equal(result.grandTotalPaise, 44000);
});

test('intra-state GST splits CGST and SGST with deterministic odd-paisa rule', () => {
  // Taxable = 101 paise, GST 5% = 5.05 -> rounds to 5 paise -> CGST = 2, SGST = 3
  const result = calculateInvoiceTotals({
    invoiceType: 'gst',
    supplyType: 'intra_state',
    pricingMode: 'exclusive',
    items: [{ description: 'Odd tax item', quantity: 1, unitPricePaise: 101, gstRate: 5 }],
  });

  const item = result.items[0];
  assert.equal(item.taxableAmountPaise, 101);
  assert.equal(item.cgstRate, 2.5);
  assert.equal(item.sgstRate, 2.5);
  assert.equal(item.cgstAmountPaise, 2);
  assert.equal(item.sgstAmountPaise, 3);
  assert.equal(item.igstAmountPaise, 0);
  assert.equal(item.cgstAmountPaise + item.sgstAmountPaise, 5);
  assert.equal(item.lineTotalPaise, 106);
  assert.equal(result.grandTotalPaise, 106);
});

test('inter-state GST applies full tax to IGST only', () => {
  const result = calculateInvoiceTotals({
    invoiceType: 'gst',
    supplyType: 'inter_state',
    pricingMode: 'exclusive',
    items: [{ description: 'Service', quantity: 2, unitPricePaise: 50000, gstRate: 18 }],
  });

  assert.equal(result.taxSummary.taxableAmountPaise, 100000);
  assert.equal(result.taxSummary.cgstPaise, 0);
  assert.equal(result.taxSummary.sgstPaise, 0);
  assert.equal(result.taxSummary.igstPaise, 18000);
  assert.equal(result.taxSummary.totalTaxPaise, 18000);
  assert.equal(result.grandTotalPaise, 118000);
});

test('multiple GST rates group cleanly in taxBreakup and match taxSummary', () => {
  const result = calculateInvoiceTotals({
    invoiceType: 'gst',
    supplyType: 'intra_state',
    pricingMode: 'exclusive',
    items: [
      { description: 'Rate 5 A', quantity: 1, unitPricePaise: 10000, gstRate: 5 },
      { description: 'Rate 18 A', quantity: 1, unitPricePaise: 20000, gstRate: 18 },
      { description: 'Rate 5 B', quantity: 2, unitPricePaise: 5000, gstRate: 5 },
    ],
  });

  assert.equal(result.taxBreakup.length, 2);
  assert.deepEqual(
    result.taxBreakup.map((row) => row.gstRate),
    [5, 18]
  );
  assert.equal(result.taxBreakup[0].taxableAmountPaise, 20000);
  assert.equal(result.taxBreakup[0].totalTaxPaise, 1000);
  assert.equal(result.taxBreakup[1].taxableAmountPaise, 20000);
  assert.equal(result.taxBreakup[1].totalTaxPaise, 3600);

  const sumTax = result.taxBreakup.reduce((acc, row) => acc + row.totalTaxPaise, 0);
  assert.equal(sumTax, result.taxSummary.totalTaxPaise);
  assert.equal(result.grandTotalPaise, 44600);
});

test('inclusive GST pricing keeps taxable + tax equal to gross line amount', () => {
  // ₹118.00 inclusive of 18% GST => ₹100.00 taxable + ₹18.00 tax
  const exact = calculateInvoiceTotals({
    invoiceType: 'gst',
    supplyType: 'intra_state',
    pricingMode: 'inclusive',
    items: [{ description: 'Inclusive item', quantity: 1, unitPricePaise: 11800, gstRate: 18 }],
  });
  assert.equal(exact.items[0].taxableAmountPaise, 10000);
  assert.equal(exact.taxSummary.totalTaxPaise, 1800);
  assert.equal(exact.grandTotalPaise, 11800);

  // Odd gross amount ₹100.00 inclusive of 18% GST
  const odd = calculateInvoiceTotals({
    invoiceType: 'gst',
    supplyType: 'inter_state',
    pricingMode: 'inclusive',
    items: [{ description: 'Odd inclusive', quantity: 1, unitPricePaise: 10000, gstRate: 18 }],
  });
  assert.equal(
    odd.items[0].taxableAmountPaise + odd.items[0].igstAmountPaise,
    10000
  );
  assert.equal(odd.grandTotalPaise, 10000);
});

test('invoice discount and round-off apply in documented order', () => {
  // Taxable = 10000, GST 18% = 1800, pre-discount = 11800
  // Subtract invoiceDiscount 130 -> 11670 -> roundOff to 11700 (+30 paise)
  const result = calculateInvoiceTotals({
    invoiceType: 'gst',
    supplyType: 'inter_state',
    pricingMode: 'exclusive',
    items: [{ description: 'Item', quantity: 1, unitPricePaise: 10000, gstRate: 18 }],
    invoiceDiscountPaise: 130,
    applyRoundOff: true,
  });

  assert.equal(result.invoiceDiscountPaise, 130);
  assert.equal(result.roundOffPaise, 30);
  assert.equal(result.grandTotalPaise, 11700);
});

test('rejects missing supplyType or gstRate on GST invoices and excessive discounts', () => {
  assert.throws(
    () =>
      calculateInvoiceTotals({
        invoiceType: 'gst',
        items: [{ description: 'X', quantity: 1, unitPricePaise: 1000, gstRate: 18 }],
      }),
    (err) => err.code === 'SUPPLY_TYPE_REQUIRED'
  );

  assert.throws(
    () =>
      calculateInvoiceTotals({
        invoiceType: 'gst',
        supplyType: 'intra_state',
        items: [{ description: 'X', quantity: 1, unitPricePaise: 1000 }],
      }),
    (err) => err.code === 'GST_RATE_REQUIRED'
  );

  assert.throws(
    () =>
      calculateInvoiceTotals({
        invoiceType: 'simple',
        items: [{ description: 'X', quantity: 1, unitPricePaise: 1000, discountPaise: 1500 }],
      }),
    (err) => err.code === 'INVALID_DISCOUNT'
  );
});

test('Indian financial year helper handles April boundary in IST', () => {
  assert.equal(getIndianFinancialYear('2026-03-31T10:00:00+05:30'), '2025-26');
  assert.equal(getIndianFinancialYear('2026-04-01T00:05:00+05:30'), '2026-27');
  assert.equal(getIndianFinancialYear('2026-12-23T12:00:00+05:30'), '2026-27');
});
