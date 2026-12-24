import { amountInWords } from '../utils/amountInWords.js';
import {
  COLORS,
  CONTENT_BOTTOM,
  CONTENT_WIDTH,
  PAGE,
  buildHsnTaxSummary,
  drawBrandHeader,
  drawContinuationHeader,
  drawDeclarationAndBank,
  drawFooterSignatures,
  drawPageWatermark,
  drawPartyBox,
  formatDateIN,
  formatPaise,
  formatQty,
  formatRatePercent,
} from './pdfHelpers.js';

function getColumns(isInterState) {
  if (isInterState) {
    return [
      { key: 'description', label: 'Description of Goods', width: 189.28, align: 'left' },
      { key: 'hsn', label: 'HSN/SAC\nCode', width: 56, align: 'center' },
      { key: 'qty', label: 'Qty.', width: 44, align: 'right' },
      { key: 'unit', label: 'Unit', width: 38, align: 'center' },
      { key: 'price', label: 'Price', width: 56, align: 'right' },
      { key: 'igstRate', label: 'IGST\nRate', width: 38, align: 'center' },
      { key: 'igstAmt', label: 'IGST\nAmount', width: 54, align: 'right' },
      { key: 'amount', label: 'Amount (₹)', width: 72, align: 'right' },
    ];
  }

  return [
    { key: 'description', label: 'Description of Goods', width: 151.28, align: 'left' },
    { key: 'hsn', label: 'HSN/SAC\nCode', width: 48, align: 'center' },
    { key: 'qty', label: 'Qty.', width: 38, align: 'right' },
    { key: 'unit', label: 'Unit', width: 32, align: 'center' },
    { key: 'price', label: 'Price', width: 48, align: 'right' },
    { key: 'cgstRate', label: 'CGST\nRate', width: 34, align: 'center' },
    { key: 'cgstAmt', label: 'CGST\nAmount', width: 46, align: 'right' },
    { key: 'sgstRate', label: 'SGST\nRate', width: 34, align: 'center' },
    { key: 'sgstAmt', label: 'SGST\nAmount', width: 46, align: 'right' },
    { key: 'amount', label: 'Amount (₹)', width: 70, align: 'right' },
  ];
}

function drawTableHeader(doc, y, columns) {
  const headerH = 26;
  doc.save();
  doc.rect(PAGE.MARGIN_X, y, CONTENT_WIDTH, headerH).fill(COLORS.NAVY);

  let x = PAGE.MARGIN_X;
  for (const col of columns) {
    doc
      .font('Bold')
      .fontSize(6.6)
      .fillColor(COLORS.WHITE)
      .text(col.label, x + 2, y + (col.label.includes('\n') ? 4.5 : 8.5), {
        width: col.width - 4,
        align: col.align,
        lineGap: 1,
      });
    x += col.width;
    if (x < PAGE.MARGIN_X + CONTENT_WIDTH - 0.5) {
      doc
        .moveTo(x, y)
        .lineTo(x, y + headerH)
        .lineWidth(0.3)
        .strokeColor('#3B5998')
        .stroke();
    }
  }
  doc.restore();
  return y + headerH;
}

function drawMetadataRow(doc, y, invoice) {
  const rowH = 38;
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
  const placeOfSupply =
    invoice.placeOfSupply ||
    invoice.businessSnapshot?.address?.state ||
    (invoice.supplyType === 'inter_state' ? 'Inter-State' : 'Intra-State');
  const reverseCharge = invoice.reverseCharge ? 'Y' : 'N';
  const pricingLabel = invoice.pricingMode === 'inclusive' ? 'Tax Inclusive' : 'Tax Exclusive';

  const drawPair = (x, rowY, label, value, boldVal = false) => {
    doc.font('Regular').fontSize(7.5).fillColor(COLORS.MUTED).text(label, x + 6, rowY, {
      width: 78,
    });
    doc
      .font(boldVal ? 'Bold' : 'Regular')
      .fontSize(7.7)
      .fillColor(COLORS.TEXT)
      .text(`: ${value}`, x + 84, rowY, { width: halfW - 92, lineBreak: false, ellipsis: true });
  };

  drawPair(PAGE.MARGIN_X, y + 5, 'Invoice No.', invNo, true);
  drawPair(PAGE.MARGIN_X, y + 16, 'Dated', dated, false);
  drawPair(
    PAGE.MARGIN_X,
    y + 27,
    refNo ? 'Ref. No.' : 'Due Date',
    refNo ? refNo : dueDate || '—',
    false
  );

  drawPair(PAGE.MARGIN_X + halfW, y + 5, 'Place of Supply', placeOfSupply, true);
  drawPair(PAGE.MARGIN_X + halfW, y + 16, 'Reverse Charge', reverseCharge, false);
  drawPair(PAGE.MARGIN_X + halfW, y + 27, 'Pricing Mode', pricingLabel, false);

  return y + rowH;
}

