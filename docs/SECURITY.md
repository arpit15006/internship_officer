> **Stale reference (written Jul 2026).** Parts of this file no longer match the code. Read `SYSTEM.md` and `AGENTS.md` at the repo root first; where they disagree, the code wins, then `SYSTEM.md`.

# TEC Cell Portal — Security

Mirrors the Student & Coordinator portal production standards. Most were already
in place (TEC is the mature reference backend); the JWT-secret fallback was
removed this phase for parity.

## Authentication
- Admin-created officer accounts (`users`, role `internship_cell`); passwords
  bcrypt-hashed. **JWT** access (15m) + refresh (7d) in **httpOnly cookies**
  (`icmp_access` / `icmp_refresh`); `/auth/refresh` rotates.
- **Secrets required at startup** — no dev fallback; the server fails fast if
  `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` are missing.
- **Student-facing routes** verify the shared `student_access` cookie with
  `STUDENT_JWT_ACCESS_SECRET` (must equal the Student backend's secret).

## Authorization
- `requireAuth` + `requireRole('internship_cell')` guard every officer route
  (enforced centrally in `routes/index.ts`). Student-facing application/document
  routes use `requireStudent` and are identity-scoped (`app.userId === sub`).

## Rate limiting
- Global limiter on `/api`; login is additionally rate-limited. `trust proxy`
  enabled for correct client IPs.

## Validation
- Backend-authoritative via `middleware/validate.ts` + `@icmp/shared` zod schemas
  on body/query/params. Frontend validation is UX-only.

## Headers
- **Helmet** applied in `app.ts`. Request body capped (1 MB).

## Cookies
- httpOnly, `sameSite: strict`, Secure in production. TEC is **same-origin**
  (Next.js proxies `/api` to the backend), so strict is correct — no cross-site
  cookie relaxation is required.

## Audit logs
- Appended to the shared `auditLogs` collection (`services/auditService.ts`):
  advertisement create/edit/close/archive/delete, interview scheduled/completed,
  application rejected, ready-to-join, offer-letter-sent, report exported,
  auth login/logout, plus the student `APPLICATION_SUBMITTED`/`APPLICATION_WITHDRAWN`.
- Structured logging via Winston (`config/logger.ts`); generic 500s to clients
  (`middleware/errorHandler.ts`) — no stack/DB internals leak.

## Security assumptions
- HTTPS in production (Secure cookies). Same-origin Next.js proxy for the officer
  SPA. Shared JWT secret parity with the Student backend for student routes.

## Known residual risks (accepted / deferred — see MAINTENANCE.md)
1. **Stateless-JWT revocation** — logout clears cookies; tokens valid until
   expiry (bounded by 15m access TTL).
2. **Plaintext cell credentials** — `cells.loginId`/`loginPassword` are stored
   plaintext by the **Admin** portal (out of TEC's scope; flagged in the audit).
3. **Compatibility alias-union read layer** (`utils/compatibility.ts`) performs
   unindexed multi-collection scans — a performance/robustness concern retained
   because it is the active read path; simplification deferred.
