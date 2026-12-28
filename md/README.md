# NAYARA Enterprises — Step-by-Step Build Guide

This folder contains the complete phase-by-phase build roadmap for the **NAYARA Enterprises** invoice and billing application (Shared Node.js/Express API + MongoDB Atlas + React Web + Flutter Mobile).

Work through the files **in order**, ticking off checkboxes and verifying each phase before moving to the next.

---

## Index

| File | Phase | Status |
| --- | --- | --- |
| [00-architecture-and-conventions.md](./00-architecture-and-conventions.md) | Phase 0 — Architecture, scope, API & security plan | Done |
| [01-phase-1-backend-foundation.md](./01-phase-1-backend-foundation.md) | Phase 1 — Backend foundation (Express + Atlas + health) | Done |
| [02-phase-2-mongoose-models.md](./02-phase-2-mongoose-models.md) | Phase 2 — The 6 Mongoose models + seed script | Done |
| [03-phase-3-products-and-categories.md](./03-phase-3-products-and-categories.md) | Phase 3 — Settings, Categories & Products CRUD APIs | Done |
| [04-phase-4-invoice-engine.md](./04-phase-4-invoice-engine.md) | Phase 4 — GST engine, atomic numbering, invoices, payments & reports | Done |
| [05-phase-5-pdf-generation.md](./05-phase-5-pdf-generation.md) | Phase 5 — A4 Simple & GST PDF templates | Done |
| [06-phase-6-react-web-app.md](./06-phase-6-react-web-app.md) | Phase 6 — React.js web application | Built & prod build passing — awaiting browser test |
| [07-phase-7-flutter-mobile-app.md](./07-phase-7-flutter-mobile-app.md) | Phase 7 — Flutter mobile application | Pending |
| [08-phase-8-deployment.md](./08-phase-8-deployment.md) | Phase 8 — Render + Atlas deployment & production config | Pending |
| [09-phase-9-qa-and-handover.md](./09-phase-9-qa-and-handover.md) | Phase 9 — End-to-end QA, backups & handover | Pending |
| [10-invoice-limit-and-payment-gate.md](./10-invoice-limit-and-payment-gate.md) | Extra Module (draft sketch) — Simple 10-invoice limit | Superseded by #12 |
| [11-invoice-credit-and-paytm-plan.md](./11-invoice-credit-and-paytm-plan.md) | Invoice Credit & Paytm Gateway Plan (Steps 1–13) | Superseded by #12 |
| [12-manual-upi-credit-system-plan.md](./12-manual-upi-credit-system-plan.md) | Manual UPI QR Credit System + Developer Admin Approval (`M1`–`M5`) | Phase M4 built — awaiting browser & M5 QA |

---

## Working Rules

- [ ] Build **one phase at a time**.
- [ ] Run every install/run/test command inside the exact folder stated in the guide.
- [ ] Verify every manual checklist item before checking off a phase.
- [ ] Never commit `.env` files, MongoDB URIs, API keys, or secrets to Git.
- [ ] Never invent PAN, GSTIN, email, bank details, HSN/SAC codes, prices, or GST rates — keep unknown fields blank/configurable.
- [ ] Keep all GST and money math strictly in the **backend** using integer paise.
- [ ] Only use the **6 approved MongoDB collections** (`businesssettings`, `products`, `categories`, `invoices`, `invoicesequences`, `payments`).

---

## Before Starting Phase 1

Decide and note down:
- [x] Monorepo (`backend/`, `web/`, `mobile/`) confirmed? `Yes`
- [x] Private API access method chosen (see `00-architecture-and-conventions.md` Section 6): `Option A — X-API-Key (entered once per device)`
- [x] Default invoice prefix: `Blank / configurable in Settings`
- [x] Business state for GST supply comparison: `Maharashtra`
- [x] MongoDB Atlas cluster & connection string ready? `Yes`
- [ ] OM Enterprises sample invoice ready for **Phase 5** visual layout reference (layout only, never its details).