function drawTaxSummaryTable(doc, y, invoice, isInterState, ensureSpace) {
  const rows = buildHsnTaxSummary(invoice.items);
  if (rows.length === 0) return y;

  const cols = isInterState
    ? [
        { label: 'HSN/SAC', width: 100, align: 'left' },
        { label: 'Tax Rate', width: 80, align: 'center' },
        { label: 'Taxable Amt.', width: 127.28, align: 'right' },
        { label: 'IGST Amt.', width: 120, align: 'right' },
        { label: 'Total Tax', width: 120, align: 'right' },
      ]
    : [
        { label: 'HSN/SAC', width: 92, align: 'left' },
        { label: 'Tax Rate', width: 65, align: 'center' },
        { label: 'Taxable Amt.', width: 102.28, align: 'right' },
        { label: 'CGST Amt.', width: 96, align: 'right' },
        { label: 'SGST Amt.', width: 96, align: 'right' },
        { label: 'Total Tax', width: 96, align: 'right' },
      ];

  const neededHeight = 15 + rows.length * 13 + 15 + 4;
  y = ensureSpace(y, neededHeight);

  // Header
  doc.save();
  doc.rect(PAGE.MARGIN_X, y, CONTENT_WIDTH, 15).fill(COLORS.LIGHT_BG);
  doc
    .rect(PAGE.MARGIN_X, y, CONTENT_WIDTH, 15)
    .lineWidth(0.6)
    .strokeColor(COLORS.BORDER_DARK)
    .stroke();
  let x = PAGE.MARGIN_X;
  for (const col of cols) {
    doc.font('Bold').fontSize(6.9).fillColor(COLORS.NAVY).text(col.label, x + 4, y + 4, {
      width: col.width - 8,
      align: col.align,
    });
    x += col.width;
  }
  doc.restore();
  y += 15;

  let sumTaxable = 0;
  let sumCgst = 0;
  let sumSgst = 0;
  let sumIgst = 0;
  let sumTotal = 0;

  for (const row of rows) {
    sumTaxable += row.taxableAmountPaise;
    sumCgst += row.cgstPaise;
    sumSgst += row.sgstPaise;
    sumIgst += row.igstPaise;
    sumTotal += row.totalTaxPaise;

    const rateLabel = row.gstRate === 0 ? 'Exempt' : `${row.gstRate}%`;
    const values = isInterState
      ? [
          row.hsnSacCode || '',
          rateLabel,
          formatPaise(row.taxableAmountPaise),
          row.gstRate === 0 ? '--' : formatPaise(row.igstPaise),
          formatPaise(row.totalTaxPaise),
        ]
      : [
          row.hsnSacCode || '',
          rateLabel,
          formatPaise(row.taxableAmountPaise),
          row.gstRate === 0 ? '--' : formatPaise(row.cgstPaise),
          row.gstRate === 0 ? '--' : formatPaise(row.sgstPaise),
          formatPaise(row.totalTaxPaise),
        ];

    doc
      .rect(PAGE.MARGIN_X, y, CONTENT_WIDTH, 13)
      .lineWidth(0.4)
      .strokeColor(COLORS.BORDER)
      .stroke();
    x = PAGE.MARGIN_X;
    cols.forEach((col, i) => {
      doc.font('Regular').fontSize(6.8).fillColor(COLORS.TEXT).text(values[i], x + 4, y + 3, {
        width: col.width - 8,
        align: col.align,
        lineBreak: false,
      });
      x += col.width;
    });
    y += 13;
  }

  // Totals row
  const totalsValues = isInterState
    ? [
        'Total',
        '',
        formatPaise(sumTaxable),
        formatPaise(sumIgst),
        formatPaise(sumTotal),
      ]
    : [
        'Total',
        '',
        formatPaise(sumTaxable),
        formatPaise(sumCgst),
        formatPaise(sumSgst),
        formatPaise(sumTotal),
      ];

  doc.save();
  doc.rect(PAGE.MARGIN_X, y, CONTENT_WIDTH, 15).fill(COLORS.GREEN_LIGHT);
  doc
    .rect(PAGE.MARGIN_X, y, CONTENT_WIDTH, 15)
    .lineWidth(0.6)
    .strokeColor(COLORS.BORDER_DARK)
    .stroke();
  x = PAGE.MARGIN_X;
  cols.forEach((col, i) => {
    doc.font('Bold').fontSize(7.1).fillColor(COLORS.NAVY).text(totalsValues[i], x + 4, y + 3.8, {
      width: col.width - 8,
      align: col.align,
      lineBreak: false,
    });
    x += col.width;
  });
  doc.restore();

  return y + 19;
}

