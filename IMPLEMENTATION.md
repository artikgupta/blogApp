# BlogApp Implementation TODO

This file is the execution checklist for building a full-stack Blog application using **React** (web), **Express.js** (API), and **PostgreSQL** (database).

- **Rule**: each milestone must be **testable** and **deployable** on its own.
- **Progress tracking**: check items off as you go. Keep milestones small; ship often.

## Project shape (recommended)

- `apps/api/` — Express API server
- `apps/web/` — React web app
- `infra/` — local DB, deploy notes, scripts

If you choose a different structure, update the commands below accordingly.

## Environments & URLs (fill in)

- **Local API**: `http://localhost:4000`
- **Local Web**: `http://localhost:5173` (or `3000`)
- **Deployed API**: `<YOUR_API_URL>`
- **Deployed Web**: `<YOUR_WEB_URL>`
- **Deployed DB**: managed Postgres connection string in API env var

## Conventions (MVP)

- **Primary entity**: `Post { id, title, body, created_at, updated_at }`
- **Read API**:
  - `GET /health`
  - `GET /posts`
  - `GET /posts/:id`
- **Later**: auth + admin CRUD

---

## M0 — Repo + tooling skeleton (deployable placeholders)

### Goal
Have a monorepo skeleton where **web and api both start** with placeholders, with repeatable scripts.

### Deliverables
- [x] Root package manager setup (npm workspaces, pnpm, or yarn) with scripts:
  - [x] `dev:web`
  - [x] `dev:api`
  - [x] `dev` (runs both)
- [x] `apps/api/` Express server with:
  - [x] `GET /health` returns `{ ok: true }`
  - [x] `GET /` returns a simple string
- [x] `apps/web/` React app with:
  - [x] Home page renders "BlogApp"
  - [x] Environment-based API base URL (even if unused yet)
- [x] `.env.example` files for API and Web

### Acceptance tests (local)
- [ ] Run web + api concurrently:

```bash
npm run dev
```

- [ ] API health responds:

```bash
curl -sS http://localhost:4000/health
```

Expected (example):

```json
{ "ok": true }
```

- [ ] Web loads in browser and shows "BlogApp".

### Deployable artifact
- **API**: deploy Express server (placeholder routes) to your host.
- **Web**: deploy static React build (placeholder UI) to your host.

### Deploy verification
- [ ] `GET <YOUR_API_URL>/health` returns `{ ok: true }`
- [ ] Open `<YOUR_WEB_URL>` and see the placeholder UI.

---

## M1 — Postgres local + migrations (schema deployable)

### Goal
Bring up PostgreSQL locally and establish a repeatable migration workflow.

### Deliverables
- [x] `infra/` has local Postgres setup (Docker Compose recommended)
- [x] Migration tool selected and wired into `apps/api/` scripts (pick one):
  - [x] Prisma migrations
  - [x] Knex migrations
  - [x] dbmate
- [x] Initial schema migration creates `posts` table with:
  - [x] `id` (uuid or serial/bigserial)
  - [x] `title` (text, non-null)
  - [x] `body` (text, non-null)
  - [x] `created_at`, `updated_at` (timestamps)
- [x] Seed script inserts 2–5 posts
- [x] API `.env` supports `DATABASE_URL`

### Acceptance tests (local)
- [ ] Start Postgres:

```bash
docker compose up -d
```

- [ ] Apply migrations from a clean DB:

```bash
npm run -w apps/api db:migrate
```

- [ ] Seed data:

```bash
npm run -w apps/api db:seed
```

- [ ] Verify posts exist (example using psql):

```bash
psql "$DATABASE_URL" -c "select id, title, created_at from posts order by created_at desc limit 5;"
```

Expected: 2–5 rows returned.

### Deployable artifact
- **DB schema**: deployable as migrations applied to a managed Postgres instance.

### Deploy verification
- [ ] Run migrations against deployed DB (via pipeline or manual command) and verify the `posts` table exists.

---

## M2 — API v1 read-only (posts list/detail, DB-backed)

### Goal
Expose a stable read-only API backed by Postgres.

### Deliverables
- [x] API connects to Postgres using `DATABASE_URL`
- [x] `GET /health` checks:
  - [x] server ok
  - [x] DB connectivity ok
  - [x] returns structured JSON (example below)
- [x] `GET /posts` returns an array of posts (newest first)
- [x] `GET /posts/:id` returns one post or 404
- [x] Error responses are consistent:
  - [x] `{ error: { code, message } }` (or similar)
- [x] Integration tests (supertest) cover:
  - [x] `/health`
  - [x] `/posts`
  - [x] `/posts/:id` success + 404

### Acceptance tests (local)
- [ ] API returns DB-aware health:

```bash
curl -sS http://localhost:4000/health
```

Expected (example):

```json
{ "ok": true, "db": { "ok": true } }
```

- [ ] List posts:

```bash
curl -sS http://localhost:4000/posts
```

Expected: JSON array with at least the seeded posts.

- [ ] Get one post:

```bash
curl -sS http://localhost:4000/posts/<A_VALID_ID>
```

Expected: JSON object with matching `id`.

- [ ] Run tests:

```bash
npm test -w apps/api
```

Expected: passing.

### Deployable artifact
- **API**: deployed Express API connected to a managed Postgres DB.

### Deploy verification
- [ ] `GET <YOUR_API_URL>/health` returns `{ ok: true, db: { ok: true } }`
- [ ] `GET <YOUR_API_URL>/posts` returns seeded or real posts.

---

