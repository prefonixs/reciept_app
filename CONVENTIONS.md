# Engineering Conventions & Shared Components

> **Purpose:** Single source of truth for tech stack, coding standards, and reusable components across Frontend and Backend to prevent inconsistencies.

---

## 1. Frontend (React + Vite + TypeScript)
- **UI Library:** **MUI (Material UI)** + `@mui/icons-material`
- **Language:** TypeScript (`.tsx` / `.ts`)
- **PWA:** `vite-plugin-pwa` (manifest, service worker, install prompt)
- **Routing:** `react-router-dom`
- **HTTP Client:** `axios` with a centralized instance (`src/api/client.ts`) that attaches the JWT token and handles `401` / lockout responses uniformly.
- **State / Forms:** React hooks + Context for Auth/Tenant state.

### Planned Common Components (`src/components/common/`)
- `AppLayout.tsx`: Top app bar, shop/tenant name, logout, navigation.
- `PinPad.tsx`: Large, mobile-friendly numeric keypad for PIN entry.
- `ConfirmDialog.tsx`: Reusable confirmation modal (used for empty-row warnings, soft-delete, revert version).
- `LoadingOverlay.tsx`: Full-screen or section spinner for uploads/OCR/PDF generation.
- `NumberInput.tsx`: Touch-friendly decimal input for `Qty`, `Price`, and `Total`.

---

## 2. Backend (Spring Boot 3.x + Java 21)
- **Build Tool:** Maven (`pom.xml`)
- **Boilerplate:** **Lombok** (`@Data`, `@Builder`, `@RequiredArgsConstructor`, `@Slf4j`)
- **Persistence:** **Spring Data JPA** + **PostgreSQL** + **Flyway** (`src/main/resources/db/migration/` for versioned SQL migrations)
- **Consolidated SQL Script:** Maintain an up-to-date `database/schema.sql` file containing the full current schema & seed/alter scripts for easy inspection/execution in DBeaver or `psql`.
- **Security:** Spring Security + **JWT** (stateless auth) + **WebAuthn** (for fingerprint/biometrics)
- **Storage:** AWS SDK v2 (`software.amazon.awssdk:s3`) configured for **Cloudflare R2**
- **PDF Generation:** **OpenPDF** (lightweight, free, LGPL/MPL)
- **Validation & Errors:** `jakarta.validation` (`@Valid`) + global `@RestControllerAdvice` returning a consistent `ApiError` JSON structure (`timestamp`, `status`, `message`, `fieldErrors`).

### Planned Common Backend Packages
- `com.billapp.config`: Security, CORS, S3/R2, WebAuthn config
- `com.billapp.common`: `ApiError`, `BaseEntity` (`createdAt`, `updatedAt`, `deletedAt`), `TenantContext`
- `com.billapp.auth`: Users, Tenants, PIN & WebAuthn login, lockout logic
- `com.billapp.bill`: Bills, BillItems, versioning, PDF export
- `com.billapp.storage`: R2 upload/download/presigned URLs
- `com.billapp.ocr`: Quantity region OCR service

---

## 3. Cross-Cutting Conventions
- **Database Naming:** `snake_case` for tables and columns; plural table names (`tenants`, `users`, `bills`, `bill_items`).
- **API JSON Naming:** `camelCase` for all request/response DTOs.
- **Timestamps:** Always stored and transmitted in **UTC** (`Instant` / ISO-8601).
- **Local Development:** `docker-compose.yml` for local PostgreSQL so you can develop offline without touching production Neon/Prisma DBs.
