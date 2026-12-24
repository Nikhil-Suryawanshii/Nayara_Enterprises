import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const ASSETS_DIR = path.resolve(__dirname, '../assets');
export const FONT_REGULAR_PATH = path.join(ASSETS_DIR, 'fonts', 'NotoSans-Regular.ttf');
export const FONT_BOLD_PATH = path.join(ASSETS_DIR, 'fonts', 'NotoSans-Bold.ttf');
export const DEFAULT_LOGO_PATH = path.join(ASSETS_DIR, 'nayara-logo.png');

export const PAGE = {
  WIDTH: 595.28,
  HEIGHT: 841.89,
  MARGIN_X: 24,
  MARGIN_TOP: 22,
  FOOTER_HEIGHT: 30,
};
export const CONTENT_WIDTH = PAGE.WIDTH - PAGE.MARGIN_X * 2;
export const CONTENT_BOTTOM = PAGE.HEIGHT - PAGE.FOOTER_HEIGHT - 12;

export const COLORS = {
  NAVY: '#0D2A5E',
  GREEN: '#4C8E2B',
  GREEN_LIGHT: '#EAF4E4',
  LIGHT_BG: '#F4F7FA',
  BORDER: '#B8C4D4',
  BORDER_DARK: '#64748B',
  TEXT: '#111827',
  MUTED: '#4B5563',
  DANGER: '#B91C1C',
  AMBER: '#B45309',
  WHITE: '#FFFFFF',
};

const inrFormatter = new Intl.NumberFormat('en-IN', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export function formatPaise(paise, withSymbol = false) {
  const safe = Number.isInteger(paise) ? paise : Math.round(Number(paise || 0));
  const sign = safe < 0 ? '-' : '';
  const formatted = inrFormatter.format(Math.abs(safe) / 100);
  return withSymbol ? `${sign}₹ ${formatted}` : `${sign}${formatted}`;
}

export function formatQty(qty) {
  const n = Number(qty || 0);
  return Number.isInteger(n) ? `${n.toFixed(2)}` : n.toFixed(2);
}

export function formatRatePercent(rate) {
  const n = Number(rate || 0);
  if (n === 0) return 'Exempt';
  return `${n.toFixed(2)} %`;
}

export function formatDateIN(dateInput) {
  if (!dateInput) return '';
  const d = new Date(dateInput);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  })
    .format(d)
    .replace(/\//g, '-');
}

export function formatBusinessAddress(address = {}) {
  const line1 = [address.street, address.road, address.area]
    .map((v) => String(v || '').trim())
    .filter(Boolean)
    .join(', ');
  const cityState = [address.city, address.state]
    .map((v) => String(v || '').trim())
    .filter(Boolean)
    .join(', ');
  const pin = String(address.pincode || '').trim();
  const line2 = cityState && pin ? `${cityState} - ${pin}` : cityState || pin;
  return [line1, line2].filter(Boolean).join(', ');
}

export function hasBankDetails(bank = {}) {
  return Boolean(
    bank.bankName ||
      bank.branch ||
      bank.accountHolderName ||
      bank.accountNumber ||
      bank.ifscCode
  );
}

/**
 * Groups line items by (hsnSacCode, gstRate) directly from saved invoice items snapshot
 * using pure integer paise arithmetic — mirrors the OM Enterprises tax summary table.
 */
export function buildHsnTaxSummary(items = []) {
  const map = new Map();

  for (const item of items) {
    const hsnSacCode = String(item.hsnSacCode || '').trim();
    const gstRate = Number(item.gstRate || 0);
    const key = `${hsnSacCode}__${gstRate}`;

    const row = map.get(key) ?? {
      hsnSacCode,
      gstRate,
      taxableAmountPaise: 0,
      cgstPaise: 0,
      sgstPaise: 0,
      igstPaise: 0,
      totalTaxPaise: 0,
    };

    const cgst = Number(item.cgstAmountPaise || 0);
    const sgst = Number(item.sgstAmountPaise || 0);
    const igst = Number(item.igstAmountPaise || 0);

    row.taxableAmountPaise += Number(item.taxableAmountPaise || 0);
    row.cgstPaise += cgst;
    row.sgstPaise += sgst;
    row.igstPaise += igst;
    row.totalTaxPaise += cgst + sgst + igst;
    map.set(key, row);
  }

  return Array.from(map.values()).sort((a, b) => {
    if (a.gstRate !== b.gstRate) return a.gstRate - b.gstRate;
    return a.hsnSacCode.localeCompare(b.hsnSacCode);
  });
}

