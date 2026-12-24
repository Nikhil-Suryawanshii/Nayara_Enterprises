import { amountInWords } from '../utils/amountInWords.js';
import {
  COLORS,
  CONTENT_BOTTOM,
  CONTENT_WIDTH,
  PAGE,
  drawBrandHeader,
  drawContinuationHeader,
  drawDeclarationAndBank,
  drawFooterSignatures,
  drawPageWatermark,
  drawPartyBox,
  formatDateIN,
  formatPaise,
  formatQty,
} from './pdfHelpers.js';

const COLUMNS = [
  { key: 'sr', label: 'Sr.', width: 32, align: 'center' },
  { key: 'description', label: 'Description of Goods / Services', width: 265.28, align: 'left' },
  { key: 'qty', label: 'Qty.', width: 54, align: 'right' },
  { key: 'unit', label: 'Unit', width: 46, align: 'center' },
  { key: 'rate', label: 'Rate (₹)', width: 70, align: 'right' },
  { key: 'amount', label: 'Amount (₹)', width: 80, align: 'right' },
];

function drawTableHeader(doc, y) {
  const headerH = 22;
  doc.save();
  doc.rect(PAGE.MARGIN_X, y, CONTENT_WIDTH, headerH).fill(COLORS.NAVY);
  let x = PAGE.MARGIN_X;
  for (const col of COLUMNS) {
    doc.font('Bold').fontSize(7.5).fillColor(COLORS.WHITE).text(col.label, x + 4, y + 6.5, {
      width: col.width - 8,
      align: col.align,
    });
    x += col.width;
  }
  doc.restore();
  return y + headerH;
}

function drawSimpleMeta(doc, y, invoice) {
  const rowH = 32;
  const halfW = CONTENT_WIDTH / 2;
  doc
    .rect(PAGE.MARGIN_X, y, CONTENT_WIDTH, rowH)
    .lineWidth(0.6)
    .strokeColor(COLORS.BORDER_DARK)
    .stroke();
  doc
    .moveTo(PAGE.MARGIN_X + halfW, y)
    .lineTo(PAGE.MARGIN_X + halfW, y + rowH)
    .stroke();

  const invNo = invoice.invoiceNumber || 'DRAFT (Unassigned)';
  const dated = formatDateIN(invoice.invoiceDate);
  const refNo = String(invoice.referenceNumber || '').trim();
  const dueDate = formatDateIN(invoice.dueDate);

  const pair = (x, rowY, label, value, bold = false) => {
    doc.font('Regular').fontSize(7.7).fillColor(COLORS.MUTED).text(label, x + 6, rowY, {
      width: 72,
    });
    doc
      .font(bold ? 'Bold' : 'Regular')
      .fontSize(7.9)
      .fillColor(COLORS.TEXT)
      .text(`: ${value}`, x + 78, rowY, { width: halfW - 86, lineBreak: false });
  };

  pair(PAGE.MARGIN_X, y + 5, 'Invoice No.', invNo, true);
  pair(PAGE.MARGIN_X, y + 17, 'Dated', dated);
  pair(PAGE.MARGIN_X + halfW, y + 5, 'Ref. No.', refNo || '—');
  pair(PAGE.MARGIN_X + halfW, y + 17, 'Due Date', dueDate || '—');

  return y + rowH;
}

