# CampusVault

A full-stack resource vault for students: upload, browse, search, rate, bookmark and download previous-year papers, notes, test papers, assignments, lab files and syllabi, organized by college → branch → semester → subject.

Built with **Next.js 15 (App Router)**, **React 19**, **TypeScript**, **Tailwind CSS**, **Prisma 6** and **PostgreSQL**. Production file storage is Cloudinary; local development can use disk.

---

## 1. What's included

### Student-facing
- Email/password registration, login, logout, email verification and password reset, plus a resend-verification flow and an in-app change-password page that signs out other devices.
- Browse resources with filters for **college, branch, semester, subject, type, year and tag**, full-text search, sorting (recent / popular / top-rated / most-downloaded) and pagination.
- Resource detail page with a PDF/image preview, metadata, description, tags, version history, uploader profile link and related resources.
- `schema.org` `LearningResource` markup and canonical/Twitter metadata on every resource page, so shared links render a proper card in search results and social posts.
- Downloads with a server-side download counter, 5-star ratings, like/upvote, bookmarks, comments and abuse reports.
- Personal dashboard (uploads, downloads, bookmarks, comments, stats), public user profiles and a profile-settings page (name, bio, avatar URL, academic details).
- Upload flow for PDF, DOC, DOCX, PPT, PPTX, PNG and JPG (max 50 MB by default, configurable up to 200 MB) with client and server validation.
- Versioned uploads: publishing a new version of a resource keeps the old file and history.

### Staff/admin
- Role-based access control: `STUDENT`, `MODERATOR`, `ADMIN`.
- Admin panel with three tabs: moderation (including the report queue), user management and taxonomy management. Moderators see only moderation; user and taxonomy management are admin-only.
- Taxonomy CRUD for colleges, branches, **semesters** and subjects.
- Moderation actions: approve, reject, delete resources and resolve or dismiss reports.
- Optional `REQUIRE_UPLOAD_APPROVAL=true` gate so new uploads stay hidden until approved.

### Platform
- httpOnly, `SameSite=Lax`, signed-JWT cookie sessions persisted as DB `Session` rows.
- bcrypt password hashing, signed verification/reset tokens, protected routes via middleware and route-level RBAC checks.
- Zod validation on every API body/query, file extension + MIME + magic-byte checks, filename sanitization, and per-IP/per-user in-memory rate limits.
- Cloudinary **or Supabase Storage** direct signed uploads in production (avoids serverless body-size limits); local disk storage is explicitly refused when `NODE_ENV=production`.
- 2-step Prisma migration history, idempotent demo seed, Vitest unit tests, Playwright smoke tests, CI workflow, Dockerfile, Compose stack and a Vercel deploy script.
- Cross-request taxonomy cache (10 min, tag-invalidated on admin changes) so the catalogue is not re-queried on every page.
- Self-hosted IBM Plex font files: production builds never depend on Google Fonts being reachable.
- Accessibility baseline: skip link, `aria-current` navigation, focus-trapped report dialog, live status messages, reduced-motion support and labelled form errors.

---

## 2. Quick start (local)

### Option A — Docker (easiest)

```bash
cd campusvault
cp .env.example .env          # optional; defaults work for local Compose
docker compose up --build     # Postgres → migrations → app on http://localhost:3000
docker compose --profile seed run --rm seed   # optional demo data (DESTRUCTIVE)
```

### Option B — Local Postgres + pnpm

Prerequisites: Node 20+ (Node 22 recommended), pnpm 10+ (`corepack enable`), PostgreSQL 14+.

```bash
cd campusvault
cp .env.example .env
# edit DATABASE_URL if your Postgres credentials differ

pnpm install --frozen-lockfile
pnpm prisma migrate deploy     # or `pnpm db:migrate` while developing
pnpm db:seed                   # optional demo data; deletes existing rows
pnpm db:seed:taxonomy          # taxonomy + admin only; never deletes rows
pnpm dev                       # http://localhost:3000
```

> `pnpm db:seed` is **destructive**: it deletes existing users, resources and taxonomy before inserting demo data. Never run it against a database you care about. `pnpm db:seed:taxonomy` is the safe alternative - it only creates the academic structure and the admin account.

