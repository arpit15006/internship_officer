# AGENTS.md — Internship Cell portal (`internship_officer`, a.k.a. "TEC")

**Read [`SYSTEM.md`](SYSTEM.md) first.** It describes all four portals, the
shared database, the application lifecycle, deployment and the decision log.
This file adds what is specific to this repo. Where `docs/` or `README.md`
disagree with the code, they are stale: the code wins, then `SYSTEM.md`.

## What this portal owns

* The **recruitment pipeline**: `advertisements` and `applications`, the
  officer actions on them, the offer letter and application PDFs, and the
  Internship Cell inbox emails.
* Users: Internship Cell officers (role `internship_cell`). Production URL:
  `https://cell.internship.paruluniversity.ac.in`.

## Layout and commands

```
shared/    @icmp/shared — Zod schemas, entity types, constants (statuses, templates,
           audit actions). Raw TS consumed via tsconfig paths and Next transpilePackages.
backend/   Express + TS. src/server.ts → app.ts → routes/ → controllers/ → services/ → repositories/mongo/
frontend/  Next.js 16.2.9 (App Router) + React 19, shadcn/base-ui components, React Query
```

```bash
npm ci                                  # at repo root (npm workspaces)
cd backend  && npm run dev              # :4000, tsx watch (run from backend/: .env, storage/, logs/ resolve from cwd)
cd frontend && npm run dev              # :3000, proxies /api → API_ORIGIN (default http://localhost:4000)
cd backend  && npm run build            # tsc && tsc-alias → dist/backend/src/server.js (what PM2 runs)
cd backend  && npm run typecheck
```

## Key files

| Concern | File |
|---|---|
| Env + required vars (`JWT_*`, `STUDENT_JWT_ACCESS_SECRET`) | `backend/src/config/env.ts` |
| Models (mostly **strict**: declare new fields here or they are dropped) | `backend/src/db/models.ts` |
| Legacy alias-collection reads | `backend/src/utils/compatibility.ts` |
| Application state machine | `backend/src/services/applicationService.ts` |
| Student endpoints (apply, withdraw, documents), student JWT | `backend/src/services/studentApplicationService.ts`, `middleware/studentAuth.ts` |
| Training → status projector, Socket.IO events | `backend/src/realtime/changeStream.ts`, `realtime/io.ts` |
| PDFs (application form, offer letter) | `backend/src/services/documentService.ts`, assets in `backend/src/assets/` |
| Email provider and templates | `backend/src/email/provider.ts`, `email/mailer.ts`, `email/templates/registry.ts` |
| Officer-editable mail text (Emails → Templates) | `backend/src/email/templates/editable.ts`, `services/emailTemplateService.ts`, `frontend/src/components/emails/template-editor.tsx` |
| Status mapping | `backend/src/repositories/mongo/mappers.ts` (`STATUS_FROM_SHARED`) |
| Joining dialog (Ready To Join form) | `frontend/src/components/applications/joining-dialog.tsx` |
| Fonts (self-hosted, never Google) | `frontend/src/app/layout.tsx`, `frontend/src/app/fonts/` |

## Gotchas

* **PM2 fork × 1, always.** The change-stream projector sends the
  `training_completed` email; a second instance would send it twice.
* **`recordAudit` throws on an unknown action.** Add new actions to
  `AUDIT_ACTIONS` in `shared/constants.ts` first, or the request 500s after a
  partial write.
* **Offer letter "Department"** = `assignedDepartment`, else the ad's single
  placement department. Never use the student's academic department.
* **The offer letter is regenerated on every download.** Changes to
  `documentService.ts` apply to old applications too.
* **`npm run seed` (`backend/src/seed.ts`) is destructive demo seeding.** Never point
  it at production.
* `frontend/AGENTS.md` (the Next.js 16 rules) applies to all frontend work.
* User-facing copy says **"Internship Cell"**, never "TEC Cell" or "Technical
  Events Cell".
