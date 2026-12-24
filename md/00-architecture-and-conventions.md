# Phase 0 — Architecture, Scope & Conventions

## 1. Fixed Scope Decisions

- **Single business only:** NAYARA Enterprises.
- **No authentication UI:** No registration, login screen, user model, roles, or multi-company support.
- **No Customer collection:** Customer details (`Bill To` and `Shipped To`) are entered directly on each invoice and stored as snapshots inside that invoice.
- **One business settings document** stores NAYARA details.
- **Two invoice types:** `simple` (no GST) and `gst` (OM Enterprises layout reference with NAYARA branding only).
- **Bill To & Shipped To:** Each supports `customerName`, `address`, `pan`, `email`, `mobile`, `gstinUin`, plus a `sameAsBillTo` flag.
- **Immutable snapshots:** Issued invoices store snapshots of business, customer, bank, declaration/terms, and line item details so later edits to settings/products never alter historical invoices.
- **Safe invoice numbering:** Atomic sequence updates scoped by `(financialYear, prefix)`.
- **Backend is the single source of truth** for GST calculations, totals, and PDF generation.

---

## 2. Confirmed vs. Configurable NAYARA Details

### Confirmed (pre-fill in seed script)
- **Business name:** `NAYARA Enterprises`
- **Address:** `Ramkrushna Nagar, Makhamalabad Road, Panchavati, Nashik - 422003`
- **State:** `Maharashtra`
- **Contact / Mobile:** `9764402273`

### Blank / Configurable (do NOT invent)
- `PAN`
- `GSTIN`
- `email`
- `bankName`, `branch`, `accountNumber`, `ifscCode`
- `logoUrl` / `logoKey`
- Default `prefix` for invoice numbering (left blank/configurable in Settings)
- Product `HSN/SAC` codes, `sellingPrice`, `purchasePrice`, and `gstRate`

> OM Enterprises is strictly a **visual/layout reference**. Never copy OM Enterprises' PAN, GSTIN, bank details, email, address, or phone number.

---

## 3. Target Monorepo Structure

```text
Nayara Invoice/
├── md/                          # This step-by-step guide folder
├── backend/                     # Node.js + Express + Mongoose API (Render Web Service)
│   ├── src/
│   │   ├── config/              # env.js, db.js, cors.js
│   │   ├── models/              # 6 approved Mongoose models only
│   │   ├── services/            # gstCalculator, invoiceNumber, invoice, pdf, payment, report
│   │   ├── controllers/         # Thin HTTP handlers
│   │   ├── routes/v1/           # Versioned /api/v1 routes
│   │   ├── validators/          # Zod schemas
│   │   ├── middlewares/         # apiAccessGuard, validate, errorHandler, notFound, rateLimit
│   │   ├── templates/           # Simple & GST PDF templates
│   │   ├── utils/               # money/paise helpers, amountInWords, apiResponse, AppError
│   │   ├── scripts/             # seedSettings.js (idempotent)
│   │   ├── app.js               # Express app factory
│   │   └── server.js            # Entrypoint & graceful shutdown
│   ├── tests/                   # Automated tests
│   ├── .env.example
│   └── package.json
├── web/                         # React.js SPA (Render Static Site)
│   ├── src/
│   │   ├── api/
│   │   ├── components/
│   │   ├── features/            # dashboard, invoices, products, categories, payments, reports, settings
│   │   ├── hooks/
│   │   ├── routes/
│   │   └── utils/
│   ├── .env.example
│   └── package.json
├── mobile/                      # Flutter app (Android / iOS)
│   ├── lib/
│   │   ├── core/                # config, network client, error handling, theme
│   │   ├── models/              # Dart DTOs matching /api/v1 JSON contracts
│   │   ├── repositories/
│   │   ├── providers/           # Riverpod providers
│   │   ├── features/            # dashboard, invoices, products, categories, payments, reports, settings
│   │   └── widgets/
│   └── pubspec.yaml
└── README.md
```

---

## 4. Approved MongoDB Collections (6 Only)

1. `businesssettings` — `BusinessSetting`
2. `products` — `Product`
3. `categories` — `Category`
4. `invoices` — `Invoice`
5. `invoicesequences` — `InvoiceSequence`
6. `payments` — `Payment`

Do not add `User`, `CompanyUser`, or `Customer` collections. Ask/decide explicitly before adding any extra collection.

---

## 5. API Conventions (`/api/v1`)

### Success Response Envelope
```json
{
  "success": true,
  "message": "Optional message",
  "data": {},
  "meta": {
    "page": 1,
    "limit": 20,
    "total": 42,
    "totalPages": 3
  }
}
```
(`meta` is returned on paginated list endpoints.)

### Error Response Envelope
```json
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid request payload",
    "details": [
      { "field": "items.0.gstRate", "message": "Required for GST invoices" }
    ]
  }
}
```

### Standard HTTP Status Codes
- `200` OK
- `201` Created
- `400` Validation error / malformed request
- `401` / `403` Missing or invalid API access credential
- `404` Resource not found
- `409` Conflict (duplicate name/sequence/invalid state)
- `422` Business rule violation (e.g., editing an issued invoice)
- `429` Rate limit exceeded
- `500` Internal server error