### Demo accounts (after seeding)

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@campusvault.app` | `Admin@12345` |
| Moderator | `mod@campusvault.app` | `Admin@12345` |
| Student | `aarav.sharma@student.campusvault.app` | `Password@123` |

With no `SMTP_HOST` configured, new accounts are auto-verified in development (and no email is sent), so the whole auth flow works offline. In production, sign-ups are refused until SMTP is configured, so email ownership is always proven.

---

## 3. Environment variables

Copy `.env.example` to `.env` (local) or `.env.deploy` (deploy script). Never commit filled-in secrets.

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `DATABASE_URL` | yes | local Postgres URL | Prisma connection string. Use `?sslmode=require` for Neon or Supabase. |
| `NEXT_PUBLIC_APP_URL` | yes | `http://localhost:3000` | Public base URL used in emailed links. No trailing slash. |
| `SESSION_SECRET` | yes (≥32 chars) | dev placeholder | Signs session JWTs. Generate with `openssl rand -base64 48`. |
| `STORAGE_DRIVER` | yes | `local` | `local` for development only; **`cloudinary` or `supabase` is enforced in production**. |
| `LOCAL_UPLOAD_DIR` | no | `./public/uploads` | Directory for dev uploads (Compose sets `/app/uploads`). |
| `ALLOW_LOCAL_STORAGE_IN_PRODUCTION` | no | `false` | Allow disk storage in production; only for self-hosted deployments with a persistent volume. |
| `CLOUDINARY_CLOUD_NAME` | prod only | — | Cloudinary cloud name. |
| `CLOUDINARY_API_KEY` | prod only | — | Cloudinary API key (used to sign direct uploads). |
| `CLOUDINARY_API_SECRET` | prod only | — | Cloudinary API secret. Keep server-side only. |
| `CLOUDINARY_UPLOAD_FOLDER` | no | `campusvault` | Folder prefix for uploaded assets. |
| `SUPABASE_URL` | supabase storage | — | Project URL, e.g. `https://your-project.supabase.co`. |
| `SUPABASE_SERVICE_ROLE_KEY` | supabase storage | — | Service role key. **Server-side only.** |
| `SUPABASE_STORAGE_BUCKET` | no | `campusvault` | Public bucket that stores the uploads. |
| `SMTP_HOST` | no | empty | When empty, development auto-verifies new accounts; production refuses sign-ups. |
| `SMTP_PORT` | no | `587` | SMTP port. |
| `SMTP_USER` / `SMTP_PASS` | no | empty | SMTP credentials. |
| `SMTP_FROM` | no | `CampusVault <no-reply@campusvault.app>` | From address. |
| `REQUIRE_UPLOAD_APPROVAL` | no | `false` | When `true`, uploads start `PENDING` and need moderator approval. |
| `MAX_UPLOAD_MB` | no | `50` | Client/server upload limit in MB (max 200). |
| `SEED_ADMIN_EMAIL` / `SEED_ADMIN_PASSWORD` | no | demo admin | Credentials promoted to ADMIN by the seed. |
| `VERCEL_TOKEN` / `VERCEL_PROJECT_NAME` | deploy only | — | Used by `deploy.sh`, never by the running app. |

---

## 4. Scripts

| Command | What it does |
| --- | --- |
| `pnpm dev` | Next dev server |
| `pnpm build` | `prisma generate` + production build (standalone output) |
| `pnpm start` | Serve the production build |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm test` | Vitest unit tests |
| `pnpm test:e2e` | Playwright smoke tests (starts dev server on port 3100) |
| `pnpm db:migrate` | Create/apply a development migration |
| `pnpm db:deploy` | Apply committed migrations (production) |
| `pnpm db:seed` | Load demo data (**destructive**) |
| `pnpm db:seed:taxonomy` | Create only semesters, colleges, branches, subjects and the admin account (**never deletes**) |
| `pnpm db:reset` | Reset the local database |
| `pnpm env:check` | Check the environment: database reachable, migrations applied, storage and mail configured (never prints secrets) |

CI (`.github/workflows/ci.yml`) runs migrations, seeding, typecheck, lint, unit tests, a production build and Playwright against a Postgres service. Playwright browsers need `pnpm exec playwright install --with-deps chromium` on a fresh machine.

---

## 5. API overview

| Method & path | Purpose | Access |
| --- | --- | --- |
| `POST /api/auth/register`, `/login`, `/logout`, `/verify-email`, `/resend-verification`, `/forgot-password`, `/reset-password` | Auth flows | public / token |
| `POST /api/auth/change-password` | Change password and revoke other sessions | authenticated |
| `GET /api/taxonomy` | Colleges, semesters, subjects for forms | public |
| `GET /api/resources`, `GET /api/resources/[id]` | Browse and detail | public (approved only) |
| `POST /api/resources`, `PATCH`/`DELETE /api/resources/[id]` | Create / edit / delete | authenticated, owner or staff |
| `POST /api/resources/[id]/download` | Increment counter and get a signed/local file URL (optionally `{ versionId }`) | authenticated |
| `POST /api/resources/[id]/rate`, `/bookmark`, `/like`, `/comments` | Interactions | authenticated |
| `POST /api/reports` | Report a resource | authenticated |
| `PATCH /api/profile` | Update own profile | authenticated |
| `POST /api/upload/sign` | Cloudinary direct-upload signature | authenticated |
| `GET /api/files/[...path]` | Serve local dev uploads with visibility checks and safe headers | approved files public; unpublished files owner/staff only |
| `GET/PATCH /api/admin/users` | User role management | admin |
| `GET/PATCH /api/admin/resources` | Moderation queue | staff/admin |
| `GET/PATCH /api/admin/reports` | Report queue | staff/admin |
| `GET/POST/DELETE /api/admin/taxonomy` | Taxonomy CRUD | staff (read), admin (write) |

---

## 6. Production deployment

> **Honest status:** the application is deploy-ready, but **no live Neon / Supabase / Cloudinary / Vercel account was created or deployed from this environment**. The steps below are the manual actions required with real credentials. `deploy.sh` performs real work (migrations + Vercel env sync + production deploy) once you provide those credentials; it does not sign up for services on your behalf.

### 6.1 Neon (Postgres)

1. Create a Neon project and a database named `campusvault`.
2. Copy the **pooled** connection string from the dashboard. It should look like
   `postgresql://USER:PASSWORD@ep-xxx-pooler.region.aws.neon.tech/campusvault?sslmode=require`.
