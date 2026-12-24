# Phase 7 — Flutter Mobile Application

**Goal:** Build the Flutter Android/iOS app sharing the exact same `/api/v1` backend contracts and business rules as React. Zero duplicated GST math in Dart.

**Working Folder:** `Nayara Invoice/mobile`

**Recommended State Management:** `flutter_riverpod` (compile-safe, async-friendly `AsyncValue` for loading/error/empty states, easy provider overrides for testing, minimal boilerplate).

---

## Prerequisites
- [ ] Verify Flutter & Dart SDK installed:
  ```bash
  flutter --version
  flutter doctor
  ```
- [ ] Android emulator or physical device ready.

---

## Step-by-Step Tasks

### 1. Create Flutter project
- [ ] Run from `Nayara Invoice/`:
  ```bash
  flutter create mobile
  cd mobile
  ```
- [ ] Add dependencies (versions resolved at install time):
  ```bash
  flutter pub add flutter_riverpod dio intl path_provider printing share_plus flutter_secure_storage
  ```

### 2. Core layer (`mobile/lib/core/`)
- [ ] `config/app_config.dart` — Centralized API base URL using `--dart-define=API_BASE_URL=...` (never hardcode secrets!).
- [ ] `network/dio_client.dart` — Base URL, timeouts, access-key header interceptor (read from `flutter_secure_storage`), logging in debug mode only.
- [ ] `errors/api_exception.dart` — Maps backend error envelope `{ success: false, error: { code, message, details } }` to user-friendly messages.
- [ ] `theme/app_theme.dart` — Clean Material 3 theme.
- [ ] `utils/currency_formatter.dart` — Converts integer paise → formatted `₹` string (`en_IN`).

### 3. Data models & repositories (`mobile/lib/models/`, `mobile/lib/repositories/`)
- [ ] Mirror exact backend JSON contracts:
  - `BusinessSetting`, `Category`, `Product`, `Invoice`, `InvoiceItem`, `TaxSummary`, `TaxBreakup`, `Payment`, `ReportSummary`, `PaginatedResponse<T>`
- [ ] Repositories for `settings`, `categories`, `products`, `invoices`, `payments`, `reports`.

### 4. Riverpod providers & reusable widgets
- [ ] Async providers/notifiers for each feature with pull-to-refresh, pagination, loading, empty, and error states.
- [ ] Shared widgets: `LoadingView`, `EmptyView`, `ErrorView`, `StatusBadge`, `PaiseText`, `ConfirmDialog`.
- [ ] One-time Access Key setup screen (if Option A/C is used) saving securely in `flutter_secure_storage`.

### 5. Screens (`mobile/lib/features/`)
- [ ] **Dashboard:** KPIs + recent invoices + quick action button.
- [ ] **Create / Edit Draft Invoice:**
  - Bill To + Shipped To + "Same as Bill To" toggle
  - Product picker from backend + manual line item option
  - Simple vs. GST, exclusive vs. inclusive, intra-state vs. inter-state
  - Totals fetched live from backend (`POST /api/v1/invoices/calculate`)
  - Save Draft vs. Issue Invoice actions
- [ ] **Invoice History:** Search, filter chips, pagination.
- [ ] **Invoice Detail & PDF Preview:** Snapshot details, tax summary, payments list, Record Payment, Cancel Invoice, PDF Preview / Download / Share (via `printing` & `share_plus`).
- [ ] **Products** (list, search, create/edit, toggle active).
- [ ] **Categories** (list, create/edit, toggle active).
- [ ] **Payments** (history + record payment).
- [ ] **Reports** (date filters + summary cards).
- [ ] **Business Settings** (edit NAYARA profile, bank, prefix, declaration, terms).

---

## Commands (run inside `Nayara Invoice/mobile`)
Local backend testing (Android Emulator maps host machine `localhost` to `10.0.2.2`):
```bash
flutter run --dart-define=API_BASE_URL=http://10.0.2.2:5001/api/v1
```
Physical phone on same Wi-Fi (use your Mac's LAN IP):
```bash
flutter run --dart-define=API_BASE_URL=http://<YOUR_MAC_LAN_IP>:5001/api/v1
```
Static check & tests:
```bash
flutter analyze
flutter test
```

---

## Expected Result & Manual Test Checklist
- [ ] App connects to the same backend and sees data created in React (and vice versa).
- [ ] Creating/editing products, categories, and settings syncs immediately with Web.
- [ ] Creating and issuing an invoice on mobile produces identical totals to Web.
- [ ] PDF preview, download, and share sheet work on emulator/real device.
- [ ] Handles offline/timeout/401/validation errors gracefully without crashing.
- [ ] Zero secrets hardcoded in Dart source code.

## Phase 7 Complete When
- [ ] All checks above pass and you are ready for [08-phase-8-deployment.md](./08-phase-8-deployment.md).
