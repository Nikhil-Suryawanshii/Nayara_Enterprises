# Phase 2 — Mongoose Models & Settings Seed

**Goal:** Implement the **6 approved Mongoose models** with schema validation, indexes, and timestamps, plus an idempotent seed script for the single NAYARA Enterprises settings document.

**Working Folder:** `Nayara Invoice/backend`

---

## Important Rules
- Create **only** these 6 collections: `businesssettings`, `products`, `categories`, `invoices`, `invoicesequences`, `payments`.
- Do **not** create `User`, `CompanyUser`, or `Customer` models.
- Do **not** invent NAYARA's PAN, GSTIN, email, bank details, or product HSN/rates.

---

## Step-by-Step Tasks

### 1. Create the 6 model files under `backend/src/models/`

- [ ] **`BusinessSetting.model.js`** (collection: `businesssettings`)
  - Single-document enforcement (e.g., fixed `singletonKey: 'NAYARA_PRIMARY'` unique index).
  - `businessName` (required, default `'NAYARA Enterprises'`)
  - `address`: `{ street, road, area, city, state, pincode }`
  - `mobile`, `email`, `pan`, `gstin`
  - `logo`: `{ url, key }`
  - `bankDetails`: `{ bankName, branch, accountHolderName, accountNumber, ifscCode }`
  - `invoiceSettings`: `{ prefix, defaultTemplate ('simple'|'gst'), currency ('INR'), showLogo (boolean) }`
  - `defaultDeclaration`, `defaultTerms`
  - `timestamps: true`

- [ ] **`Category.model.js`** (collection: `categories`)
  - `categoryName` (required, trimmed)
  - `description` (optional, trimmed)
  - `isActive` (boolean, default `true`)
  - Unique case-insensitive index on `categoryName` (or normalized field)
  - `timestamps: true`

- [ ] **`Product.model.js`** (collection: `products`)
  - `productName` (required, trimmed)
  - `categoryId` (optional `ObjectId` ref `'Category'`)
  - `description` (trimmed)
  - `hsnSacCode` (trimmed — **no invented default**)
  - `unit` (trimmed, e.g., user-entered unit like `PCS`, `KG`, `BOX`)
  - `purchasePricePaise` (optional integer ≥ 0)
  - `sellingPricePaise` (required integer ≥ 0)
  - `gstRate` (optional number `0`–`100` — **no hardcoded single default**)
  - `isActive` (boolean, default `true`)
  - Indexes on `productName`, `categoryId`, `hsnSacCode`, `isActive`
  - `timestamps: true`

- [ ] **`InvoiceSequence.model.js`** (collection: `invoicesequences`)
  - `financialYear` (required, e.g., `'2026-27'`)
  - `prefix` (required, uppercase/trimmed)
  - `currentNumber` (required integer, default `0`)
  - **Unique compound index:** `{ financialYear: 1, prefix: 1 }`
  - `timestamps: true`

