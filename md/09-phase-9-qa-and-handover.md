# Phase 9 — QA, Backups & Handover

**Goal:** Run final end-to-end verification, validate GST/PDF accuracy and backup/restore, and compile final documentation for long-term personal use.

---

## Step-by-Step Tasks

### 1. Calculation & Data Integrity QA
- [ ] Run all backend automated tests (`npm test` inside `backend/`) and confirm 100% pass.
- [ ] Verify against real sample cases:
  - [ ] Simple invoice (no GST)
  - [ ] Intra-state GST (CGST + SGST)
  - [ ] Inter-state GST (IGST)
  - [ ] Multiple GST rates on the same invoice (e.g., 5% + 18%)
  - [ ] Inclusive vs. exclusive pricing
  - [ ] Odd-paisa rounding & round-off to nearest rupee
  - [ ] Concurrent invoice numbering (zero duplicates)
  - [ ] Same Bill To / Shipped To vs. different addresses
  - [ ] Snapshot immutability after editing Product price/GST & Business Settings
  - [ ] Partial payment, full payment, cancellation handling
  - [ ] PDF totals exactly match stored invoice totals
- [ ] Review Indian GST rules, HSN/SAC codes, and legal invoice wording with your CA/accountant before issuing real tax invoices.

### 2. Security & Backup/Restore Verification
- [ ] Confirm no secrets exist anywhere in Git history, React bundle, or Flutter source.
- [ ] Perform a manual backup export (`mongodump` / Atlas snapshot) of all 6 collections.
- [ ] Test restoring that backup into a temporary test database and verify document counts and sample invoice PDF rendering.
- [ ] Document rotation steps for `API_ACCESS_KEY` and MongoDB password.

### 3. Final Documentation Checklist
- [ ] Root `README.md` with architecture overview and quick-start links.
- [ ] Setup guide (local dev for backend, React, Flutter).
- [ ] Complete `.env.example` templates (without real secrets) for `backend/` and `web/`.
- [ ] API documentation covering all `/api/v1` endpoints, request/response examples, and error codes.
- [ ] Deployment guide & Render cold-start notes.
- [ ] Known limitations & future improvements list:
  - Render free-tier cold start delay
  - Manual backups if on Atlas M0 free tier
  - Future ideas: Credit/Debit notes, e-Invoicing/IRN integration if ever required, WhatsApp direct share templates, recurring invoices, CSV/Excel GST filing export (GSTR-1 summary).

---

## Final Handover Sign-Off
- [ ] Production backend healthy
- [ ] Production React site verified
- [ ] Flutter release build verified on phone
- [ ] Backup & restore tested
- [ ] Documentation complete
- [ ] Ready for live personal use at **NAYARA Enterprises**!
