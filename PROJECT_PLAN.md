# Grocery Bill Generator (PWA) — Project Plan & Living Tracker

> **Purpose:** Turn a handwritten vertical grocery list photo into a clean, editable bill with item image crops, OCR-assisted quantities, and PDF export.
> **Last Updated:** 2026-12-05

---

## 1. Free-Tier Architecture & Hosting Stack
To keep hosting **$0/month** while ensuring data persistence:
- **Frontend (React + Vite PWA):** **Cloudflare Pages** or **Vercel** (free static hosting + HTTPS, required for PWA & camera/biometrics).
- **Backend (Spring Boot):** **Koyeb** or **Render** free tier (Dockerized Spring Boot; note: free instances sleep after inactivity, so expect a ~15–30s cold start on first request).
- **Database (PostgreSQL):** **Neon** (serverless Postgres, 0.5–1 GB free) or **Prisma Postgres** (2 GB free, no time limit). *Avoid Render's free Postgres as it expires after 30 days.*
- **Object Storage (Images & PDFs):** **Cloudflare R2** (10 GB/month free, S3-compatible API, zero egress fees).

---

## 2. Finalized v1 Scope & Decisions
- **Multi-user & Multi-tenant:** Support multiple shops (`tenants`) and multiple users per shop.
- **Auth & Security:**
  - **Registration:** Requires `shop_code`, `phone` or `email` (at least one mandatory), and `pin`.
  - **Primary Login:** Fingerprint / Biometric login via **WebAuthn** (Passkeys/platform authenticator on mobile).
  - **Fallback Login:** Per-user **PIN** stored hashed in DB.
  - **Lockout:** Configurable via DB flags on `users` (e.g., `lockout_enabled`, `max_pin_attempts = 3`, `lockout_window_minutes = 5`, `lockout_duration_minutes = 5`, `failed_attempts`, `locked_until`).
- **Image Handling:**
  - Client-side EXIF orientation fix + manual 90° rotate + compression (max ~1600px width) before upload.
  - Store original photo + individual row item crops in Cloudflare R2.
- **Row & Qty Detection:**
  - **Horizontal splitting:** Auto-detect horizontal rows + manual add / delete / merge tools.
  - **Vertical divider:** Draggable straight vertical line separating **Item (left)** from **Qty (right)** (defaulting to rightmost ~25%).
  - **Qty OCR:** Run OCR only on the right-hand Qty region, extracting numeric values only (stripping units like `kg`, `g`, `pcs`). Always editable.
- **Billing & Calculation Logic:**
  - Table columns: `Item` (image crop), `Qty` (editable number), `Price` (editable), `Total` (editable).
  - Filling `Price` → `Total = Price × Qty` (recalculates if `Qty` changes).
  - Filling `Total` directly → clears `Price`.
  - Empty/zero `Price` or `Total` rows → show a warning on Save, but allow proceeding if confirmed.
  - Optional `customer_name` and `description` fields on the bill.
- **Soft Delete & Versioned Edits:**
  - Bills support soft delete (`deleted_at`) and versioned edits (`bill_versions` or `version` + `parent_bill_id`) so previous versions can be viewed or reverted.
- **PDF Export:**
  - Include item image crops in the PDF table.
  - User-selectable format/size options at export time (e.g., **A4**, **Letter**, **80mm Thermal**, **58mm Thermal**).

---

## 3. High-Level Data Model (v1)
- `tenants` (`id`, `name`, `created_at`)
- `users` (`id`, `tenant_id`, `username`, `pin_hash`, `webauthn_credential_id`, `lockout_enabled`, `max_pin_attempts`, `lockout_window_minutes`, `lockout_duration_minutes`, `failed_attempts`, `first_failed_at`, `locked_until`, `created_at`)
- `bills` (`id`, `tenant_id`, `created_by`, `version`, `is_current`, `parent_bill_id`, `customer_name`, `description`, `grand_total`, `original_image_url`, `pdf_url`, `created_at`, `deleted_at`)
- `bill_items` (`id`, `bill_id`, `item_image_url`, `qty`, `price`, `total`, `sort_order`)

---

## 4. Implementation Roadmap

### Phase 1: Project Setup & Auth
- [x] Initialize React (Vite + PWA) frontend & Spring Boot (Maven) backend
- [x] Configure PostgreSQL (Docker Compose) + Flyway migrations + consolidated `database/schema.sql`
- [x] Configure Cloudflare R2 (S3 SDK) storage service
- [x] Implement multi-tenant User & PIN auth + DB-flag-controlled lockout
- [x] Implement WebAuthn (fingerprint) registration & login

### Phase 2: Photo Upload & Cropping UI
- [x] Camera/photo upload with client-side EXIF orientation, manual rotate, and compression
- [x] Manual horizontal row splitting (add / delete / merge) + draggable vertical Qty divider
- [x] Auto horizontal row detection

### Phase 3: Billing Table & OCR
- [x] Qty region OCR (numeric extraction)
- [x] Mobile-friendly billing table (`Item` crop, `Qty`, `Price`, `Total`, `Grand Total`)
- [x] Price/Total auto-calculation & empty-row warning on save
- [x] Optional `customer_name` and `description` fields

### Phase 4: Save, Versioning & PDF Export
- [x] Save bill + upload original & cropped images
- [x] PDF generation with item crops & user-selectable size (A4 / Letter / 80mm / 58mm)
- [x] Past bills list, view, version history/revert, and soft delete

### Phase 5: Polish & Deployment
- [x] Error handling, loading states, mobile UX polish
- [x] Deploy Frontend (Cloudflare Pages/Vercel) + Backend (Koyeb/Render) configs (`Dockerfile`, `.env.example`)

---

## 5. Changelog (Added / Altered / Removed)
| Date | Type | Description |
| :--- | :--- | :--- |
| 2026-12-05 | **Added** | Multi-tenant & multi-user support; WebAuthn fingerprint login; DB-flag-controlled PIN lockout. |
| 2026-12-05 | **Added** | Soft delete & versioned bill edits; optional `customer_name` and `description` fields. |
| 2026-12-05 | **Added** | Draggable vertical divider for Qty OCR; client-side image compression & orientation fix. |
| 2026-12-05 | **Altered** | PDF export now supports user-selectable sizes (A4, Letter, 80mm, 58mm) and includes item image crops. |
| 2026-12-05 | **Altered** | PIN restricted to strictly 4 digits; landing page changed from Dashboard to `<shopName>-bills` (Past Bills) with header Enable Fingerprint button that hides once enabled. |

---

## 6. v2 / Later Backlog
- [ ] **WhatsApp / Web Share API** button for one-tap PDF sharing
- [ ] **Direct Bluetooth / ESC-POS** thermal printing
- [ ] **Better offline support** (IndexedDB queue + background sync)
- [ ] **Price suggestions** / lightweight item history
- [ ] **Multi-language UI** support
- [ ] **Forgot PIN / Reset PIN** flow (via email/SMS)
