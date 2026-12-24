# Phase 5 — PDF Invoice Generation

**Goal:** Build A4 PDF generation (`simple` and `gst` templates) rendered dynamically from **saved invoice snapshots** (no local Render disk persistence needed), matching the OM Enterprises layout structure using NAYARA Enterprises branding only.

**Working Folder:** `Nayara Invoice/backend`

---

## Prerequisites
- [ ] OM Enterprises sample invoice reviewed as a **visual layout reference only** (never copy its PAN, GSTIN, bank details, email, address, or contact).
- [ ] Phase 4 completed and verified.

---

## Step-by-Step Tasks

### 1. Install PDF library
- [ ] Run in `backend/`:
  ```bash
  npm install pdfkit
  ```
- [ ] Add a Unicode-safe TTF font supporting the `₹` symbol (e.g., Noto Sans / Inter / DejaVu Sans in `backend/src/assets/fonts/`). Verify font license before bundling.

### 2. Design PDF Templates (`backend/src/templates/`)
- [ ] `simpleInvoice.template.js` — Clean A4 non-GST invoice layout:
  1. NAYARA Enterprises heading (+ logo only if `logo.url` configured & `showLogo` enabled)
  2. Confirmed address & mobile (+ email/registration only if supplied)
  3. Invoice number, reference number, invoice date, due date
  4. Bill To & Shipped To blocks (all supplied fields)
  5. Product table: Sr., Description, Qty, Unit, Rate, Discount (if any), Total
  6. Subtotal, discount, round-off, Grand Total, Amount in words
  7. Bank details (shown **only** when supplied in `bankDetailsSnapshot`)
  8. Declaration & Terms/Conditions snapshots
  9. Receiver & Authorized Signatory signature blocks
  10. Watermark/badge if `status === 'draft'` or `status === 'cancelled'`

- [ ] `gstInvoice.template.js` — A4 GST invoice matching the **OM Enterprises structural layout**:
  1. NAYARA Enterprises heading + address + contact + GSTIN/PAN/email (only when supplied)
  2. Invoice/reference number, date, reverse charge, place/type of supply (`intra_state` / `inter_state`)
  3. Bill To & Shipped To (name, address, PAN, email, mobile, GSTIN/UIN)
  4. Readable A4 product table: Description, HSN/SAC, Qty, Unit, Rate, Taxable Amount, CGST (%/Amt), SGST (%/Amt) **or** IGST (%/Amt), Line Total
     - *Tip:* If intra-state columns feel tight in portrait A4, group CGST/SGST cleanly on stacked two-line cells or use landscape — **never silently omit tax columns**.
  5. Tax-wise summary table grouped by GST rate
  6. Grand total + Amount in words
  7. Declaration snapshot
  8. NAYARA bank details snapshot (only when supplied)
  9. Terms and conditions snapshot
  10. Receiver & Authorized Signatory areas
  11. Consistent page numbering (`Page X of Y`) and repeated table headers on multi-page invoices

### 3. PDF Service & Endpoint
- [ ] `src/services/pdf.service.js` — Streams PDF directly from `invoice` document snapshots (NEVER queries current `BusinessSetting` or `Product`).
- [ ] `GET /api/v1/invoices/:id/pdf`:
  - Headers: `Content-Type: application/pdf`
  - `Content-Disposition: inline; filename="NAYARA-<safeNumber>.pdf"` (support `?download=true` for `attachment`).
  - Handles optional logo fetch gracefully (if logo URL is unreachable, still generates PDF without crashing).

---

## Commands (run inside `Nayara Invoice/backend`)
```bash
npm run dev
```
Download a test PDF:
```bash
curl -o test-invoice.pdf "http://localhost:5001/api/v1/invoices/<INVOICE_ID>/pdf?download=true"
```

---

## Expected Result & Manual Test Checklist
- [x] PDF opens cleanly with crisp `₹` symbol (`Noto Sans` Regular & Bold TTF bundled in `backend/src/assets/fonts/`).
- [x] Zero OM Enterprises data anywhere in the PDF (NAYARA branding + cropped `nayara-logo.png` + Navy/Green letterhead theme).
- [x] Simple invoice hides GST/HSN columns cleanly.
- [x] Intra-state GST invoice shows CGST + SGST; inter-state shows IGST; `0%` GST displays **`Exempt`**; Tax Summary grouped by `HSN/SAC + Tax Rate`.
- [x] Blank optional fields (e.g., bank details not yet entered) render gracefully without `"undefined"` or `"null"` (Bank Details box hidden until supplied).
- [x] Long item descriptions wrap cleanly without overlapping borders.
- [x] 32 line items paginate cleanly across **2 balanced pages** with repeated table headers and `Page X of Y`.
- [x] Draft invoice displays `DRAFT` badge & watermark; cancelled invoice displays `CANCELLED`.
- [x] PDF HSN/SAC tax summary matches stored invoice totals to the exact paisa (`TAX_MATCH: true`, `TAXABLE_MATCH: true`).
- [x] Generated strictly from saved MongoDB invoice snapshots (`GET /api/v1/invoices/:id/pdf` & `?download=true` verified live).

## Phase 5 Complete When
- [x] All checks above pass and you are ready for [06-phase-6-react-web-app.md](./06-phase-6-react-web-app.md).