export function registerFonts(doc) {
  doc.registerFont('Regular', FONT_REGULAR_PATH);
  doc.registerFont('Bold', FONT_BOLD_PATH);
}

export function drawPageWatermark(doc, logoBuffer) {
  if (!logoBuffer) return;
  const size = 250;
  const x = (PAGE.WIDTH - size) / 2;
  const y = (PAGE.HEIGHT - size) / 2 + 10;
  doc.save();
  doc.opacity(0.055);
  doc.image(logoBuffer, x, y, { fit: [size, size], align: 'center', valign: 'center' });
  doc.restore();
}

export function drawStatusBadge(doc, status) {
  if (status !== 'draft' && status !== 'cancelled') return;
  const label = status === 'draft' ? 'DRAFT' : 'CANCELLED';
  const color = status === 'draft' ? COLORS.AMBER : COLORS.DANGER;

  doc.save();
  doc.translate(PAGE.WIDTH / 2, PAGE.HEIGHT / 2 - 20);
  doc.rotate(-30);
  doc.opacity(0.11);
  doc.font('Bold').fontSize(68).fillColor(color).text(label, -210, -34, {
    width: 420,
    align: 'center',
    lineBreak: false,
  });
  doc.restore();
}

export function drawBrandHeader(doc, invoice, logoBuffer, titleText) {
  const business = invoice.businessSnapshot || {};
  const businessName = (business.businessName || 'NAYARA Enterprises').toUpperCase();
  const addressText = formatBusinessAddress(business.address);
  const startY = PAGE.MARGIN_TOP;

  // Top accent bar matching NAYARA letterhead (navy + green)
  doc.save();
  doc.rect(PAGE.MARGIN_X, startY, CONTENT_WIDTH * 0.72, 3.5).fill(COLORS.NAVY);
  doc.rect(PAGE.MARGIN_X + CONTENT_WIDTH * 0.72, startY, CONTENT_WIDTH * 0.28, 3.5).fill(COLORS.GREEN);
  doc.restore();

  const headerTop = startY + 8;
  let textStartX = PAGE.MARGIN_X + 6;
  let textWidth = CONTENT_WIDTH - 102;

  if (logoBuffer) {
    doc.image(logoBuffer, PAGE.MARGIN_X + 4, headerTop, {
      fit: [62, 62],
      align: 'center',
      valign: 'center',
    });
    textStartX = PAGE.MARGIN_X + 74;
    textWidth = CONTENT_WIDTH - 166;
  }

  // Invoice Title pill on top-right
  const badgeW = 86;
  const badgeX = PAGE.MARGIN_X + CONTENT_WIDTH - badgeW;
  const badgeColor =
    invoice.status === 'cancelled'
      ? COLORS.DANGER
      : invoice.status === 'draft'
        ? COLORS.AMBER
        : COLORS.NAVY;

  doc.save();
  doc.roundedRect(badgeX, headerTop + 2, badgeW, 18, 3).fill(badgeColor);
  doc
    .font('Bold')
    .fontSize(8)
    .fillColor(COLORS.WHITE)
    .text(titleText, badgeX, headerTop + 6.5, { width: badgeW, align: 'center' });
  doc.restore();

  if (invoice.status === 'draft' || invoice.status === 'cancelled') {
    doc
      .font('Bold')
      .fontSize(6.5)
      .fillColor(badgeColor)
      .text(invoice.status.toUpperCase(), badgeX, headerTop + 23, {
        width: badgeW,
        align: 'center',
      });
  }

  // Business name + details (only render fields that actually have values)
  let y = headerTop;
  doc.font('Bold').fontSize(17).fillColor(COLORS.NAVY).text(businessName, textStartX, y, {
    width: textWidth,
    align: 'center',
  });
  y = doc.y + 1;

  if (addressText) {
    doc.font('Regular').fontSize(8).fillColor(COLORS.TEXT).text(addressText, textStartX, y, {
      width: textWidth,
      align: 'center',
    });
    y = doc.y + 1;
  }

  const contactParts = [];
  if (business.mobile) contactParts.push(`Mob: ${business.mobile}`);
  if (business.email) contactParts.push(`Email: ${business.email}`);
  if (contactParts.length > 0) {
    doc
      .font('Regular')
      .fontSize(7.5)
      .fillColor(COLORS.MUTED)
      .text(contactParts.join('  |  '), textStartX, y, { width: textWidth, align: 'center' });
    y = doc.y + 1;
  }

  const taxParts = [];
  if (business.pan) taxParts.push(`PAN: ${business.pan}`);
  if (business.gstin) taxParts.push(`GSTIN: ${business.gstin}`);
  if (taxParts.length > 0) {
    doc
      .font('Bold')
      .fontSize(8)
      .fillColor(COLORS.NAVY)
      .text(taxParts.join('   |   '), textStartX, y, { width: textWidth, align: 'center' });
    y = doc.y + 1;
  }

  const bottomY = Math.max(y + 6, headerTop + 68);
  doc
    .moveTo(PAGE.MARGIN_X, bottomY)
    .lineTo(PAGE.MARGIN_X + CONTENT_WIDTH, bottomY)
    .lineWidth(0.9)
    .strokeColor(COLORS.NAVY)
    .stroke();

  return bottomY;
}

