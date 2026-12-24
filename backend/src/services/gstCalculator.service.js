import { AppError } from '../utils/AppError.js';

/**
 * Deterministic half-away-from-zero rounding to nearest integer.
 */
export function roundHalfAwayFromZero(value) {
  return Math.sign(value) * Math.round(Math.abs(value));
}

function assertNonNegativeInt(value, fieldName) {
  if (!Number.isInteger(value) || value < 0) {
    throw new AppError(
      400,
      'INVALID_MONEY_VALUE',
      `${fieldName} must be a non-negative integer in paise`
    );
  }
}

/**
 * Reusable backend GST & invoice money calculation engine.
 * All calculations run in integer paise (100 paise = ₹1.00).
 *
 * Documented calculation order:
 * 1. Line gross base = roundHalfAwayFromZero(quantity * unitPricePaise)
 * 2. Line net = line gross base - line discountPaise
 * 3. For `simple`: taxable = line net, all tax fields = 0
 *    For `gst`:
 *      - `exclusive`: taxable = line net, tax = round(taxable * gstRate / 100)
 *      - `inclusive`: taxable = round(line net * 100 / (100 + gstRate)), tax = line net - taxable
 *      - `intra_state`: CGST = floor(tax / 2), SGST = tax - CGST (SGST takes odd paisa)
 *      - `inter_state`: IGST = tax, CGST = 0, SGST = 0
 * 4. Line total = taxable + CGST + SGST + IGST
 * 5. Subtotal = sum of line taxableAmountPaise
 * 6. Pre-discount total = subtotal + totalTaxPaise
 * 7. Post-tax invoice discount subtracted (must be <= pre-discount total)
 * 8. Optional round-off to nearest ₹1.00 (100 paise)
 */