3. Use it as `DATABASE_URL`. Migrations are applied by `deploy.sh` (or `pnpm db:deploy` manually).

### 6.2 Supabase (Postgres)

1. Create a Supabase project (or use an existing one).
2. Open **Project Settings → Database → Connection string** and copy the connection string for the database you created (or the default `postgres` database). Depending on the project it looks like
   `postgresql://postgres:[PROJECT-PASSWORD]@db.<project-ref>.supabase.co:5432/postgres?sslmode=require`
   or, for the newer projects,
   `postgresql://postgres.<project-ref>:[PROJECT-PASSWORD]@aws-0-<region>.pooler.supabase.com:5432/postgres?sslmode=require`.
3. Use it as `DATABASE_URL`. Migrations are applied by `pnpm db:deploy` (or `./deploy.sh`).
4. Fill the catalogue with the academic structure only — 8 semesters, 3 colleges, 6 branches, 96 subjects and the admin account — using `pnpm db:seed:taxonomy`. This mode never deletes anything, so it is safe on a live database and can be re-run at any time.
5. Run `pnpm env:check`. It confirms the connection string works, the migrations are applied and the storage and mail settings are complete — without printing a single secret.

Supabase is a normal Postgres 15+ instance behind Prisma, so no code changes are required. The connection string must include `sslmode=require`; without it Prisma fails to connect.

**Use the direct connection string (port 5432).** Supabase's transaction pooler (port 6543) does not support prepared statements, so Prisma migrations fail against it. The session pooler on port 5432 works if a direct connection is not available.

### 6.3 Supabase Storage (files)

Supabase can host the uploaded PDFs and notes as well, so one project can hold
both the database and the files.

1. In the Supabase dashboard open **Storage** and create a **public** bucket
   (the default name used here is `campusvault`).
2. Copy the project URL and the **service role** key from
   **Project Settings → API** and set:

   ```bash
   STORAGE_DRIVER="supabase"
   SUPABASE_URL="https://your-project.supabase.co"
   SUPABASE_SERVICE_ROLE_KEY="your-service-role-key"
   SUPABASE_STORAGE_BUCKET="campusvault"
   ```

3. The service role key is server-side only. It is used to sign upload URLs
   and to verify that a file really exists in the bucket before it is attached
   to a resource. Never expose it to the browser.

How it works: the browser asks `/api/upload/sign` for a short-lived signed
upload URL and puts the file straight into the bucket, so the file never
passes through the application server (which would hit the request body limit
on serverless hosts). The app then verifies the object with Supabase and only
attaches it to the resource if it exists and has the expected size.

### 6.4 Cloudinary

1. Create a Cloudinary account; note the cloud name, API key and API secret.
2. Set `STORAGE_DRIVER=cloudinary` plus the three credentials and `CLOUDINARY_UPLOAD_FOLDER`.
3. Uploads go directly from the browser to Cloudinary using a short-lived signature from `/api/upload/sign`; the API secret never reaches the client.

### 6.5 Vercel

**Automated (recommended):** fill `.env.deploy` from `.env.deploy.example`, then:

```bash
set -a && . ./.env.deploy && set +a
chmod +x deploy.sh
./deploy.sh
```

The script checks required variables, runs `pnpm install --frozen-lockfile`, `prisma generate`, `prisma migrate deploy`, links the Vercel project, pushes env vars to the production environment and triggers `vercel --prod`.

**Manual equivalent:**