export function renderSimpleInvoicePdf(doc, invoice, logoBuffer) {
  const titleText = 'INVOICE';

  const startNewPage = (repeatHeader = false) => {
    doc.addPage();
    drawPageWatermark(doc, logoBuffer);
    let nextY = drawContinuationHeader(doc, invoice, titleText);
    if (repeatHeader) nextY = drawTableHeader(doc, nextY);
    return nextY;
  };

  const ensureSpace = (currentY, neededHeight) => {
    if (currentY + neededHeight > CONTENT_BOTTOM) return startNewPage(false);
    return currentY;
  };

  drawPageWatermark(doc, logoBuffer);
  let y = drawBrandHeader(doc, invoice, logoBuffer, titleText);

  y = drawSimpleMeta(doc, y + 4, invoice);

  const partyH = 98;
  const halfW = CONTENT_WIDTH / 2;
  drawPartyBox(doc, PAGE.MARGIN_X, y, halfW, partyH, 'Billed to :', invoice.billTo);
  drawPartyBox(doc, PAGE.MARGIN_X + halfW, y, halfW, partyH, 'Shipped to :', invoice.shippedTo);
  y += partyH + 6;

  y = drawTableHeader(doc, y, COLUMNS);

  const items = Array.isArray(invoice.items) ? invoice.items : [];
  let totalQty = 0;

  items.forEach((item, index) => {
    totalQty += Number(item.quantity || 0);
    const descText =
      item.discountPaise > 0
        ? `${item.description}\n(Discount: -${formatPaise(item.discountPaise, true)})`
        : String(item.description || '');

    doc.font('Regular').fontSize(7.6);
    const descH = doc.heightOfString(descText, { width: COLUMNS[1].width - 8, lineGap: 1.2 });
    const rowH = Math.max(18, Math.ceil(descH) + 8);

    if (y + rowH > CONTENT_BOTTOM) {
      y = startNewPage(true);
    }

    if (index % 2 === 1) {
      doc.save();
      doc.rect(PAGE.MARGIN_X, y, CONTENT_WIDTH, rowH).fill('#FAFCFE');
      doc.restore();
    }

    doc
      .rect(PAGE.MARGIN_X, y, CONTENT_WIDTH, rowH)
      .lineWidth(0.35)
      .strokeColor(COLORS.BORDER)
      .stroke();

    const vals = [
      String(index + 1),
      descText,
      formatQty(item.quantity),
      item.unit || '',
      formatPaise(item.unitPricePaise),
      formatPaise(item.lineTotalPaise),
    ];

    let x = PAGE.MARGIN_X;
    COLUMNS.forEach((col, i) => {
      doc
        .font(i === COLUMNS.length - 1 ? 'Bold' : 'Regular')
        .fontSize(7.4)
        .fillColor(COLORS.TEXT)
        .text(vals[i], x + 4, y + 4, {
          width: col.width - 8,
          align: col.align,
          lineGap: 1.2,
        });
      x += col.width;
      if (i < COLUMNS.length - 1) {
        doc
          .moveTo(x, y)
          .lineTo(x, y + rowH)
          .lineWidth(0.25)
          .strokeColor('#E2E8F0')
          .stroke();
      }
    });

    y += rowH;
  });

  // Summary block
  y = ensureSpace(y, 82);
  const drawTotalRow = (label, valueStr, bold = false) => {
    doc
      .rect(PAGE.MARGIN_X, y, CONTENT_WIDTH, 16)
      .lineWidth(0.35)
      .strokeColor(COLORS.BORDER)
      .stroke();
    doc
      .font(bold ? 'Bold' : 'Regular')
      .fontSize(7.8)
      .fillColor(COLORS.MUTED)
      .text(label, PAGE.MARGIN_X + 6, y + 4, { width: CONTENT_WIDTH - 110, align: 'right' });
    doc
      .font('Bold')
      .fontSize(7.9)
      .fillColor(COLORS.TEXT)
      .text(valueStr, PAGE.MARGIN_X + CONTENT_WIDTH - 100, y + 4, { width: 92, align: 'right' });
    y += 16;
  };

  drawTotalRow('Subtotal :', formatPaise(invoice.subtotalPaise, true));
  if (invoice.invoiceDiscountPaise > 0) {
    drawTotalRow('Discount :', `- ${formatPaise(invoice.invoiceDiscountPaise, true)}`);
  }
  if (invoice.roundOffPaise !== 0) {
    const sign = invoice.roundOffPaise > 0 ? '+' : '';
    drawTotalRow('Round Off :', `${sign}${formatPaise(invoice.roundOffPaise, true)}`);
  }

  doc.save();
  doc.rect(PAGE.MARGIN_X, y, CONTENT_WIDTH, 22).fill(COLORS.LIGHT_BG);
  doc
    .rect(PAGE.MARGIN_X, y, CONTENT_WIDTH, 22)
    .lineWidth(0.75)
    .strokeColor(COLORS.NAVY)
    .stroke();
  doc
    .font('Bold')
    .fontSize(9)
    .fillColor(COLORS.NAVY)
    .text('Grand Total', PAGE.MARGIN_X + 8, y + 6, { width: 140 });
  doc
    .font('Bold')
    .fontSize(8)
    .fillColor(COLORS.TEXT)
    .text(`${formatQty(totalQty)} Units`, PAGE.MARGIN_X + 160, y + 6, {
      width: 140,
      align: 'center',
    });
  doc
    .font('Bold')
    .fontSize(10)
    .fillColor(COLORS.NAVY)
    .text(formatPaise(invoice.grandTotalPaise, true), PAGE.MARGIN_X + CONTENT_WIDTH - 140, y + 5, {
      width: 132,
      align: 'right',
    });
  doc.restore();
  y += 22;

  // Amount in words
  const wordsText = `Amount in Words : ${amountInWords(invoice.grandTotalPaise)}`;
  doc.font('Bold').fontSize(7.4);
  const wordsH = Math.max(18, doc.heightOfString(wordsText, { width: CONTENT_WIDTH - 12 }) + 7);
  doc
    .rect(PAGE.MARGIN_X, y, CONTENT_WIDTH, wordsH)
    .lineWidth(0.5)
    .strokeColor(COLORS.BORDER_DARK)
    .stroke();
  doc
    .font('Bold')
    .fontSize(7.4)
    .fillColor(COLORS.TEXT)
    .text(wordsText, PAGE.MARGIN_X + 6, y + 4.5, { width: CONTENT_WIDTH - 12 });
  y += wordsH + 8;

  y = drawDeclarationAndBank(doc, y, invoice, ensureSpace);
  drawFooterSignatures(doc, y, invoice, ensureSpace);
}
