# NAYARA Enterprises — Manual UPI Credit System Plan (Step-by-Step)

> **Status:** Active plan — **no app code modified yet.** Confirm Section 8 to begin **Phase M1**.
>
> *Supersedes the earlier Paytm gateway draft ([11-invoice-credit-and-paytm-plan.md](./11-invoice-credit-and-paytm-plan.md)) and initial sketch ([10-invoice-limit-and-payment-gate.md](./10-invoice-limit-and-payment-gate.md)).*

---

## 1. Confirmed Scope & Business Rules

- **Starter credits:** NAYARA Enterprises starts with **10 invoice credits** (`INITIAL_GRANT`).
- **Consumption:** Each successfully generated (**issued**) invoice consumes **1 credit**.
  - Drafts remain free to create/edit/preview.
  - If issuing fails (validation error, missing prefix, DB error), **0 credits** are deducted.
- **Blocking at 0 credits:**
  - **Blocked:** Issuing new invoices (`POST /api/v1/invoices/:id/issue` → HTTP `402 INSUFFICIENT_CREDITS`).
  - **Still works:** Viewing invoice history, downloading/printing old PDFs, recording customer payments, products, categories, reports, and business settings.
- **Buy More Credits (no price/amount shown to client):**
  - Default pack: **Buy Next 10 Invoice Credits** (`10` credit points — **no fixed `₹` amount displayed in the client UI**).
  - Shows **Developer's UPI QR payment details** (Payee Name, UPI ID, general UPI QR code **without** a pre-filled amount, or static QR image URL).