## M3 — Web v1 read-only (posts list/detail)

### Goal
Ship a usable read-only UI consuming the deployed API.

### Deliverables
- [ ] Web uses env var for API base URL (e.g. `VITE_API_BASE_URL`)
- [ ] Home page:
  - [ ] loads posts list from API
  - [ ] shows loading and error states
- [ ] Post detail page:
  - [ ] loads post by id
  - [ ] handles 404
- [ ] Basic navigation between list and detail

### Acceptance tests (local)
- [ ] Start web pointing to local API:

```bash
VITE_API_BASE_URL=http://localhost:4000 npm run -w apps/web dev
```

- [ ] Open the web app and confirm:
  - [ ] posts render
  - [ ] clicking a post opens detail
  - [ ] network requests go to the API base URL

### Deployable artifact
- **Web**: deployed static web app configured to use the deployed API URL.

### Deploy verification
- [ ] Open `<YOUR_WEB_URL>` and confirm it lists posts coming from `<YOUR_API_URL>`.

---

## M4 — Auth (admin)

### Goal
Introduce authentication so only admins can mutate content (while reads remain public).

### Deliverables
- [x] DB migration creates `users` table with:
  - [x] `id`
  - [x] `email` (unique)
  - [x] `password_hash`
  - [x] `is_admin` boolean
  - [x] timestamps
- [x] API endpoints:
  - [x] `POST /auth/login` returns JWT
  - [x] (optional) `POST /auth/logout` (if using cookies/sessions)
- [x] Auth middleware:
  - [x] verifies JWT
  - [x] attaches user to request
  - [x] enforces `is_admin` for admin routes
- [x] Web:
  - [x] login screen
  - [x] stores token (prefer httpOnly cookie if you implement it; otherwise local storage for MVP)

### Acceptance tests (local)
- [ ] Create an admin user (seed or script) and login:

```bash
curl -sS -X POST http://localhost:4000/auth/login \
  -H "content-type: application/json" \
  -d '{"email":"admin@example.com","password":"password"}'
```

Expected: `{ token: "<jwt>" }` (or cookie set).

- [ ] Protected endpoint denies without auth and allows with auth (create one `/admin/ping` if helpful).
- [ ] API tests cover login + auth middleware.

### Deployable artifact
- **API**: deployed with auth enabled.
- **Web**: deployed with login flow.

### Deploy verification
- [ ] Login works against deployed API and protected admin endpoint behaves correctly.

---

## M5 — Admin CRUD for posts (create/edit/delete)

### Goal
Admins can manage posts end-to-end.

### Deliverables
- [x] API routes (admin-only):
  - [x] `POST /posts`
  - [x] `PUT /posts/:id`
  - [x] `DELETE /posts/:id`
- [x] Input validation (title/body required)
- [x] Web admin UI:
  - [x] create post form
  - [x] edit post form
  - [x] delete action with confirmation
- [x] Tests:
  - [x] API integration tests for CRUD + authz
  - [x] Web smoke test of create/edit/delete

### Acceptance tests (local)
- [ ] Create:

```bash
curl -sS -X POST http://localhost:4000/posts \
  -H "content-type: application/json" \
  -H "authorization: Bearer <jwt>" \
  -d '{"title":"Hello","body":"World"}'
```

Expected: 201 + created post JSON.

- [ ] Update:

```bash
curl -sS -X PUT http://localhost:4000/posts/<id> \
  -H "content-type: application/json" \
  -H "authorization: Bearer <jwt>" \
  -d '{"title":"Hello 2","body":"World 2"}'
```

- [ ] Delete:

```bash
curl -sS -X DELETE http://localhost:4000/posts/<id> \
  -H "authorization: Bearer <jwt>"
```

Expected: 204.

### Deployable artifact
- **API**: deployed with admin CRUD enabled.
- **Web**: deployed with admin editor.

### Deploy verification
- [ ] Use deployed web to create/edit/delete and confirm changes show up on the public list/detail pages.

---

## M6 — Production hardening (safe defaults)

### Goal
Make the app production-ready enough for real users.

### Deliverables
- [x] Strict env validation on API startup (fail fast)
- [x] CORS configured to allow only the web origin(s)
- [x] Security headers enabled
- [x] Rate limiting on auth endpoints
- [x] Structured request logging + request id
- [x] Separate `GET /ready` (optional) that checks DB/migrations

### Acceptance tests
- [ ] Start API without required env var and confirm it exits non-zero
- [ ] Confirm web origin can call API but random origin is blocked by CORS
- [ ] Confirm rate limit triggers after N requests

### Deployable artifact
- **API/Web**: hardened release.

### Deploy verification
- [ ] Basic smoke checks pass on deployed endpoints; logs show request ids; CORS behaves correctly.

---

## M7+ — Optional features (each as its own deploy)

Pick one feature at a time; treat each as a separate milestone with its own acceptance test + deploy verification.

- [x] Markdown rendering (sanitize HTML)
- [x] Slug URLs (`/posts/:slug`)
- [x] Pagination + search
- [ ] Draft/publish workflow
- [ ] Tags/categories
- [ ] Image uploads (S3-compatible) + image embedding

---

## Deployment notes (minimal)

Keep deploy steps repeatable. A good default split is:
- **Web**: Vercel / Netlify / Cloudflare Pages
- **API**: Render / Fly.io / Railway
- **DB**: Managed Postgres (Render/Railway/Supabase/etc.)

For each deploy, document:
- [ ] required env vars
- [ ] migration command and when it runs
- [ ] smoke URLs