export function drawContinuationHeader(doc, invoice, titleText) {
  const business = invoice.businessSnapshot || {};
  const businessName = (business.businessName || 'NAYARA Enterprises').toUpperCase();
  const invNo = invoice.invoiceNumber || 'DRAFT';
  const y = PAGE.MARGIN_TOP;

  doc.save();
  doc.rect(PAGE.MARGIN_X, y, CONTENT_WIDTH, 20).fill(COLORS.NAVY);
  doc
    .font('Bold')
    .fontSize(8.5)
    .fillColor(COLORS.WHITE)
    .text(`${businessName}  —  ${titleText} (Continued)`, PAGE.MARGIN_X + 8, y + 5.5, {
      width: CONTENT_WIDTH * 0.65,
    });
  doc
    .font('Regular')
    .fontSize(8)
    .fillColor(COLORS.WHITE)
    .text(`Invoice No: ${invNo}`, PAGE.MARGIN_X + CONTENT_WIDTH * 0.65, y + 5.5, {
      width: CONTENT_WIDTH * 0.35 - 8,
      align: 'right',
    });
  doc.restore();

  return y + 26;
}

export function drawPartyBox(doc, x, y, width, height, heading, party = {}) {
  doc
    .rect(x, y, width, height)
    .lineWidth(0.6)
    .strokeColor(COLORS.BORDER_DARK)
    .stroke();

  // Heading strip
  doc.save();
  doc.rect(x + 0.3, y + 0.3, width - 0.6, 15).fill(COLORS.LIGHT_BG);
  doc
    .font('Bold')
    .fontSize(7.5)
    .fillColor(COLORS.NAVY)
    .text(heading, x + 6, y + 4, { width: width - 12 });
  doc.restore();

  let cursorY = y + 19;
  const name = String(party.customerName || '').trim();
  const addr = String(party.address || '').trim();

  if (name) {
    doc.font('Bold').fontSize(8.5).fillColor(COLORS.TEXT).text(name, x + 6, cursorY, {
      width: width - 12,
      lineGap: 1,
    });
    cursorY = doc.y + 1.5;
  }

  if (addr) {
    doc.font('Regular').fontSize(7.5).fillColor(COLORS.MUTED).text(addr, x + 6, cursorY, {
      width: width - 12,
      height: Math.max(12, y + height - 50 - cursorY),
      ellipsis: true,
      lineGap: 1,
    });
  }

  // Bottom-aligned metadata rows (matching OM Enterprises structure)
  const fields = [
    ['Party PAN', party.pan],
    ['Party E-Mail ID', party.email],
    ['Party Mobile No', party.mobile],
    ['GSTIN / UIN', party.gstinUin],
  ];
  let metaY = y + height - 46;
  const labelW = 74;
  for (const [label, val] of fields) {
    doc.font('Regular').fontSize(7).fillColor(COLORS.MUTED).text(label, x + 6, metaY, {
      width: labelW,
    });
    doc
      .font('Regular')
      .fontSize(7)
      .fillColor(COLORS.TEXT)
      .text(`: ${val || ''}`, x + 6 + labelW, metaY, {
        width: width - labelW - 12,
        ellipsis: true,
        lineBreak: false,
      });
    metaY += 10.5;
  }
}