export function renderGstInvoicePdf(doc, invoice, logoBuffer) {
  const isInterState = invoice.supplyType === 'inter_state';
  const titleText = 'TAX INVOICE';
  const columns = getColumns(isInterState);

  const startNewPage = (repeatHeader = false) => {
    doc.addPage();
    drawPageWatermark(doc, logoBuffer);
    let nextY = drawContinuationHeader(doc, invoice, titleText);
    if (repeatHeader) {
      nextY = drawTableHeader(doc, nextY, columns);
    }
    return nextY;
  };

  const ensureSpace = (currentY, neededHeight) => {
    if (currentY + neededHeight > CONTENT_BOTTOM) {
      return startNewPage(false);
    }
    return currentY;
  };

  // Page 1 setup
  drawPageWatermark(doc, logoBuffer);
  let y = drawBrandHeader(doc, invoice, logoBuffer, titleText);

  y = drawMetadataRow(doc, y + 4, invoice);

  const partyH = 98;
  const halfW = CONTENT_WIDTH / 2;
  drawPartyBox(doc, PAGE.MARGIN_X, y, halfW, partyH, 'Billed to :', invoice.billTo);
  drawPartyBox(doc, PAGE.MARGIN_X + halfW, y, halfW, partyH, 'Shipped to :', invoice.shippedTo);
  y += partyH + 5;

  // Items table header
  y = drawTableHeader(doc, y, columns);

  const items = Array.isArray(invoice.items) ? invoice.items : [];
  let totalQty = 0;

  items.forEach((item, index) => {
    totalQty += Number(item.quantity || 0);

    const descWidth = columns[0].width - 6;
    const descText =
      item.discountPaise > 0
        ? `${item.description}\n(Discount: -${formatPaise(item.discountPaise, true)})`
        : String(item.description || '');

    doc.font('Regular').fontSize(6.9);
    const descH = doc.heightOfString(descText, { width: descWidth, lineGap: 1 });
    const rowH = Math.max(16, Math.ceil(descH) + 7);

    if (y + rowH > CONTENT_BOTTOM) {
      y = startNewPage(true);
    }

    // Subtle zebra tint
    if (index % 2 === 1) {
      doc.save();
      doc.rect(PAGE.MARGIN_X, y, CONTENT_WIDTH, rowH).fill('#FAFCFE');
      doc.restore();
    }

    const rowValues = isInterState
      ? [
          descText,
          item.hsnSacCode || '',
          formatQty(item.quantity),
          item.unit || '',
          formatPaise(item.unitPricePaise),
          formatRatePercent(item.igstRate),
          formatPaise(item.igstAmountPaise),
          formatPaise(item.lineTotalPaise),
        ]
      : [
          descText,
          item.hsnSacCode || '',
          formatQty(item.quantity),
          item.unit || '',
          formatPaise(item.unitPricePaise),
          formatRatePercent(item.cgstRate),
          formatPaise(item.cgstAmountPaise),
          formatRatePercent(item.sgstRate),
          formatPaise(item.sgstAmountPaise),
          formatPaise(item.lineTotalPaise),
        ];

    // Row border & column dividers
    doc
      .rect(PAGE.MARGIN_X, y, CONTENT_WIDTH, rowH)
      .lineWidth(0.35)
      .strokeColor(COLORS.BORDER)
      .stroke();

    let x = PAGE.MARGIN_X;
    columns.forEach((col, i) => {
      doc
        .font(i === columns.length - 1 ? 'Bold' : 'Regular')
        .fontSize(6.7)
        .fillColor(COLORS.TEXT)
        .text(rowValues[i], x + 2.5, y + 3.5, {
          width: col.width - 5,
          align: col.align,
          lineGap: 1,
        });
      x += col.width;
      if (i < columns.length - 1) {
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

  // Grand total strip (matching OM Enterprises "Grand Total | 379.00 Units | Amount")
  const hasAdjustments = invoice.invoiceDiscountPaise > 0 || invoice.roundOffPaise !== 0;
  const summaryRowsHeight = 20 + (hasAdjustments ? 28 : 0) + 18;
  y = ensureSpace(y, summaryRowsHeight);

  if (hasAdjustments) {
    const drawAdjRow = (label, valueStr) => {
      doc
        .rect(PAGE.MARGIN_X, y, CONTENT_WIDTH, 14)
        .lineWidth(0.35)
        .strokeColor(COLORS.BORDER)
        .stroke();
      doc
        .font('Regular')
        .fontSize(7.2)
        .fillColor(COLORS.MUTED)
        .text(label, PAGE.MARGIN_X + 6, y + 3.5, { width: CONTENT_WIDTH - 102, align: 'right' });
      doc
        .font('Bold')
        .fontSize(7.2)
        .fillColor(COLORS.TEXT)
        .text(valueStr, PAGE.MARGIN_X + CONTENT_WIDTH - 92, y + 3.5, {
          width: 86,
          align: 'right',
        });
      y += 14;
    };

    if (invoice.invoiceDiscountPaise > 0) {
      drawAdjRow('Invoice Discount :', `- ${formatPaise(invoice.invoiceDiscountPaise, true)}`);
    }
    if (invoice.roundOffPaise !== 0) {
      const sign = invoice.roundOffPaise > 0 ? '+' : '';
      drawAdjRow('Round Off :', `${sign}${formatPaise(invoice.roundOffPaise, true)}`);
    }
  }

  doc.save();
  doc.rect(PAGE.MARGIN_X, y, CONTENT_WIDTH, 20).fill(COLORS.LIGHT_BG);
  doc
    .rect(PAGE.MARGIN_X, y, CONTENT_WIDTH, 20)
    .lineWidth(0.75)
    .strokeColor(COLORS.NAVY)
    .stroke();
  doc
    .font('Bold')
    .fontSize(8.5)
    .fillColor(COLORS.NAVY)
    .text('Grand Total', PAGE.MARGIN_X + 8, y + 5.5, { width: 120 });
  doc
    .font('Bold')
    .fontSize(8)
    .fillColor(COLORS.TEXT)
    .text(`${formatQty(totalQty)} Units`, PAGE.MARGIN_X + 130, y + 5.5, {
      width: 140,
      align: 'center',
    });
  doc
    .font('Bold')
    .fontSize(9.5)
    .fillColor(COLORS.NAVY)
    .text(formatPaise(invoice.grandTotalPaise, true), PAGE.MARGIN_X + CONTENT_WIDTH - 140, y + 4.8, {
      width: 132,
      align: 'right',
    });
  doc.restore();
  y += 20;

  // Amount in words strip
  const wordsText = `Amount in Words : ${amountInWords(invoice.grandTotalPaise)}`;
  doc.font('Bold').fontSize(7.2);
  const wordsH = Math.max(16, doc.heightOfString(wordsText, { width: CONTENT_WIDTH - 12 }) + 7);
  doc
    .rect(PAGE.MARGIN_X, y, CONTENT_WIDTH, wordsH)
    .lineWidth(0.5)
    .strokeColor(COLORS.BORDER_DARK)
    .stroke();
  doc
    .font('Bold')
    .fontSize(7.2)
    .fillColor(COLORS.TEXT)
    .text(wordsText, PAGE.MARGIN_X + 6, y + 4, { width: CONTENT_WIDTH - 12 });
  y += wordsH + 6;

  // HSN/SAC + Tax Rate summary table
  y = drawTaxSummaryTable(doc, y, invoice, isInterState, ensureSpace);

  // Declaration + Bank details (bank only shown when supplied)
  y = drawDeclarationAndBank(doc, y, invoice, ensureSpace);

  // Footer Terms & Conditions + Signatures
  drawFooterSignatures(doc, y, invoice, ensureSpace);
}
