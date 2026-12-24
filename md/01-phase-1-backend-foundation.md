# Phase 1 — Backend Foundation

**Goal:** Initialize the Node.js + Express backend, connect to MongoDB Atlas, add environment validation, security middlewares, centralized error handling, and a `/api/v1/health` check endpoint.

**Working Folder:** `Nayara Invoice/backend`

---

## Prerequisites
- [ ] Node.js (`v22+`) and npm installed.
- [ ] MongoDB Atlas cluster created (free M0 tier works for personal use).
- [ ] Atlas database user created (username + strong password).
- [ ] Atlas Network Access allows your current IP address (for local dev).
- [ ] Connection string copied (format: `mongodb+srv://<user>:<password>@<cluster>/<dbname>?retryWrites=true&w=majority`).

---

## Step-by-Step Tasks

### 1. Create folder and initialize npm
- [ ] Create `backend/` folder and `src/` subfolders:
  - `src/config`
  - `src/models`
  - `src/services`
  - `src/controllers`
  - `src/routes/v1`
  - `src/validators`
  - `src/middlewares`
  - `src/templates`
  - `src/utils`
  - `src/scripts`
  - `tests`
- [ ] Run in `backend/`:
  ```bash
  npm init -y
  ```
- [ ] Install runtime dependencies (compatible current versions resolved at install time):
  ```bash
  npm install express mongoose dotenv cors helmet express-rate-limit zod morgan
  ```
- [ ] Install dev dependencies:
  ```bash
  npm install -D nodemon
  ```

### 2. Configure `package.json` scripts
- [ ] Set `"type": "module"` (or decide CommonJS consistently across the backend).
- [ ] Add scripts:
  - `"dev": "nodemon src/server.js"`
  - `"start": "node src/server.js"`
  - `"test": "node --test"`

### 3. Environment files
- [ ] Create `backend/.env.example` (safe to commit — **no real secrets**):
  ```env
  NODE_ENV=development
  PORT=5001
  MONGODB_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/nayara_invoice?retryWrites=true&w=majority
  CORS_ORIGIN=http://localhost:5173
  API_ACCESS_KEY=replace-with-long-random-secret
  RATE_LIMIT_WINDOW_MS=900000
  RATE_LIMIT_MAX=100
  ```
- [ ] Create `backend/.env` locally (copy from `.env.example` and fill your real values).
- [ ] Create root `.gitignore` containing: `node_modules/`, `.env`, `.env.*` (except `!.env.example`), `dist/`, `build/`, `.DS_Store`.

### 4. Core config & utility files
- [ ] `backend/src/config/env.js` — Load `.env` and validate required env vars with Zod; fail fast if missing.
- [ ] `backend/src/config/db.js` — Connect to MongoDB Atlas with Mongoose, log connection state cleanly, and handle graceful disconnect.
- [ ] `backend/src/utils/AppError.js` — Custom error class with `statusCode`, `code`, `details`.
- [ ] `backend/src/utils/apiResponse.js` — Helper for consistent `{ success, message, data, meta }` responses.

### 5. Middlewares
- [ ] `backend/src/middlewares/notFound.js` — Return `404` JSON envelope for unknown routes.
- [ ] `backend/src/middlewares/errorHandler.js` — Map `AppError`, `ZodError`, Mongoose `ValidationError`, `CastError`, and duplicate key (`11000`) to clean JSON error responses (hide stack traces in production).
- [ ] `backend/src/middlewares/validate.js` — Reusable Zod middleware for `{ body, query, params }`.
- [ ] `backend/src/middlewares/apiAccessGuard.js` — Optional/configurable access key guard (skips `/api/v1/health`, enforces chosen private access method).

### 6. Express app, health route & server startup
- [ ] `backend/src/routes/v1/health.routes.js` — `GET /api/v1/health` returning server status, uptime, and MongoDB `readyState`.
- [ ] `backend/src/routes/v1/index.js` — Mount v1 routes.
- [ ] `backend/src/app.js` — Configure `helmet`, `cors` (restricted to `CORS_ORIGIN`), `express.json({ limit: '1mb' })`, `morgan`, rate limiter, `/api/v1` router, `notFound`, `errorHandler`.
- [ ] `backend/src/server.js` — Connect to DB first, then listen on `PORT`; handle `SIGINT`/`SIGTERM` graceful shutdown.

---

## Commands (run inside `Nayara Invoice/backend`)
```bash
npm run dev
```

In a second terminal, test the health endpoint:
```bash
curl http://localhost:5001/api/v1/health
```

---

## Expected Result & Manual Test Checklist
- [x] Console confirms MongoDB Atlas connected and server listening (verified live against `nayara_invoice` on Atlas).
- [x] `GET /api/v1/health` returns HTTP `200` with `{ "success": true, "data": { "status": "ok", "database": "connected" } }`.
- [x] Requesting an unknown URL (`GET /api/v1/unknown`) returns HTTP `404` with the standard error envelope.
- [x] Sending invalid JSON body returns HTTP `400` (`INVALID_JSON`) with the standard error envelope (not an HTML crash page).
- [x] Temporarily removing `MONGODB_URI` causes startup to fail cleanly with a clear validation message.
- [x] `.env` ignore rule is present in root `.gitignore` *(initialize Git when ready to commit)*.

## Phase 1 Complete When
- [x] All checks above pass and you are ready for [02-phase-2-mongoose-models.md](./02-phase-2-mongoose-models.md).