export function drawDeclarationAndBank(doc, y, invoice, ensureSpace) {
  const declaration = String(invoice.declarationSnapshot || '').trim();
  const bank = invoice.bankDetailsSnapshot || {};
  const showBank = hasBankDetails(bank);

  // Measure declaration block height
  if (declaration) {
    doc.font('Regular').fontSize(7.2);
    const declTextH = doc.heightOfString(declaration, {
      width: CONTENT_WIDTH - 12,
      lineGap: 1.5,
    });
    const declBoxH = Math.max(30, declTextH + 22);
    y = ensureSpace(y, declBoxH + 4);

    doc
      .rect(PAGE.MARGIN_X, y, CONTENT_WIDTH, declBoxH)
      .lineWidth(0.6)
      .strokeColor(COLORS.BORDER_DARK)
      .stroke();
    doc
      .font('Bold')
      .fontSize(7.5)
      .fillColor(COLORS.NAVY)
      .text('Declaration', PAGE.MARGIN_X, y + 4, { width: CONTENT_WIDTH, align: 'center' });
    doc
      .font('Regular')
      .fontSize(7.2)
      .fillColor(COLORS.TEXT)
      .text(declaration, PAGE.MARGIN_X + 6, y + 16, {
        width: CONTENT_WIDTH - 12,
        lineGap: 1.5,
      });
    y += declBoxH + 4;
  }

  // Only render Bank Details when at least one bank field is supplied
  if (showBank) {
    const parts = [];
    if (bank.bankName) parts.push(`Bank: ${bank.bankName}`);
    if (bank.branch) parts.push(`Branch: ${bank.branch}`);
    if (bank.accountHolderName) parts.push(`A/C Name: ${bank.accountHolderName}`);
    if (bank.accountNumber) parts.push(`A/C No.: ${bank.accountNumber}`);
    if (bank.ifscCode) parts.push(`IFSC: ${bank.ifscCode}`);
    const bankLine = parts.join('   |   ');

    doc.font('Regular').fontSize(7.3);
    const bankH = Math.max(24, doc.heightOfString(bankLine, { width: CONTENT_WIDTH - 80 }) + 12);
    y = ensureSpace(y, bankH + 4);

    doc.save();
    doc.rect(PAGE.MARGIN_X, y, CONTENT_WIDTH, bankH).fill(COLORS.LIGHT_BG);
    doc
      .rect(PAGE.MARGIN_X, y, CONTENT_WIDTH, bankH)
      .lineWidth(0.6)
      .strokeColor(COLORS.BORDER_DARK)
      .stroke();
    doc
      .font('Bold')
      .fontSize(7.3)
      .fillColor(COLORS.NAVY)
      .text('Bank Details :', PAGE.MARGIN_X + 6, y + 6, { width: 66 });
    doc
      .font('Regular')
      .fontSize(7.3)
      .fillColor(COLORS.TEXT)
      .text(bankLine, PAGE.MARGIN_X + 72, y + 6, { width: CONTENT_WIDTH - 78, lineGap: 1.5 });
    doc.restore();
    y += bankH + 4;
  }

  return y;
}

