> **Stale reference (written Jul 2026).** Parts of this file no longer match the code. Read `SYSTEM.md` and `AGENTS.md` at the repo root first; where they disagree, the code wins, then `SYSTEM.md`.

# TEC Cell Portal — API Reference

Base: `/api` (Next.js rewrites same-origin to the Express backend on port 4000).
Envelope: `{ success, message?, data?, errors? }`. Auth via httpOnly cookies.
Officer routes require role `internship_cell`; a few student-facing routes accept
the shared `student_access` cookie. Errors: **400/422** validation, **401**
unauthenticated, **403** forbidden, **404** not found, **409** conflict,
**429** rate limited, **500** generic internal.

## Auth (officer)

| Method | Route | Auth | Purpose |
|---|---|---|---|
| POST | `/auth/login` | public (rate-limited) | Officer login |
| POST | `/auth/refresh` | refresh cookie | Rotate tokens |
| GET | `/auth/me` | officer | Current officer |
| POST | `/auth/logout` | officer | Clear session |
| POST | `/auth/change-password` | officer | Change password |

## Advertisements (owned)

| Method | Route | Auth | Purpose |
|---|---|---|---|
| GET | `/advertisements` | officer | List (search / filter / pagination via query) |
| GET | `/advertisements/:id` | officer | One |
| POST | `/advertisements` | officer | Create |
| PATCH | `/advertisements/:id` | officer | Edit |
| POST | `/advertisements/:id/publish` | officer | Draft → Published |
| POST | `/advertisements/:id/close` | officer | → Closed |
| POST | `/advertisements/:id/archive` | officer | → Archived |
| DELETE | `/advertisements/:id` | officer | Soft-delete |

## Applications — recruitment workflow (owned)

| Method | Route | Auth | Purpose |
|---|---|---|---|
| GET | `/applications` | officer | List (status/department/cgpa/date/search + pagination) |
| GET | `/applications/:id` | officer | One (with timeline + training enrichment) |
| POST | `/applications/:id/shortlist` | officer | → Interview Scheduled |
| POST | `/applications/:id/reject` | officer | → Rejected (reason required) |
| POST | `/applications/:id/interview-complete` | officer | → Selected For Training (+ cell assignment) |
| POST | `/applications/:id/ready-to-join` | officer | Training Completed → Ready To Join (+ offer letter) |
| POST | `/applications/bulk-shortlist` | officer | Bulk |
| POST | `/applications/bulk-reject` | officer | Bulk |

**Student-facing (shared student JWT):**

| Method | Route | Auth | Purpose |
|---|---|---|---|
| POST | `/applications` | student | Apply (create) — validation, dup check, audit, notify, Application PDF |
| DELETE | `/applications/:id` | student | Withdraw (only while `Applied`) |
| GET | `/applications/:id/documents/:type` | student | Download `application-pdf` / `offer-letter` / `completion-certificate` |

## Dashboard / Reports / Emails / Notifications

| Method | Route | Auth | Purpose |
|---|---|---|---|
| GET | `/dashboard` | officer | Metrics + charts + queues (all from MongoDB) |
| GET | `/reports/{applications,department,selections,final}` | officer | Report tables |
| GET | `/reports/:type/export?format=` | officer | Excel / CSV / PDF export |
| POST | `/emails/send` | officer | Send templated email |
| GET | `/emails/logs` | officer | Email delivery log |
| GET | `/notifications` | officer | Notifications feed |
| PATCH | `/notifications/read-all` · `/notifications/:id/read` | officer | Mark read |

## Health

| Method | Route | Auth |
|---|---|---|
| GET | `/api/health` | public |

> Legacy/administrative surfaces still present pending the deferred cleanup
> (see MAINTENANCE.md): `/applications/:id/round-complete` (legacy shim),
> resume upload/download routes (business-rule removal, deferred to a build
> environment).