- [ ] **`Invoice.model.js`** (collection: `invoices`)
  - `invoiceNumber` (sparse unique index — assigned on issue, optional/blank on draft)
  - `referenceNumber` (optional)
  - `invoiceDate` (Date, required)
  - `dueDate` (optional Date)
  - `invoiceType`: enum `['simple', 'gst']`
  - `pricingMode`: enum `['exclusive', 'inclusive']` (default `'exclusive'`)
  - `supplyType`: enum `['intra_state', 'inter_state', null]`
  - `placeOfSupply` (optional string)
  - `reverseCharge` (boolean, default `false`)
  - `status`: enum `['draft', 'issued', 'partially_paid', 'paid', 'cancelled']`
  - `billTo` snapshot: `{ customerName, address, pan, email, mobile, gstinUin }`
  - `shippedTo` snapshot: `{ customerName, address, pan, email, mobile, gstinUin }`
  - `sameAsBillTo` (boolean)
  - `businessSnapshot`: frozen copy of NAYARA details + address + registration + logo metadata
  - `bankDetailsSnapshot`: frozen copy of bank details
  - `declarationSnapshot`, `termsSnapshot`
  - `items[]`:
    - `productId` (optional `ObjectId` ref `'Product'`)
    - `description`, `hsnSacCode`, `unit`
    - `quantity` (number > 0)
    - `unitPricePaise`, `discountPaise`, `taxableAmountPaise`
    - `gstRate`, `cgstRate`, `cgstAmountPaise`, `sgstRate`, `sgstAmountPaise`, `igstRate`, `igstAmountPaise`
    - `lineTotalPaise`
  - `subtotalPaise`, `invoiceDiscountPaise`, `roundOffPaise`, `grandTotalPaise`
  - `taxSummary`: `{ taxableAmountPaise, cgstPaise, sgstPaise, igstPaise, totalTaxPaise }`
  - `taxBreakup[]`: grouped by `gstRate` (`gstRate`, `taxableAmountPaise`, `cgstPaise`, `sgstPaise`, `igstPaise`, `totalTaxPaise`)
  - `amountPaidPaise`, `balanceAmountPaise`
  - `issuedAt`, `cancelledAt`, `cancellationReason`
  - Indexes on `invoiceDate`, `status`, `invoiceType`, `'billTo.customerName'`
  - `timestamps: true`

- [ ] **`Payment.model.js`** (collection: `payments`)
  - `invoiceId` (required `ObjectId` ref `'Invoice'`)
  - `amountPaise` (required integer > 0)
  - `paymentMode`: enum `['cash', 'upi', 'bank_transfer', 'cheque', 'card', 'other']`
  - `transactionRef` (optional)
  - `paymentDate` (Date, required)
  - `notes` (optional)
  - `status`: enum `['completed', 'reversed']` (default `'completed'`)
  - Indexes on `invoiceId`, `paymentDate`, `paymentMode`
  - `timestamps: true`

- [ ] Export all models from `backend/src/models/index.js`.

### 2. Create idempotent seed script
- [ ] `backend/src/scripts/seedSettings.js`
  - Uses `updateOne({ singletonKey: 'NAYARA_PRIMARY' }, { $setOnInsert: ... }, { upsert: true })` so running it twice never duplicates or overwrites edits you made later.
  - Pre-fills **only** confirmed details:
    - `businessName`: `'NAYARA Enterprises'`
    - `address`: `{ street: 'Ramkrushna Nagar', road: 'Makhamalabad Road', area: 'Panchavati', city: 'Nashik', state: 'Maharashtra', pincode: '422003' }`
    - `mobile`: `'9764402273'`
    - Leaves `pan`, `gstin`, `email`, `bankDetails`, and `logo` blank.
- [ ] Add npm script `"seed:settings": "node src/scripts/seedSettings.js"`.

---

## Commands (run inside `Nayara Invoice/backend`)
```bash
npm run seed:settings
npm run seed:settings
```
*(Run twice to confirm idempotency.)*

---

## Expected Result & Manual Test Checklist
- [x] Atlas shows `businesssettings` with **exactly 1 document** even after running `seed:settings` twice.
- [x] Only confirmed NAYARA details are populated; `pan`, `gstin`, `email`, `bankDetails`, `logo` are blank.
- [x] Trying to insert a second `BusinessSetting` with the same `singletonKey` fails with duplicate key error (`11000`).
- [x] Trying to insert a duplicate `(financialYear, prefix)` in `invoicesequences` fails with duplicate key error (`11000`).
- [x] Trying to save a `Payment` with `amountPaise <= 0` fails Mongoose validation (`ValidationError`).
- [x] Only the 6 approved collection names appear in Atlas (`businesssettings, categories, invoices, invoicesequences, payments, products`).

## Phase 2 Complete When
- [x] All checks above pass and you are ready for [03-phase-3-products-and-categories.md](./03-phase-3-products-and-categories.md).