- **Manual Payment Verification Flow:**
  - After paying via UPI (GPay, PhonePe, Paytm, BHIM, etc.), user submits a **Payment Request** for **+10 invoice credits** with UTR / transaction reference ID, payment date, optional payer UPI ID, and optional notes (or screenshot URL).
  - Request starts as **`pending`**. **0 credits** are added until you approve it.
  - From your **Developer Admin Platform**, you manually check your bank/UPI app, then click **Approve** or **Reject**. *(If you want internal revenue tracking, you can optionally enter the received amount strictly on the Admin side during approval — never shown in NAYARA's UI.)*
  - On **Approve**, backend atomically adds **+10 credits** to NAYARA's balance and logs the credit ledger entry.
  - On **Reject**, status becomes **`rejected`** with your reason shown to NAYARA (**0 credits added**).
- **Strict Separation From Existing Data:**
  - Reuse **`BusinessSetting._id`** (`NAYARA_PRIMARY`) as `businessId` — no duplicate `Business` model.
  - Keep existing **`Payment`** collection strictly for *customer payments received on NAYARA's invoices*. Developer credit purchases live in `creditpaymentrequests`.

---

## 2. End-to-End Flow

```text
NAYARA starts with 10 invoice credits
        │
        ▼
Issues invoices #1 → #10 (each atomically deducts 1 credit + writes CreditLedger debit)
        │
        ▼
Tries to issue invoice #11 (availableCredits === 0)
        │
        ▼
Backend blocks with HTTP 402 INSUFFICIENT_CREDITS (does NOT consume invoice number)
        │
        ▼
User clicks "Buy More Credits"
  • Sees pack: "Next 10 Invoice Credits" (no price/amount shown)
  • Scans Developer UPI QR / copies UPI ID & pays
  • Submits Payment Request (UTR / Ref No., payment date, optional note/screenshot URL)
        │
        ▼
Backend saves CreditPaymentRequest (status: "pending") — NO credits added yet
        │
        ▼
Developer Admin Platform lists pending requests (protected by DEVELOPER_API_KEY)
  ├── REJECT (with reason) ──► Status = "rejected", 0 credits added
  └── APPROVE ──► MongoDB Transaction:
                    1. Lock request (status: "pending" -> "approved", approvedAt)
                    2. Increment InvoiceCreditBalance (+10 available & +10 purchased)
                    3. Insert CreditLedger entry (unique idempotencyKey)
                    4. (Optional) record received amount strictly inside Developer Admin
        │
        ▼
NAYARA sees "10 credits activated!" & can now issue invoices #11 → #20
```

---

## 3. Database Changes (4 New Collections)

*(Requires your approval per the Master Prompt's original 6-collection rule.)*

### 1. `InvoiceCreditBalance` (`invoicecreditbalances`)
- `businessId` (`ObjectId` ref `BusinessSetting`, **unique**)
- `totalGrantedCredits` (integer ≥ 0 — starts at `10`)
- `totalPurchasedCredits` (integer ≥ 0 — starts at `0`)
- `totalUsedCredits` (integer ≥ 0 — starts at `0`)
- `availableCredits` (integer ≥ 0 — starts at `10`, guarded against negative values)
- `lowCreditThreshold` (integer — default `2`)
- `lastPurchaseAt` (`Date | null`)
- `timestamps: true`

### 2. `CreditPackage` (`creditpackages`)
- `packageCode` (string, **unique**, uppercase — e.g., `PACK_10`)
- `packageName` (string — e.g., `Next 10 Invoice Credits`)
- `description` (string)
- `credits` (integer > 0 — `10`)
- `isActive` (boolean — `true`)
- `displayOrder` (integer — `1`)
- `timestamps: true`
*(No price/amount field exposed to NAYARA client UI — credit points only.)*

### 3. `CreditPaymentRequest` (`creditpaymentrequests`)
- `businessId` (`ObjectId` ref `BusinessSetting`, indexed)
- `requestId` (string, **unique** — backend-generated, e.g., `NYR-PAY-20261228-XXXXXX`)
- `packageId` (`ObjectId` ref `CreditPackage`)
- **Frozen package snapshot:** `packageName`, `credits`
- `paymentMethod`: `'upi'` (default)
- `utrNumber` (string, required, trimmed, uppercase, **unique sparse index** — prevents submitting the same UTR twice!)
- `payerUpiId` (string, optional)
- `paymentDate` (Date, required)
- `notes` (string, optional)
- `screenshotUrl` (string, optional — cloud storage URL only, **never** local Vercel/Render disk!)
- `status`: enum `['pending', 'approved', 'rejected']` (default `'pending'`)
- `rejectionReason` (string, default `''`)
- `reviewedAt` (`Date | null`)
- `reviewedBy` (string, default `''`)
- `creditsActivated` (boolean, default `false` — idempotency lock!)
- `activatedAt` (`Date | null`)
- `timestamps: true`

### 4. `CreditLedger` (`creditledgers`) — Append-Only Audit Trail
- `businessId` (`ObjectId` ref `BusinessSetting`, indexed)
- `entryType`: enum `['INITIAL_GRANT', 'INVOICE_CONSUMED', 'CREDIT_PURCHASE_APPROVED', 'ADMIN_ADJUSTMENT']`
- `direction`: enum `['credit', 'debit']`
- `credits` (integer > 0)
- `balanceBefore` (integer ≥ 0)
- `balanceAfter` (integer ≥ 0)
- `referenceType`: enum `['grant', 'invoice', 'payment_request', 'manual']`
- `referenceId` (string — `invoiceId` or `requestId`)
- `invoiceNumber` (string, default `''` — snapshot for clean **Invoice Usage History** display!)
- `idempotencyKey` (string, **unique** — e.g., `GRANT:NAYARA:INITIAL_10`, `INVOICE:<invoiceId>`, `PAYMENT_REQ:<requestId>`)
- `description` (string)
- `timestamps: true`

*(Because `CreditLedger` stores `invoiceNumber`, `credits`, `balanceAfter`, and `createdAt`, it powers **both** the Audit Ledger and the Invoice Usage History page cleanly with zero extra collection!)*

---

## 4. Developer UPI Configuration (Backend Env Vars Only)

Keep your **own** receiving UPI details strictly separate from NAYARA's business bank details (`backend/.env` and Vercel Environment Variables — **never invent fake UPI IDs**):

```env
# Separate secret strictly for Developer Admin Platform endpoints (NEVER put in React/Flutter!)
DEVELOPER_API_KEY=<generate-long-random-secret>

# Developer UPI receiving details shown on "Buy More Credits"
DEVELOPER_UPI_ID=
DEVELOPER_UPI_NAME=
DEVELOPER_UPI_QR_URL=
```

- When `DEVELOPER_UPI_ID` is set, the backend returns the general `upi://pay?pa=<UPI_ID>&pn=<NAME>&cu=INR&tn=<ORDER_NOTE>` URI (**no pre-filled amount**) so the frontend renders a scannable **UPI QR code** (plus fallback to `DEVELOPER_UPI_QR_URL` image if you upload a static PhonePe/GPay QR screenshot!).

---

## 5. Planned API Endpoints (`/api/v1`)

### NAYARA Client Routes (protected by `X-API-Key`, scoped strictly to NAYARA's `businessId`)
- `GET /api/v1/credits/summary` — Returns `{ totalGrantedCredits, totalPurchasedCredits, totalUsedCredits, availableCredits, lowCreditThreshold, isLow, isExhausted, lastPurchaseAt, pendingRequestsCount }`.
- `GET /api/v1/credits/packages` — Active packages + developer UPI payment instructions (`upiId`, `payeeName`, `qrUrl`, `upiIntentUri`).
- `POST /api/v1/credits/payment-requests` — Submits a new `pending` payment request (`packageId`, `utrNumber`, `paymentDate`, optional `payerUpiId`, `notes`, `screenshotUrl`). Backend reads `credits` strictly from `CreditPackage` (never trusts frontend credit counts, and no amount shown on client UI).
- `GET /api/v1/credits/payment-requests` — Paginated history of NAYARA's payment requests (`status`, `search`).
- `GET /api/v1/credits/usage` — Paginated `CreditLedger` entries filtered to `INVOICE_CONSUMED` (invoice number, date, credits consumed, remaining balance).
- `GET /api/v1/credits/ledger` — Full paginated append-only credit history.

### Developer Admin Platform Routes (protected by **`DEVELOPER_API_KEY`** header — `X-Developer-Key`)
- `GET /api/v1/developer/payment-requests` — List all `pending` / `approved` / `rejected` requests across NAYARA (or future businesses).
- `POST /api/v1/developer/payment-requests/:requestId/approve` — Atomically verifies `status === 'pending'` & `creditsActivated === false` inside a MongoDB transaction → adds `+10` credits → creates `CreditLedger` entry → marks `approved`.
- `POST /api/v1/developer/payment-requests/:requestId/reject` — Marks `rejected` with `rejectionReason` (**0 credits added**).
- `GET /api/v1/developer/credit-summary` — Total approved packs & credits issued (**never accessible from NAYARA frontend!**).
- `POST /api/v1/developer/credit-packages` & `PUT /api/v1/developer/credit-packages/:id` — Manage available credit packs.

---

## 6. Step-by-Step Implementation Phases (`M1` → `M5`)

### Phase M1 — Models & Seed Script *(Done & Verified Live)*
- [x] Create the 4 Mongoose models in `backend/src/models/`:
  - `InvoiceCreditBalance.model.js`
  - `CreditPackage.model.js`
  - `CreditPaymentRequest.model.js`
  - `CreditLedger.model.js`
- [x] Export them in `backend/src/models/index.js`.
- [x] Create idempotent seed script `backend/src/scripts/seedCredits.js` (`npm run seed:credits`):
  - Grants **10 initial credits** to `NAYARA_PRIMARY` (`$setOnInsert` + `INITIAL_GRANT` ledger entry with unique `idempotencyKey: 'GRANT:NAYARA:INITIAL_10'`).
  - Seeds **`PACK_10`** (`Next 10 Invoice Credits`, `credits: 10`).
- [x] Run twice against Atlas to confirm idempotency & sync indexes (`DUP_BAL`, `DUP_UTR`, `DUP_LEDGER_KEY`, `NEG_BAL` all passed).

### Phase M2 — Atomic Credit Consumption on Invoice Issue *(Done & Verified Live)*
- [x] Create `backend/src/services/credit.service.js`:
  - `consumeCreditForInvoice({ businessId, invoiceId, invoiceNumber, session })`
  - Atomic conditional debit: `{ businessId, availableCredits: { $gte: 1 } }` → `$inc: { availableCredits: -1, totalUsedCredits: 1 }`.
  - Throws HTTP `402 INSUFFICIENT_CREDITS` when balance is `0`.
  - Inserts `CreditLedger` (`INVOICE_CONSUMED`, unique `idempotencyKey: INVOICE:<invoiceId>`).
- [x] Update `issueInvoice()` in `backend/src/services/invoice.service.js` to run inside a **MongoDB Transaction** (`session.withTransaction`):
  - Check draft valid + debit credit + allocate invoice number + mark invoice `issued` + write ledger entry.
  - If **any** step fails → transaction aborts → **0 credits deducted** and invoice remains `draft`!
- [x] Write automated tests (`backend/tests/creditEngine.test.js`):
  - Invoices issue cleanly and log `INVOICE_CONSUMED` with `invoiceNumber`.
  - When `availableCredits === 0`, returns `402 INSUFFICIENT_CREDITS` (no sequence number consumed).
  - Concurrent `issue` attempts when only `1` credit remains → exactly **1 succeeds**, other gets `402` (never negative balance!).
  - Failed issue (blank prefix) leaves credits & ledger untouched.

### Phase M3 — Client & Developer Admin APIs *(Done & Verified Live)*
- [x] Add `backend/src/config/env.js` fields: `DEVELOPER_API_KEY`, `DEVELOPER_UPI_ID`, `DEVELOPER_UPI_NAME`, `DEVELOPER_UPI_QR_URL`.
- [x] Create `backend/src/middlewares/developerAccessGuard.js` (`X-Developer-Key` with constant-time compare, always fails closed).
- [x] Create validators, controllers & routes:
  - Client: `/api/v1/credits/*` (under existing `apiAccessGuard`, no fixed price/amount exposed)
  - Developer Admin: `/api/v1/developer/*` (under `developerAccessGuard` — never accessible with NAYARA's `X-API-Key`)
- [x] Test every endpoint live:
  - Submit payment request → status `pending`, balance unchanged.
  - Duplicate UTR → rejected (`409 DUPLICATE_UTR`).
  - Approve without key / with NAYARA's `X-API-Key` / wrong key → rejected (`401` / `401` / `403`).
  - Approve with `X-Developer-Key` → balance jumps `10 → 20`, ledger entry created.
  - Call Approve a second time → rejected (`422 ALREADY_PROCESSED`), zero double credits.
  - Reject flow → status `rejected`, reason saved, `0` credits added.

### Phase M4 — React Web UI (`web/src/`) *(Built & Production Build Passing)*
- [x] Install `qrcode.react` to render crisp dynamic UPI QR codes.
- [x] Add `web/src/api/credits.api.js`.
- [x] Update `Layout.jsx` sidebar:
  - Add **Invoice Credits**, **Buy Credits**, **Credit Requests**.
  - Show a compact **credits pill** (green, amber at `≤ 2`, red at `0`).
  - Keep **Products, Categories, Payments, Reports, Business Settings** intact.
- [x] Build pages (zero fixed price/amount shown in credit UI):
  - **Dashboard:** Credit KPI card + low/exhausted warning banner with **"Buy More Credits"** button.
  - **Invoice Credits Page:** Available / Used / Purchased / Granted cards, last approved date, **Invoice Usage History** tab, and **Full Credit Ledger** tab.
  - **Buy Credits Page:** Displays `PACK_10` (*"Next 10 Invoice Credits"*), Developer **UPI QR code** + copyable UPI ID, **Submit Payment Request** form (UTR, payment date, optional payer UPI ID, notes, optional screenshot URL).
  - **Payment Request History:** Table of `pending` / `approved` / `rejected` requests with credits requested, UTR, date, and remarks/rejection reason.
- [x] Update `InvoiceFormPage.jsx` & `InvoiceDetailPage.jsx`:
  - Catch HTTP `402 INSUFFICIENT_CREDITS` and redirect/modal to **"Buy More Credits"** (draft stays safely saved!).
- [x] `npm run build` passed (`2,385 modules`, `0` errors). *(Run browser verification with backend running next.)*

### Phase M5 — Developer Admin Integration & Deployment QA
- [ ] Connect your Developer Admin Platform to `/api/v1/developer/*` using `X-Developer-Key` (stored strictly in your Admin backend env vars).
- [ ] Set `DEVELOPER_API_KEY`, `DEVELOPER_UPI_ID`, `DEVELOPER_UPI_NAME` (and optional `DEVELOPER_UPI_QR_URL`) in Vercel (`nayara-enterprises-pjjf`) and redeploy.
- [ ] Verify end-to-end live test:
  - Issue invoices up to `0` credits → blocked with `402`.
  - Pay/submit test request → approve from Admin → verify `+10` credits added.
  - Verify NAYARA frontend cannot call any `/api/v1/developer/*` endpoint.

---

## 7. Security Rules Checklist

- [ ] Credit checks run strictly on the **backend** inside MongoDB transactions.
- [ ] `availableCredits` can **never** go negative (`availableCredits: { $gte: 1 }`).
- [ ] `utrNumber` has a unique index so the same payment receipt cannot be submitted twice.
- [ ] Approval sets `creditsActivated: true` atomically so double-clicking Approve never adds `+20`.
- [ ] `DEVELOPER_API_KEY` is stored **only** in backend env vars — never inside React/Flutter code.
- [ ] Screenshot uploads (if added later) must use **Cloudinary / Cloudflare R2 / S3** — never Vercel/Render local disk.
- [ ] Credit count (`10`) is read strictly from MongoDB `CreditPackage` — never trusted from the client request body.

---

## 8. Confirm Before Starting Phase M1

1. **Approve adding the 4 new collections** (`invoicecreditbalances`, `creditpackages`, `creditpaymentrequests`, `creditledgers`) while reusing `BusinessSetting`?
2. **Deduct 1 credit on Issue Invoice** *(recommended — drafts stay free)*?
3. **Low-credit warning threshold:** warn at **≤ 2 credits** remaining?
4. **Developer UPI details:** keep `DEVELOPER_UPI_ID` / `DEVELOPER_UPI_NAME` blank in `.env.example` so you fill them directly into `backend/.env` & Vercel? *(Never paste secrets in chat.)*
5. Ready to start **Phase M1 — Models & Seed Script**?
