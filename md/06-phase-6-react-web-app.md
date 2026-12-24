# Phase 6 — React.js Web Application

**Goal:** Build the responsive React admin web app consuming the shared `/api/v1` backend APIs. Zero duplicated GST math on the frontend — always display backend-calculated totals.

**Working Folder:** `Nayara Invoice/web`

---

## Step-by-Step Tasks

### 1. Scaffold Vite + React app
- [ ] Run from `Nayara Invoice/`:
  ```bash
  npm create vite@latest web -- --template react
  cd web
  npm install
  ```
- [ ] Install recommended packages (versions resolved at install time):
  ```bash
  npm install react-router-dom axios @tanstack/react-query react-hook-form zod @hookform/resolvers lucide-react
  ```
- [ ] Set up styling (Tailwind CSS or clean modular CSS tokens with responsive sidebar/topbar layout).
- [ ] Create `web/.env.example`:
  ```env
  VITE_API_BASE_URL=http://localhost:5001/api/v1
  ```
- [ ] Create `web/.env.local` for local dev. *(Never put `API_ACCESS_KEY` or secrets in `VITE_*` variables!)*

### 2. Core infrastructure (`web/src/`)
- [ ] `api/client.js` — Axios instance with `baseURL`, interceptor attaching user-entered access key from session/local storage (if Option A is chosen), and centralized error normalization.
- [ ] `api/*.api.js` — Typed/clean modules for `settings`, `categories`, `products`, `invoices`, `payments`, `reports`.
- [ ] `components/` — Reusable Button, Input, Select, Modal, ConfirmDialog, DataTable, Pagination, StatusBadge, LoadingState, EmptyState, ErrorBanner, CurrencyDisplay (paise → `₹` formatter).
- [ ] `components/AccessKeyGate.jsx` (if Option A/C chosen) — Clean one-time prompt to enter your API access key on this device (never hardcoded in source).

### 3. Feature modules (`web/src/features/`)
- [ ] **Dashboard:** KPI cards (sales, tax collected, received, outstanding), quick "New Invoice" button, recent invoices list.
- [ ] **Categories:** List/search/filter, create/edit modal, toggle active status.
- [ ] **Products:** List/search/filter by category, create/edit form (name, category, description, HSN/SAC, unit, purchase price, selling price, GST rate), active/inactive toggle.
- [ ] **Invoices — List/History:** Search, status/type/date filters, pagination, quick actions (view, edit draft, download PDF, cancel).
- [ ] **Invoices — Create / Edit Draft:**
  - `invoiceType` (`simple` / `gst`), `pricingMode` (`exclusive` / `inclusive`), `supplyType` (`intra_state` / `inter_state` for GST), `reverseCharge`, `invoiceDate`, `dueDate`, `referenceNumber`.
  - **Bill To** form (name, address, PAN, email, mobile, GSTIN/UIN).
  - **Same as Bill To** checkbox + **Shipped To** form.
  - Multi-row items editor: pick product from backend (auto-fills editable snapshot fields) OR add manual item; add/remove rows.
  - Live summary powered by backend `POST /api/v1/invoices/calculate` (debounced) showing subtotal, CGST/SGST/IGST breakup, discount, round-off, grand total.
  - Separate actions: **Save Draft** vs **Issue Invoice** (with confirmation modal).
- [ ] **Invoice Detail & Preview:** Read-only snapshot view, tax breakup, payment history + "Record Payment" modal, cancel issued invoice action, Download / Print / Share PDF buttons.
- [ ] **Payments:** Payment history table, filters, record payment modal linked to issued invoices.
- [ ] **Reports:** Date-range & invoice-type filters, sales/tax/collected/outstanding summary cards, print/export view.
- [ ] **Business Settings:** Edit NAYARA details, address, contact, registration (PAN/GSTIN/email), bank details, logo URL, invoice prefix, default template, declaration, terms.

---

## Commands (run inside `Nayara Invoice/web`)
```bash
npm run dev
npm run build
```

---

## Expected Result & Manual Test Checklist
- [ ] Responsive layout works on desktop and mobile widths.
- [ ] Can update Business Settings and see changes reflected on new drafts.
- [ ] Can create/edit/search Categories and Products.
- [ ] "Same as Bill To" copies/syncs Shipped To cleanly and unchecking allows separate values.
- [ ] Changing item qty/rate/GST/supplyType updates totals from backend API (check Network tab).
- [ ] Save Draft → Edit Draft → Issue Invoice flow works end-to-end.
- [ ] Issued invoice cannot be edited; PDF preview/download/print works cleanly.
- [ ] Recording partial and full payment updates invoice status badge & dashboard KPIs.
- [ ] `npm run build` succeeds with zero errors.

## Phase 6 Complete When
- [ ] All checks above pass and you are ready for [07-phase-7-flutter-mobile-app.md](./07-phase-7-flutter-mobile-app.md).