1. Import the repository into Vercel; framework preset Next.js, build command `pnpm db:deploy && pnpm build` (or let `vercel.json` supply it), install command `pnpm install --frozen-lockfile`.
2. Add **all** runtime variables from §3 in *Project Settings → Environment Variables* for Production.
3. Ensure `STORAGE_DRIVER=cloudinary` and `SESSION_SECRET` is ≥32 random chars.
4. Deploy, then run `pnpm prisma migrate deploy` once if you use a build command without it.
5. Optionally seed demo data locally against the production DB only if you intend to wipe it: `SEED_ON_DEPLOY=true` in `deploy.sh` requires typing `seed` to confirm.

**Post-deploy checklist:** load the site over HTTPS; register and sign in; upload a PDF and confirm it appears in Cloudinary; download it and confirm the counter increments; sign in as the admin and check the moderation queue; configure real SMTP so verification/reset emails are delivered.

### 6.6 Self-hosted / Docker

`Dockerfile` is multi-stage and uses Next.js `output: "standalone"`. `docker-compose.yml` defines Postgres, a one-shot migration service, the app and an optional seed profile:

```bash
docker compose up --build          # http://localhost:3000
docker compose --profile seed run --rm seed
```

For a plain VM: build the image, supply the same env vars, run migrations separately with `pnpm db:deploy`, then start `node server.js` from the standalone output. Mount a persistent volume only if you deliberately use local storage (not supported in production mode).

---

## 7. Security notes and deliberate limitations

- Passwords are bcrypt-hashed; sessions are signed JWTs with DB-backed session rows and `httpOnly` cookies. Logout deletes the session row.
- All API input is validated with Zod; output text is rendered by React (escaped). File names are sanitized and downloads use `X-Content-Type-Options: nosniff` and safe `Content-Disposition` values.
- Upload validation checks extension, declared MIME and magic bytes. This is **not** antivirus scanning; untrusted files should still be served from a separate origin/CDN in a high-risk deployment.
- Avatar URLs must be `https://` and point at a public host: loopback, private, link-local and internal names are rejected so a profile picture cannot be used to probe the network of whoever views it.
- **Rate limiting is in-memory.** It works per process but is not shared across serverless instances. For multi-instance production, replace `src/lib/rate-limit.ts` with Upstash Redis or a similar store.
- Sign-in attempts are limited per client address **and** per account, so a password cannot be guessed by rotating the `X-Forwarded-For` header. The per-account budget is cleared again after a successful sign-in.
- The client address is read from the rightmost entry of `X-Forwarded-For` (the address the closest proxy saw) or from `X-Vercel-Forwarded-For`, so a client cannot escape a limit by sending a made-up header. Run the app behind a proxy that appends or overwrites the header.
- Without SMTP, development auto-verifies new accounts; production refuses sign-ups instead of silently skipping verification. Configure SMTP before exposing the app publicly.
- Email verification and reset links are single-use tokens stored hashed in the DB with short expiry.
- `local` storage writes to disk and is refused when `NODE_ENV=production`; Vercel deployments must use Cloudinary because the filesystem is ephemeral.
- There is no OAuth/SSO, no full-text search engine (Postgres `ILIKE`/filters are used), no anti-virus integration and no email HTML template builder. These are intentional scope choices, not hidden omissions.

---

## 8. Project structure

```
prisma/                  schema, migrations, destructive demo seed
src/app/                 App Router pages and API route handlers
src/components/          UI, forms, admin client, resource cards/actions
src/lib/                 auth/session, validation, storage, Prisma, rate limit, mail
e2e/                     Playwright smoke test
tests/                   Vitest unit tests
Dockerfile               multi-stage standalone production image
docker-compose.yml       db + migrate + app + optional seed
deploy.sh                Neon/Supabase/Cloudinary/Vercel deploy helper
vercel.json              Vercel framework/build/function config
.github/workflows/ci.yml full CI pipeline
.env.example             local env template
.env.deploy.example      deploy env template
```

---

## 9. Verified build output

Checked on 2026-12-16 against a seeded local PostgreSQL 19 instance:

- `pnpm typecheck` — passes.
- `pnpm lint` — passes.
- `pnpm test` — **11 files / 124 tests passed** (utils, validation, rate limits, password hashing, client API helpers, structured data, the upload payload parser and the storage drivers).
- `pnpm build` — succeeds and emits **44 routes**. Rendering is dynamic, so the build needs **no database connection**; this was verified with an unreachable `DATABASE_URL`.
- `pnpm test:e2e` — **6 passed** (home page; browse filters keep an applied subject; missing-record page; mobile menu keyboard behaviour; collapsible filter panel; sign in → upload → download).

A harmless Prisma warning notes that the `package.json#prisma` seed config is deprecated in Prisma 7; the project pins Prisma 6, so it is safe today. CI (`.github/workflows/ci.yml`) repeats typecheck, lint, unit tests, build and Playwright against a disposable Postgres service.
