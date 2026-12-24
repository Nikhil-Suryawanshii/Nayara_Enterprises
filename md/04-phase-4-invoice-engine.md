# Phase 4 — Invoice Engine, Payments & Reports

**Goal:** Build the reusable backend GST calculation service (integer paise), atomic invoice sequence generator, draft/issue/cancel workflows with immutable snapshots, payments tracking, reports summary API, and automated tests.

**Working Folder:** `Nayara Invoice/backend`

---

## Step-by-Step Tasks

### 1. Money & GST Calculation Service (`src/services/gstCalculator.service.js`)
- [ ] Pure functions using **integer paise** (`100 paise = ₹1.00`) — zero floating-point drift.
- [ ] Support `invoiceType`:
  - `simple`: tax fields all `0`, no GST breakdown required.
  - `gst`: require explicit `supplyType` (`intra_state` or `inter_state`) and `gstRate` per line item.
- [ ] Support `pricingMode`:
  - `exclusive` (default): tax added on top of taxable value.
  - `inclusive`: taxable value back-calculated from tax-inclusive unit price (`taxable = round(gross * 100 / (100 + rate))`), ensuring `taxable + tax === gross`.
- [ ] For `intra_state`: split tax into `CGST` + `SGST` (handle odd-paisa split deterministically and document it).
- [ ] For `inter_state`: apply full tax to `IGST` (`CGST = 0`, `SGST = 0`).
- [ ] Support multiple GST rates in a single invoice and build `taxBreakup[]` grouped by `gstRate`.
- [ ] Support optional line discount, invoice discount, and round-off to nearest `₹1.00` (with documented order).
- [ ] Add helper `src/utils/amountInWords.js` (Indian numbering system: Thousand, Lakh, Crore, Rupees & Paise).

### 2. Atomic Invoice Numbering (`src/services/invoiceNumber.service.js`)
- [ ] Derive Indian financial year (`April 1 – March 31`) from `invoiceDate` (e.g., `2026-27`).
- [ ] Atomically increment using `InvoiceSequence.findOneAndUpdate({ financialYear, prefix }, { $inc: { currentNumber: 1 } }, { new: true, upsert: true })`.
- [ ] Format example: `<PREFIX>/<FY>/<0001>` (configurable padding/prefix).
- [ ] Run inside a MongoDB transaction if supported, or handle retry safely on issue failure.

### 3. Invoice Service & Routes (`src/services/invoice.service.js`, `src/routes/v1/invoice.routes.js`)
- [ ] `POST /api/v1/invoices` — Create a **draft** invoice (calculates all totals via `gstCalculator`, handles `sameAsBillTo` copying `billTo` → `shippedTo`).
- [ ] `GET /api/v1/invoices` — List with pagination, search (`invoiceNumber`, `customerName`, `mobile`), filters (`status`, `invoiceType`, `fromDate`, `toDate`), sorting.
- [ ] `GET /api/v1/invoices/:id` — Full invoice document.
- [ ] `PUT /api/v1/invoices/:id` — **Drafts only** (`422` if `issued`/`partially_paid`/`paid`/`cancelled`). Recalculates totals on backend.
- [ ] `POST /api/v1/invoices/:id/issue`:
  - Verify required fields for `gst` invoice (explicit `supplyType`, `billTo.customerName`, line items, `hsnSacCode` & `gstRate` validation).
  - Assign atomic `invoiceNumber`.
  - Freeze immutable snapshots: `businessSnapshot`, `bankDetailsSnapshot`, `declarationSnapshot`, `termsSnapshot`, line item snapshots.
  - Set `status: 'issued'`, `issuedAt: new Date()`, `balanceAmountPaise = grandTotalPaise`.
- [ ] `POST /api/v1/invoices/:id/cancel`:
  - Only allowed for `issued` / `partially_paid` invoices (define policy clearly if payments exist).
  - Require optional/recommended `cancellationReason`.
  - **Never hard-delete issued invoices.**
- [ ] Optional helper endpoint (if desired for live form preview): `POST /api/v1/invoices/calculate` — runs `gstCalculator` without saving, so React & Flutter always display backend-calculated totals.

### 4. Payments API (`src/services/payment.service.js`, `src/routes/v1/payment.routes.js`)
- [ ] `POST /api/v1/payments`:
  - Reject payments on `draft` or `cancelled` invoices (`422`).
  - Validate `amountPaise > 0` and prevent overpayment (unless explicitly supported).
  - Update parent invoice `amountPaidPaise`, `balanceAmountPaise`, and `status` (`partially_paid` or `paid`).
- [ ] `GET /api/v1/payments` — List with pagination, date range, `paymentMode`, `invoiceId`.
- [ ] `GET /api/v1/invoices/:id/payments` — All payments for a specific invoice.

### 5. Reports API (`src/services/report.service.js`, `src/routes/v1/report.routes.js`)
- [ ] `GET /api/v1/reports/summary` — Supports `fromDate`, `toDate`, `invoiceType`:
  - Total invoices (by status)
  - Total sales / taxable amount / GST collected (`CGST`, `SGST`, `IGST`)
  - Total collected (`amountPaidPaise`) & outstanding balance (`balanceAmountPaise`)
  - Recent invoices summary

### 6. Automated Tests (`backend/tests/`)
- [ ] `gstCalculator.test.js`:
  - Simple invoice (no tax)
  - Intra-state CGST + SGST split (including odd-paisa edge case)
  - Inter-state IGST
  - Multiple GST rates in one invoice + `taxBreakup` sums
  - Exclusive vs. inclusive pricing round-trip precision
  - Discounts + round-off edge cases
- [ ] `invoiceWorkflow.test.js`:
  - Concurrent invoice numbering (`Promise.all` with 10+ requests — zero duplicates)
  - `sameAsBillTo` true vs. different `shippedTo`
  - Editing issued invoice returns `422`
  - Snapshot immutability: edit BusinessSetting & Product after issuing → old invoice unchanged
  - Payments updating status `issued` → `partially_paid` → `paid` and rejecting overpayment

---

## Commands (run inside `Nayara Invoice/backend`)
```bash
npm test
npm run dev
```

---

## Expected Result & Manual Test Checklist
- [x] All automated unit & integration tests pass (`13/13` via `npm run test:integration`; `12/12` offline via `npm test`).
- [x] Creating a draft does not consume a final invoice number.
- [x] Issuing generates a unique sequential invoice number for the financial year (and requires prefix configured in Business Settings — `422 INVOICE_PREFIX_MISSING` if blank).
- [x] Updating NAYARA settings or a product's price does **not** alter an already-issued invoice.
- [x] Recording partial and full payments updates `balanceAmountPaise` and `status` accurately (and blocks overpayment).
- [x] Attempting to edit or delete an issued invoice is blocked (`422 INVOICE_NOT_EDITABLE`).
- [x] `GET /api/v1/reports/summary` totals match issued invoices and payments.

## Phase 4 Complete When
- [x] All automated tests and manual checks pass; proceed to [05-phase-5-pdf-generation.md](./05-phase-5-pdf-generation.md).
