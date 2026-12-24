# Phase 8 — Deployment (Render + MongoDB Atlas)

**Goal:** Deploy the backend API to a Render Web Service, the React web app to a Render Static Site, lock down production security, configure persistent logo storage if needed, and point Flutter to the production URL.

---

## Important Render Limitation Reminder
- Render's local disk is **ephemeral** — files written to disk disappear on deploy/restart/sleep.
- **PDFs** are safe because they are generated dynamically from MongoDB snapshots on every request.
- **Logos** must be stored in persistent object storage (Cloudflare R2, AWS S3, or Cloudinary) — save only the URL/key in `businesssettings`.

---

## Step-by-Step Tasks

### 1. Prepare Git Repository
- [ ] Confirm `.gitignore` excludes `.env`, `.env.local`, `node_modules/`, build outputs.
- [ ] Scan codebase to verify **zero** hardcoded MongoDB URIs, API keys, or secrets exist in `backend/`, `web/`, or `mobile/`.
- [ ] Push repository to GitHub (private repo recommended).

### 2. MongoDB Atlas Production Setup
- [ ] Confirm strong DB user password and minimal required role (`readWrite` on `nayara_invoice`).
- [ ] Configure Network Access (Render outbound IP list if available, or strict credential + TLS — document trade-off if using `0.0.0.0/0` on Render free tier).
- [ ] Run `seed:settings` against production DB (only once; script is idempotent).
- [ ] Enable/document backup strategy (Atlas automated snapshots or scheduled `mongodump`).

### 3. Deploy Backend (`Render Web Service`)
- [ ] Root Directory: `backend`
- [ ] Build Command: `npm install`
- [ ] Start Command: `npm start`
- [ ] Health Check Path: `/api/v1/health`
- [ ] Environment Variables (Render dashboard only):
  - `NODE_ENV=production`
  - `MONGODB_URI=<Atlas URI>`
  - `CORS_ORIGIN=https://<your-react-site>.onrender.com`
  - `API_ACCESS_KEY=<long random secret>` (or chosen security option vars)
  - `RATE_LIMIT_WINDOW_MS=900000`
  - `RATE_LIMIT_MAX=100`
- [ ] Verify deployed health URL returns `200` with `database: "connected"`.

### 4. Deploy React Web App (`Render Static Site`)
- [ ] Root Directory: `web`
- [ ] Build Command: `npm install && npm run build`
- [ ] Publish Directory: `dist`
- [ ] Environment Variable:
  - `VITE_API_BASE_URL=https://<your-backend>.onrender.com/api/v1`
- [ ] Add SPA Rewrite Rule in Render: `/*` → `/index.html` (type: `Rewrite`) so React Router deep links don't 404.
- [ ] Update backend `CORS_ORIGIN` to the exact deployed React URL and redeploy backend if changed.

### 5. Persistent Logo Storage (optional, when logo asset is ready)
- [ ] Create bucket/account on Cloudflare R2, AWS S3, or Cloudinary.
- [ ] Upload NAYARA logo and save the public/signed URL in **Business Settings**.
- [ ] Confirm logo renders inside generated PDFs on Render even after a service restart.

### 6. Build Flutter with Production URL
- [ ] Run/build with `--dart-define`:
  ```bash
  flutter build apk --release --dart-define=API_BASE_URL=https://<your-backend>.onrender.com/api/v1
  ```
- [ ] Test installing APK on real Android phone and entering your API access key once.

---

## Expected Result & Manual Test Checklist
- [ ] `https://<backend>.onrender.com/api/v1/health` returns `200` over HTTPS.
- [ ] Unauthenticated write request (without access key) is rejected (`401`/`403`).
- [ ] React site loads cleanly and refreshes deep routes (e.g., `/invoices`) without 404.
- [ ] CORS allows your React domain and rejects arbitrary browser origins.
- [ ] Creating an invoice on **Web**, recording a payment on **Flutter**, and downloading PDF works end-to-end against production.
- [ ] Render free-tier cold start behavior verified and acceptable (friendly loading message shown in UI).

## Phase 8 Complete When
- [ ] All checks above pass and you are ready for [09-phase-9-qa-and-handover.md](./09-phase-9-qa-and-handover.md).