### Route Overview
- `GET /api/v1/health`
- `GET /api/v1/settings`, `PUT /api/v1/settings`
- `GET /api/v1/categories`, `POST /api/v1/categories`, `PUT /api/v1/categories/:id`, `DELETE /api/v1/categories/:id`
- `GET /api/v1/products`, `POST /api/v1/products`, `GET /api/v1/products/:id`, `PUT /api/v1/products/:id`, `DELETE /api/v1/products/:id`
- `POST /api/v1/invoices`, `GET /api/v1/invoices`, `GET /api/v1/invoices/:id`, `PUT /api/v1/invoices/:id` (drafts only), `POST /api/v1/invoices/:id/issue`, `POST /api/v1/invoices/:id/cancel`, `GET /api/v1/invoices/:id/pdf`, `GET /api/v1/invoices/:id/payments`
- `POST /api/v1/payments`, `GET /api/v1/payments`
- `GET /api/v1/reports/summary`

### Common List Query Params
- `page` (default `1`)
- `limit` (default `20`, max `100`)
- `search`
- `sortBy`
- `sortOrder` (`asc` | `desc`)
- Resource-specific filters (`status`, `invoiceType`, `fromDate`, `toDate`, `categoryId`, `isActive`)

---

## 6. Security Strategy (No Login UI ≠ Open Public API)

Choose one approach before deploying to Render:

| Option | Approach | Pros | Cons |
| --- | --- | --- | --- |
| **A. API Access Key (`X-API-Key`)** | Backend checks header against `API_ACCESS_KEY` env var. React/Flutter prompt you once and store it on-device (`localStorage` / `flutter_secure_storage`) — never hardcoded in source. | Simple, works cleanly on Render free tier with Web + Mobile. | Static key; must keep private and rotate if leaked. |
| **B. Private Network / Access Gate** | Cloudflare Tunnel/Access or Tailscale in front of backend. | Strongest network isolation; API isn't freely reachable. | Extra setup; mobile requires VPN/Access app or token flow. |
| **C. Single-Passphrase Unlock** | One shared passphrase exchanged for an HTTP-only cookie (web) or short-lived token (mobile), still no User model. | Better UX & expiry than a raw static key. | Slightly more middleware code. |

Additional baseline controls (always enabled):
- HTTPS only in production
- Strict CORS limited to your React Render origin
- `helmet` security headers
- `express.json({ limit: '1mb' })`
- Rate limiting (`express-rate-limit`)
- Zod input validation and sanitization
- Issued invoices can only be **cancelled**, never permanently deleted
- Secrets stored strictly in backend environment variables

---

## 7. GST & Money Calculation Policy

- Perform **all** money calculations in **integer paise** (`₹1.00 = 100 paise`). Never use unsafe JS floats for totals.
- Support pricing mode per invoice: `exclusive` (default) or `inclusive` (explicitly stored and displayed).
- Support `simple` (no GST) and `gst` (`intra_state`: CGST + SGST; `inter_state`: IGST).
- Never guess supply type from partial addresses — require explicit selection (`intra_state` / `inter_state`) and warn if business/customer state or GSTIN disagrees.
- Never hardcode one GST rate or invent HSN/SAC codes.
- Documented calculation order:
  1. Line base amount (`qty × unitPricePaise`, with inclusive tax back-calculated cleanly if mode is `inclusive`)
  2. Line discount (if supported)
  3. Line taxable amount
  4. Line tax (`CGST + SGST` split evenly with documented odd-paisa rule, or `IGST`)
  5. Subtotal & tax summary grouped by GST rate
  6. Optional invoice-level discount
  7. Optional round-off to nearest `₹1.00` (100 paise)
  8. `grandTotalPaise`
- Legal GST compliance and current tax rates must be checked against current Indian GST rules before production use.

---

## 8. Technology Stack & Hosting Notes

- **Backend:** Node.js (`v22.x`), Express, Mongoose, Zod, `pdfkit`, `helmet`, `cors`, `express-rate-limit`, `dotenv`.
- **Web:** React + Vite, React Router, TanStack Query, React Hook Form + Zod, clean responsive UI.
- **Mobile:** Flutter + Dart, **Riverpod** (`flutter_riverpod`) for state management, `dio` for HTTP, `printing` / `share_plus` / `path_provider` for PDFs.
- **Hosting:** Render Web Service (backend) + Render Static Site (React) + MongoDB Atlas.
- **Render Filesystem Warning:** Render's local disk is **ephemeral**.
  - Generate PDFs on demand from the saved MongoDB invoice snapshot.
  - Store logo files in persistent object storage (Cloudflare R2, AWS S3, or Cloudinary) and keep only the URL/key in `businesssettings`.

---

## Phase 0 Exit Checklist
- [x] Folder structure approved (`Single monorepo: backend/, web/, mobile/`)
- [x] Private API access option chosen (`Option A — X-API-Key entered once per device`)
- [x] Default invoice prefix (`blank/configurable`) and business state (`Maharashtra`) confirmed
- [x] MongoDB Atlas cluster & connection string ready (`Yes`)
- [ ] Ready to proceed to [01-phase-1-backend-foundation.md](./01-phase-1-backend-foundation.md)
