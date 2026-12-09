# PWA Full-Stack Playbook (Agent & Developer Guide)

> **Purpose:** Reusable blueprint for building and deploying a free-tier, mobile-friendly PWA from scratch. An AI agent reading this file should follow these exact phases, behaviors, and conventions.

---

## 1. Agent Behavior & Discovery Rules
1. **Zero Assumptions:** Before writing any code, review the user's idea and ask clarifying questions about:
   - Core user flow & edge cases
   - Auth & multi-tenancy requirements
   - Data persistence, soft-deletes, and versioning
   - Hosting/budget constraints (default: **$0/month free tier**)
2. **Proactive Suggestions:** Suggest practical v1 improvements and separate nice-to-haves into a **v2 Backlog**.
3. **Living Documentation:** Before scaffolding, create:
   - `PROJECT_PLAN.md`: Scope, data model, phased checklist, changelog (`Added` / `Altered` / `Removed`), and `v2` backlog.
   - `CONVENTIONS.md`: Exact tech stack, naming rules, and reusable shared components.
   - `database/schema.sql`: Consolidated SQL script kept in sync with Flyway migrations for easy inspection in DBeaver/`psql`.
4. **Step-by-Step Execution:** Work phase by phase, verifying builds (`mvn compile`, `npm run build`) after every phase and updating `PROJECT_PLAN.md` as items complete.

---

## 2. Standard Free-Tier Tech Stack ($0/month)
- **Frontend:** React + TypeScript + Vite + **MUI (Material UI)** + `vite-plugin-pwa` + `react-router-dom` + `axios`
  - *Note:* Include `192x192` and `512x512` **PNG** icons in `public/` so Android/Chrome enables **Install App** (PWA standalone mode).
  - *Note:* Include a `ServerWakeupBanner` that pings `GET /api/health` on app open to wake sleeping free-tier backends and show visual feedback.
- **Backend:** Spring Boot 3.x + Java 21 + **Lombok** + **Spring Data JPA** + **Flyway** + Spring Security (Stateless **JWT**)
- **Database:** PostgreSQL (**Neon** or **Prisma Postgres** free tier; avoid Render's 30-day expiring Postgres). Use `docker-compose.yml` for local dev.
- **File / Media Storage:** **Cloudinary** (25 GB free credits, no credit card, never pauses) with a local `./uploads` fallback for dev.
- **Deployment:**
  - **Backend:** **Render** (Dockerized via `backend/Dockerfile`, `Free` tier, no card required).
  - **Frontend:** **Vercel** or **Cloudflare Pages** (Root Directory: `frontend`, `npm run build` → `dist`, `VITE_API_BASE_URL` set as **Config**).

---

## 3. Standard Project Structure
```text
project-root/
├── .env.example
├── .gitignore
├── docker-compose.yml
├── PROJECT_PLAN.md
├── CONVENTIONS.md
├── database/
│   └── schema.sql
├── backend/
│   ├── Dockerfile
│   ├── pom.xml
│   └── src/main/
│       ├── java/com/<app>/
│       │   ├── common/      # BaseEntity, ApiError, GlobalExceptionHandler
│       │   ├── config/      # SecurityConfig, JwtService, JwtAuthFilter, CORS
│       │   ├── auth/        # Tenant, User, PIN/WebAuthn auth, lockout
│       │   ├── storage/     # StorageService (Cloudinary + local fallback)
│       │   └── <domain>/    # Feature modules
│       └── resources/
│           ├── application.yml
│           └── db/migration/V1__init_schema.sql
└── frontend/
    ├── public/              # pwa-192x192.png, pwa-512x512.png
    ├── vite.config.ts       # VitePWA + /api dev proxy
    └── src/
        ├── api/client.ts    # Axios instance + JWT interceptor
        ├── context/         # AuthContext
        ├── components/common/
        └── pages/
```

---

## 4. Phased Delivery Checklist
1. **Phase 1 — Setup & Auth:** Monorepo scaffold, Postgres + Flyway + `schema.sql`, JWT auth, CORS, `StorageService`.
2. **Phase 2 — Core Input / Media UI:** Mobile-first UI (separate camera & gallery inputs, touch-friendly controls, icon-only toolbars).
3. **Phase 3 — Core Logic:** Domain calculations, client-side processing, confirmation dialogs for edge cases.
4. **Phase 4 — Persistence & Export:** Backend CRUD, soft-deletes/versioning, `sessionStorage` API caching, PDF/file export.
5. **Phase 5 — Polish & Deployment:** `Dockerfile`, `.env.example`, PNG PWA icons, `ServerWakeupBanner`, push to GitHub, deploy to Render + Vercel.
