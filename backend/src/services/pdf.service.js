import fs from 'node:fs/promises';
import PDFDocument from 'pdfkit';
import { Invoice } from '../models/index.js';
import { renderGstInvoicePdf } from '../templates/gstInvoice.template.js';
import {
  DEFAULT_LOGO_PATH,
  PAGE,
  registerFonts,
  stampAllPageFooters,
} from '../templates/pdfHelpers.js';
import { renderSimpleInvoicePdf } from '../templates/simpleInvoice.template.js';
import { AppError } from '../utils/AppError.js';

let cachedDefaultLogo = undefined;

async function getDefaultLogoBuffer() {
  if (cachedDefaultLogo !== undefined) return cachedDefaultLogo;
  try {
    cachedDefaultLogo = await fs.readFile(DEFAULT_LOGO_PATH);
  } catch {
    cachedDefaultLogo = null;
  }
  return cachedDefaultLogo;
}

/**
 * Resolves logo strictly from the invoice snapshot's logo URL (with short timeout),
 * falling back cleanly to the bundled NAYARA circular emblem.
 */
async function resolveLogoBuffer(invoice) {
  const remoteUrl = String(invoice?.businessSnapshot?.logo?.url || '').trim();
  const showLogo = invoice?.businessSnapshot?.showLogo;

  if (remoteUrl && showLogo !== false && /^https?:\/\//i.test(remoteUrl)) {
    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 3000);
      const response = await fetch(remoteUrl, { signal: controller.signal });
      clearTimeout(timeout);
      if (response.ok) {
        const contentType = response.headers.get('content-type') || '';
        if (contentType.startsWith('image/png') || contentType.startsWith('image/jpeg')) {
          return Buffer.from(await response.arrayBuffer());
        }
      }
    } catch {
      // Gracefully fall back to bundled logo without failing PDF generation
    }
  }

  return getDefaultLogoBuffer();
}

export function buildSafePdfFilename(invoice) {
  const raw = invoice.invoiceNumber || `DRAFT-${String(invoice._id || '').slice(-6)}`;
  const safe = String(raw).replace(/[^A-Za-z0-9-_]+/g, '-').replace(/^-+|-+$/g, '');
  return `NAYARA-${safe || 'INVOICE'}.pdf`;
}

/**
 * Generates an A4 PDF Buffer purely from an invoice snapshot object (no DB queries).
 */
export async function generateInvoicePdfBuffer(invoice) {
  const logoBuffer = await resolveLogoBuffer(invoice);

  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: [PAGE.WIDTH, PAGE.HEIGHT],
      margin: 0,
      bufferPages: true,
      info: {
        Title: buildSafePdfFilename(invoice),
        Author: invoice.businessSnapshot?.businessName || 'NAYARA Enterprises',
        Subject: invoice.invoiceType === 'gst' ? 'Tax Invoice' : 'Invoice',
      },
    });

    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => resolve(Buffer.concat(chunks)));
    doc.on('error', reject);

    try {
      registerFonts(doc);

      if (invoice.invoiceType === 'gst') {
        renderGstInvoicePdf(doc, invoice, logoBuffer);
      } else {
        renderSimpleInvoicePdf(doc, invoice, logoBuffer);
      }

      stampAllPageFooters(doc, invoice.status);
      doc.end();
    } catch (err) {
      reject(err);
    }
  });
}

/**
 * Fetches invoice strictly from MongoDB `invoices` collection (never reads live settings/products)
 * and builds its PDF buffer + safe filename.
 */
export async function generateInvoicePdfById(invoiceId) {
  const invoice = await Invoice.findById(invoiceId).lean();
  if (!invoice) {
    throw new AppError(404, 'INVOICE_NOT_FOUND', 'Invoice not found');
  }

  const buffer = await generateInvoicePdfBuffer(invoice);
  const filename = buildSafePdfFilename(invoice);
  return { buffer, filename, invoice };
}
