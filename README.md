# Internship Cell Management Portal (ICMP)

A production-grade, enterprise Internship Cell Portal for an institution's internship
cell officer — security-first, fully auditable, with complete action history, defensive
backend validation, email traceability, role isolation, and a clean path to MongoDB.

Runs on **mock JSON data** now; swapping to **MongoDB** later requires no business-logic
changes (see [Switching to MongoDB](#switching-to-mongodb-later)).

> Single user role: **Internship Cell Officer**. No student / coordinator / admin access.

---

## Tech stack

| Layer | Tech |
|---|---|
| Frontend | Next.js 16 (App Router), React 19, TypeScript, Tailwind v4, shadcn/ui (Base UI), TanStack Query, TanStack Table, React Hook Form, Zod, Recharts, Framer Motion, lucide-react |
| Backend | Node.js, Express, TypeScript, Zod, JWT (HttpOnly cookies), bcrypt, Winston, Nodemailer, Multer, ExcelJS, pdf-lib |
| Shared | `@icmp/shared` — Zod schemas + types + constants (single source of truth) |
| Data (now) | Writable JSON files via a repository pattern |
| Data (later) | MongoDB Atlas + Mongoose (drop-in via the same repository interfaces) |

## Repository layout

```
Internship_Cell_Portal/
├── package.json          # npm workspaces (shared + backend + frontend)
├── shared/               # @icmp/shared — Zod schemas, types, enums (used by BOTH apps)
├── backend/              # Express API (layered: routes → controllers → services → repositories)
└── frontend/             # Next.js 16 App Router UI
```

This is an **npm workspaces** monorepo: a single `npm install` at the root hoists
dependencies and links `@icmp/shared` into both apps.

---

## Quick start

Prerequisites: **Node 20+** (Node 18.18+ minimum for Next 16) and npm 10+.

```bash
# 1. Install everything (hoisted) from the repo root
npm install

# 2. Configure the backend
cd backend
cp .env.example .env        # adjust secrets / seed credentials if desired
cd ..

# 3. Seed the mock database (1 officer, ~100 ads, ~500 applications, 10 depts)
npm run seed

# 4. Start the backend (http://localhost:4000)
npm run dev:backend

# 5. In a second terminal, start the frontend (http://localhost:3000)
npm run dev:frontend
```

Open <http://localhost:3000> and log in:

```
Email:    officer@icmp.local
Password: ChangeMe@123
```

(Both configurable in `backend/.env` via `SEED_OFFICER_EMAIL` / `SEED_OFFICER_PASSWORD`.)

> Re-run `npm run seed` anytime to reset the mock data to a clean, realistic state.

---

## How the frontend talks to the backend

Two supported modes (toggled by `NEXT_PUBLIC_API_BASE_URL` in `frontend/.env.local`):

- **Dev (default): direct CORS** — the frontend calls `http://localhost:4000/api/*`
  directly. `localhost:3000` and `localhost:4000` are the *same site* (port is not part
  of "site"), so `SameSite=Strict` HttpOnly cookies still flow. The backend allows the
  frontend origin with `credentials: true`.
- **Single-origin / production: same-origin proxy** — leave `NEXT_PUBLIC_API_BASE_URL`
  unset and the frontend uses `/api/*`, which `next.config.ts` rewrites to the backend
  (`API_ORIGIN`). Cookies are same-origin.

---

## Security (built in)

- **Auth:** bcrypt (≥12 rounds), JWT access (15 min) + refresh (7 days), HttpOnly +
  `SameSite=Strict` cookies, silent refresh-and-retry on the client.
- **Role isolation:** every non-auth route is guarded by `requireAuth` + `requireRole('internship_cell')`.
- **Rate limiting:** 100 req / 15 min globally; 10 / 15 min on login (brute-force / credential-stuffing defense).
- **Input validation:** shared Zod schemas validate `body`/`query`/`params` on every
  endpoint and **whitelist** fields (unknown keys stripped → Mongo-injection-safe).
- **XSS:** rich-text fields sanitized with DOMPurify before persistence.
- **CSRF:** covered by `SameSite=Strict` + HttpOnly cookies (no separate token flow needed for a single internal role).
- **File uploads:** PDF/DOCX only, 5 MB max, MIME + extension checked, renamed to a UUID, stored outside any served folder, downloaded only through an authenticated route.
- **Error handling:** clients get `{ "success": false, "message": "Something went wrong" }`
  for 500s — no stack traces or DB internals leak. Full errors go to Winston.
- **Audit logs:** append-only, never deleted — ad created/edited/closed/archived/deleted,
  application shortlisted/rejected, round completed, email sent, report exported, login/logout.
- **Email logs:** every send recorded (recipient, template, sender, time, delivery status, preview URL) — never deleted.

---

## Features

- **Dashboard** — metric cards + charts (applications per ad, department distribution, status distribution).
- **Advertisements** — full CRUD, statuses (Draft/Published/Closed/Archived), **soft delete**, **autosave drafts**.
- **Applications** — filter (department, CGPA, status, date range) + search; detail with profile, education, references, resume, **timeline**, **audit history**.
- **Shortlist / Reject / Round 1** — single + bulk actions; **mandatory rejection reason**; **30-second undo** on reject; Round-1 completion dialog (date/time/venue/remarks).
- **Email Center** — 4 templates, **preview before send**, real send via Nodemailer/Ethereal (preview URLs), permanent email logs.
- **Reports** — Applications / Department / Selection / Final; export **Excel / CSV / PDF**.
- **Notifications** — navbar bell + recent-activity feed, auto-generated by key actions.
- **Settings** — profile + change password.
- **UX** — global search (Ctrl/⌘+K), pagination, loading skeletons, empty states, toasts, confirm dialogs, sticky table headers, responsive, WCAG AA (labels, focus rings, keyboard nav).

---

## Switching to MongoDB later

The app accesses data **only** through repository interfaces
(`backend/src/repositories/types.ts`). To go live on Mongo:

1. Add Mongoose models + `MongoXRepository` implementations under `backend/src/repositories/mongo/`.
2. In `backend/src/repositories/index.ts`, return the Mongo implementations when
   `env.db === 'mongo'` (the branch is already stubbed).
3. Set `DB=mongo` and `MONGODB_URI=...` in `backend/.env`.

No controllers, services, schemas, or frontend code change. IDs are treated as opaque
strings throughout, so ObjectIds slot in transparently.

---

## Useful scripts (from repo root)

| Command | What it does |
|---|---|
| `npm install` | Install all workspaces (hoisted) |
| `npm run seed` | Seed/reset the mock database |
| `npm run dev:backend` | Start the Express API (`:4000`) |
| `npm run dev:frontend` | Start the Next.js app (`:3000`) |
| `npm run build:frontend` | Production build of the frontend |

Backend logs are written to `backend/logs/` (`error.log`, `combined.log`, `audit.log`).
