# Phase 3 — Settings, Categories & Products APIs

**Goal:** Build complete CRUD APIs for Business Settings, Categories, and Products with Zod validation, pagination, search, sorting, filtering, and consistent response envelopes.

**Working Folder:** `Nayara Invoice/backend`

---

## Step-by-Step Tasks

### 1. Business Settings API
- [ ] `src/validators/settings.validator.js`
  - Validate business details, address, email format (allow empty string), PAN/GSTIN format when supplied, bank details, invoice settings (`prefix`, `defaultTemplate`, `currency`, `showLogo`), declaration, terms.
- [ ] `src/controllers/settings.controller.js`
- [ ] `src/routes/v1/settings.routes.js`
  - `GET /api/v1/settings` — Fetch the single NAYARA settings document.
  - `PUT /api/v1/settings` — Update settings (does NOT modify any already-issued invoice snapshots).

### 2. Categories API
- [ ] `src/validators/category.validator.js`
- [ ] `src/controllers/category.controller.js`
- [ ] `src/routes/v1/category.routes.js`
  - `GET /api/v1/categories` — Supports `page`, `limit`, `search`, `isActive`, `sortBy`, `sortOrder`.
  - `POST /api/v1/categories` — Returns `201`. Rejects duplicate names with `409`.
  - `PUT /api/v1/categories/:id` — Updates category; validates `ObjectId`.
  - `DELETE /api/v1/categories/:id` — Soft-deactivate (`isActive: false`) if products reference it, or delete safely (document chosen behavior).

### 3. Products API
- [ ] `src/validators/product.validator.js`
  - Validate `productName`, optional `categoryId`, `description`, `hsnSacCode`, `unit`, optional `purchasePrice` (converted to paise or accepted as paise — keep contract explicit and consistent!), `sellingPrice`, `gstRate`, `isActive`.
- [ ] `src/controllers/product.controller.js`
- [ ] `src/routes/v1/product.routes.js`
  - `GET /api/v1/products` — Supports `page`, `limit`, `search` (name, description, HSN/SAC), `categoryId`, `isActive`, `sortBy`, `sortOrder`.
  - `POST /api/v1/products` — Verify `categoryId` exists if provided; return `201`.
  - `GET /api/v1/products/:id` — Populate category name; return `404` if missing.
  - `PUT /api/v1/products/:id` — Update product; never mutates existing invoice snapshots.
  - `DELETE /api/v1/products/:id` — Soft-deactivate (`isActive: false`) so references remain safe.

### 4. Register routes
- [ ] Mount `/settings`, `/categories`, and `/products` in `src/routes/v1/index.js`.

---

## Request / Response Contract Check
- [ ] Decide money format in JSON APIs and stick to it everywhere (React + Flutter + Backend):
  - Recommended: return both `sellingPricePaise` (integer, authoritative) or clearly named fields consistently across all endpoints and document in README.
- [ ] Invalid Mongo `ObjectId` returns `400` (`INVALID_ID`), not `500`.

---

## Commands (run inside `Nayara Invoice/backend`)
```bash
npm run dev
```

Test with Postman, Thunder Client, Insomnia, or `curl`.

---

## Manual Test Checklist
- [x] `GET /api/v1/settings` returns seeded NAYARA Enterprises settings.
- [x] `PUT /api/v1/settings` updates fields partially (preserving sibling address fields) and rejects invalid email (`400`).
- [x] `POST /api/v1/categories` creates a category; case-insensitive duplicate name returns `409`.
- [x] `GET /api/v1/categories?search=...&isActive=true&page=1&limit=10` returns correct `meta`.
- [x] `POST /api/v1/products` with invalid/nonexistent `categoryId` returns `400` (`CATEGORY_NOT_FOUND`).
- [x] `GET /api/v1/products?search=<hsn>` finds matching product.
- [x] `PUT /api/v1/products/:id` updates price cleanly (float paise rejected with `400`).
- [x] `DELETE /api/v1/products/:id` marks product inactive; `DELETE /api/v1/categories/:id` soft-deactivates when products reference it.
- [x] Invalid ID (`GET /api/v1/products/not-an-id`) returns `400` JSON error envelope.

## Phase 3 Complete When
- [x] All checks above pass and you are ready for [04-phase-4-invoice-engine.md](./04-phase-4-invoice-engine.md).