export function calculateInvoiceTotals({
  invoiceType,
  pricingMode = 'exclusive',
  supplyType = null,
  items = [],
  invoiceDiscountPaise = 0,
  applyRoundOff = false,
}) {
  if (invoiceType !== 'simple' && invoiceType !== 'gst') {
    throw new AppError(400, 'VALIDATION_ERROR', 'invoiceType must be "simple" or "gst"');
  }

  if (pricingMode !== 'exclusive' && pricingMode !== 'inclusive') {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'pricingMode must be "exclusive" or "inclusive"'
    );
  }

  if (invoiceType === 'gst' && supplyType !== 'intra_state' && supplyType !== 'inter_state') {
    throw new AppError(
      400,
      'SUPPLY_TYPE_REQUIRED',
      'supplyType ("intra_state" or "inter_state") must be explicitly selected for GST invoices'
    );
  }

  assertNonNegativeInt(invoiceDiscountPaise, 'invoiceDiscountPaise');

  const normalizedSupplyType = invoiceType === 'gst' ? supplyType : null;
  const effectivePricingMode = invoiceType === 'gst' ? pricingMode : 'exclusive';

  const calculatedItems = [];
  const breakupMap = new Map();

  let subtotalPaise = 0;
  let totalCgstPaise = 0;
  let totalSgstPaise = 0;
  let totalIgstPaise = 0;

  items.forEach((rawItem, index) => {
    const qty = Number(rawItem.quantity);
    if (!Number.isFinite(qty) || qty <= 0) {
      throw new AppError(
        400,
        'VALIDATION_ERROR',
        `items.${index}.quantity must be greater than 0`
      );
    }

    const unitPricePaise = rawItem.unitPricePaise ?? 0;
    const discountPaise = rawItem.discountPaise ?? 0;
    assertNonNegativeInt(unitPricePaise, `items.${index}.unitPricePaise`);
    assertNonNegativeInt(discountPaise, `items.${index}.discountPaise`);

    const grossBasePaise = roundHalfAwayFromZero(qty * unitPricePaise);
    if (discountPaise > grossBasePaise) {
      throw new AppError(
        400,
        'INVALID_DISCOUNT',
        `items.${index}.discountPaise cannot exceed line amount (${grossBasePaise} paise)`
      );
    }

    const netLinePaise = grossBasePaise - discountPaise;

    let gstRate = 0;
    let taxableAmountPaise = netLinePaise;
    let cgstRate = 0;
    let sgstRate = 0;
    let igstRate = 0;
    let cgstAmountPaise = 0;
    let sgstAmountPaise = 0;
    let igstAmountPaise = 0;

    if (invoiceType === 'gst') {
      if (rawItem.gstRate === undefined || rawItem.gstRate === null) {
        throw new AppError(
          400,
          'GST_RATE_REQUIRED',
          `items.${index}.gstRate is required for GST invoices`
        );
      }

      gstRate = Number(rawItem.gstRate);
      if (!Number.isFinite(gstRate) || gstRate < 0 || gstRate > 100) {
        throw new AppError(
          400,
          'VALIDATION_ERROR',
          `items.${index}.gstRate must be between 0 and 100`
        );
      }

      let lineTaxPaise = 0;
      if (effectivePricingMode === 'inclusive') {
        taxableAmountPaise = roundHalfAwayFromZero((netLinePaise * 100) / (100 + gstRate));
        lineTaxPaise = netLinePaise - taxableAmountPaise;
      } else {
        taxableAmountPaise = netLinePaise;
        lineTaxPaise = roundHalfAwayFromZero((taxableAmountPaise * gstRate) / 100);
      }

      if (normalizedSupplyType === 'intra_state') {
        cgstRate = gstRate / 2;
        sgstRate = gstRate / 2;
        // Deterministic odd-paisa split: SGST receives the extra 1 paisa if lineTaxPaise is odd
        cgstAmountPaise = Math.floor(lineTaxPaise / 2);
        sgstAmountPaise = lineTaxPaise - cgstAmountPaise;
      } else {
        igstRate = gstRate;
        igstAmountPaise = lineTaxPaise;
      }

      const existing = breakupMap.get(gstRate) ?? {
        gstRate,
        taxableAmountPaise: 0,
        cgstPaise: 0,
        sgstPaise: 0,
        igstPaise: 0,
        totalTaxPaise: 0,
      };
      existing.taxableAmountPaise += taxableAmountPaise;
      existing.cgstPaise += cgstAmountPaise;
      existing.sgstPaise += sgstAmountPaise;
      existing.igstPaise += igstAmountPaise;
      existing.totalTaxPaise += lineTaxPaise;
      breakupMap.set(gstRate, existing);
    }

    const lineTotalPaise =
      taxableAmountPaise + cgstAmountPaise + sgstAmountPaise + igstAmountPaise;

    subtotalPaise += taxableAmountPaise;
    totalCgstPaise += cgstAmountPaise;
    totalSgstPaise += sgstAmountPaise;
    totalIgstPaise += igstAmountPaise;

    calculatedItems.push({
      productId: rawItem.productId ?? null,
      description: String(rawItem.description ?? '').trim(),
      hsnSacCode: String(rawItem.hsnSacCode ?? '').trim(),
      quantity: qty,
      unit: String(rawItem.unit ?? '').trim(),
      unitPricePaise,
      discountPaise,
      taxableAmountPaise,
      gstRate,
      cgstRate,
      cgstAmountPaise,
      sgstRate,
      sgstAmountPaise,
      igstRate,
      igstAmountPaise,
      lineTotalPaise,
    });
  });

  const totalTaxPaise = totalCgstPaise + totalSgstPaise + totalIgstPaise;
  const preDiscountTotalPaise = subtotalPaise + totalTaxPaise;

  if (invoiceDiscountPaise > preDiscountTotalPaise) {
    throw new AppError(
      400,
      'INVALID_DISCOUNT',
      `invoiceDiscountPaise cannot exceed total invoice value (${preDiscountTotalPaise} paise)`
    );
  }

  const beforeRoundOffPaise = preDiscountTotalPaise - invoiceDiscountPaise;
  let roundOffPaise = 0;
  let grandTotalPaise = beforeRoundOffPaise;

  if (applyRoundOff) {
    grandTotalPaise = Math.round(beforeRoundOffPaise / 100) * 100;
    roundOffPaise = grandTotalPaise - beforeRoundOffPaise;
  }

  const taxBreakup = Array.from(breakupMap.values()).sort((a, b) => a.gstRate - b.gstRate);

  return {
    invoiceType,
    pricingMode: effectivePricingMode,
    supplyType: normalizedSupplyType,
    items: calculatedItems,
    subtotalPaise,
    invoiceDiscountPaise,
    taxSummary: {
      taxableAmountPaise: subtotalPaise,
      cgstPaise: totalCgstPaise,
      sgstPaise: totalSgstPaise,
      igstPaise: totalIgstPaise,
      totalTaxPaise,
    },
    taxBreakup,
    roundOffPaise,
    grandTotalPaise,
  };
}