export function drawFooterSignatures(doc, y, invoice, ensureSpace) {
  const terms = String(invoice.termsSnapshot || '').trim();
  const businessName = (invoice.businessSnapshot?.businessName || 'NAYARA Enterprises').toUpperCase();

  const col1W = Math.round(CONTENT_WIDTH * 0.42);
  const col2W = Math.round(CONTENT_WIDTH * 0.28);
  const col3W = CONTENT_WIDTH - col1W - col2W;

  let termsH = 0;
  if (terms) {
    doc.font('Regular').fontSize(6.9);
    termsH = doc.heightOfString(terms, { width: col1W - 12, lineGap: 1.4 });
  }
  const boxH = Math.max(66, termsH + 22);
  y = ensureSpace(y, boxH);

  // Outer frame + vertical dividers
  doc
    .rect(PAGE.MARGIN_X, y, CONTENT_WIDTH, boxH)
    .lineWidth(0.6)
    .strokeColor(COLORS.BORDER_DARK)
    .stroke();
  doc
    .moveTo(PAGE.MARGIN_X + col1W, y)
    .lineTo(PAGE.MARGIN_X + col1W, y + boxH)
    .stroke();
  doc
    .moveTo(PAGE.MARGIN_X + col1W + col2W, y)
    .lineTo(PAGE.MARGIN_X + col1W + col2W, y + boxH)
    .stroke();

  // Column 1: Terms & Conditions
  doc
    .font('Bold')
    .fontSize(7.5)
    .fillColor(COLORS.NAVY)
    .text('Terms & Conditions', PAGE.MARGIN_X + 6, y + 5, { width: col1W - 12 });
  if (terms) {
    doc
      .font('Regular')
      .fontSize(6.9)
      .fillColor(COLORS.TEXT)
      .text(terms, PAGE.MARGIN_X + 6, y + 17, { width: col1W - 12, lineGap: 1.4 });
  }

  // Column 2: Receiver's Signature
  doc
    .font('Bold')
    .fontSize(7.5)
    .fillColor(COLORS.NAVY)
    .text("Receiver's Signature :", PAGE.MARGIN_X + col1W + 6, y + 5, {
      width: col2W - 12,
    });
  doc
    .moveTo(PAGE.MARGIN_X + col1W + 14, y + boxH - 18)
    .lineTo(PAGE.MARGIN_X + col1W + col2W - 14, y + boxH - 18)
    .lineWidth(0.4)
    .strokeColor(COLORS.BORDER)
    .stroke();

  // Column 3: Authorised Signatory
  const col3X = PAGE.MARGIN_X + col1W + col2W;
  doc
    .font('Bold')
    .fontSize(7.5)
    .fillColor(COLORS.NAVY)
    .text(`for ${businessName}`, col3X + 6, y + 5, {
      width: col3W - 12,
      align: 'center',
    });
  doc
    .font('Bold')
    .fontSize(7.5)
    .fillColor(COLORS.TEXT)
    .text('Authorised Signatory', col3X + 6, y + boxH - 16, {
      width: col3W - 12,
      align: 'center',
    });

  return y + boxH;
}

export function stampAllPageFooters(doc, status) {
  const range = doc.bufferedPageRange();
  for (let i = 0; i < range.count; i += 1) {
    doc.switchToPage(range.start + i);
    drawStatusBadge(doc, status);

    const barY = PAGE.HEIGHT - 22;
    doc.save();
    // Green angled accent on left + Navy full ribbon (matching NAYARA letterhead Image 1)
    doc.rect(0, barY, PAGE.WIDTH, 22).fill(COLORS.NAVY);
    doc
      .moveTo(0, barY)
      .lineTo(42, barY)
      .lineTo(30, barY + 22)
      .lineTo(0, barY + 22)
      .closePath()
      .fill(COLORS.GREEN);

    doc
      .font('Bold')
      .fontSize(7.5)
      .fillColor(COLORS.WHITE)
      .text(
        'Quality  •  Integrity  •  On-Time Supply  •  Customer Satisfaction',
        48,
        barY + 6.5,
        { width: PAGE.WIDTH - 160, lineBreak: false }
      );
    doc
      .font('Regular')
      .fontSize(7.5)
      .fillColor(COLORS.WHITE)
      .text(`Page ${i + 1} of ${range.count}`, PAGE.WIDTH - 104, barY + 6.5, {
        width: 80,
        align: 'right',
        lineBreak: false,
      });
    doc.restore();
  }
}
