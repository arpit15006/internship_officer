# ICMP Backend (Express API)

Layered, Mongo-ready Express API for the Internship Cell Portal.

```
request → route → middleware (helmet, rateLimit, auth, role, validate)
        → controller (HTTP only)
        → service (business rules, audit, notifications, email)
        → repository INTERFACE  ← the Mongo seam
             ├─ json/  (now: writable JSON via a file-locked store)
             └─ mongo/ (later: Mongoose, same interface)
        → Winston (error.log / combined.log / audit.log)
```

## Run

```bash
cp .env.example .env
npm run seed     # from repo root: `npm run seed`
npm run dev      # http://localhost:4000  (from repo root: `npm run dev:backend`)
```

## Key directories

| Path | Purpose |
|---|---|
| `src/config/` | env + Winston loggers |
| `src/repositories/` | repo interfaces (`types.ts`), JSON impls, factory (`index.ts` — the Mongo seam) |
| `src/services/` | business logic (auth, advertisement, application, email, dashboard, report, audit, notification) |
| `src/controllers/` + `src/routes/` | HTTP layer |
| `src/middleware/` | auth, role, validate (Zod whitelist), rate limit, upload, error handler |
| `src/email/` | swappable `EmailProvider` (Nodemailer/Ethereal) + HTML templates |
| `src/data/*.json` | mock collections (created/seeded at runtime) |
| `src/seed.ts` | deterministic seed (1 officer, ~100 ads, ~500 apps, 10 depts) |

## API routes

```
POST   /api/auth/login | /logout | /refresh        GET /api/auth/me   POST /api/auth/change-password
GET    /api/dashboard
GET    /api/advertisements        GET/POST/PATCH/DELETE /api/advertisements/:id
POST   /api/advertisements/:id/close | /archive
GET    /api/applications          GET /api/applications/:id
POST   /api/applications/:id/shortlist | /reject | /round-complete
POST   /api/applications/bulk-shortlist | /bulk-reject
GET/POST /api/applications/:id/resume
POST   /api/emails/send           GET /api/emails/logs
GET    /api/notifications         PATCH /api/notifications/:id/read | /read-all
GET    /api/reports/{applications|department|selections|final}      GET /api/reports/:type/export?format=excel|csv|pdf
```

All routes except `/api/auth/login` and `/api/auth/refresh` require an authenticated
`internship_cell` user. See the root README for security details and the Mongo-swap guide.
