> **Stale reference (written Jul 2026).** Parts of this file no longer match the code. Read `SYSTEM.md` and `AGENTS.md` at the repo root first; where they disagree, the code wins, then `SYSTEM.md`.

# TEC Cell Portal — Environment Variables

## Backend (`backend/.env`)

| Variable | Purpose | Required | Default | Production recommendation |
|---|---|---|---|---|
| `PORT` | API port | No | `4000` | Set explicitly / behind proxy |
| `NODE_ENV` | Environment | No | `development` | `production` |
| `FRONTEND_ORIGIN` | CORS allowlist (officer Next.js) | No | `http://localhost:3000` | Exact SPA origin |
| `STUDENT_ORIGIN` | Student SPA origins for student-facing routes (CSV) | No | localhost dev | Exact Student SPA origin(s) |
| `MONGODB_URI` | Shared Atlas connection string | **Yes** (to connect) | *(empty)* | Least-privilege user, TLS |
| `MONGODB_DB_NAME` | Database name | No | `parul_internship_system` | Keep shared name |
| `JWT_ACCESS_SECRET` | Officer access token secret | **Yes — won't boot without it** | *(none — no fallback)* | Long random |
| `JWT_REFRESH_SECRET` | Officer refresh token secret | **Yes — won't boot without it** | *(none — no fallback)* | Long random, distinct |
| `STUDENT_JWT_ACCESS_SECRET` | Verifies student tokens on student-facing routes | Yes (for apply/withdraw/docs) | dev default | **Must equal the Student backend's `JWT_ACCESS_SECRET`** |
| `ACCESS_TOKEN_TTL` / `REFRESH_TOKEN_TTL` | Token lifetimes | No | `15m` / `7d` | keep |
| `BCRYPT_ROUNDS` | Hash cost | No | `12` | `12`+ |
| `SMTP_HOST/PORT/USER/PASS`, `EMAIL_FROM` | Email provider | No | Ethereal test inbox | Real SMTP |
| `COORDINATOR_EMAIL` | Address shortlisted apps are forwarded to | No | `coordinator@icmp.local` | Real address |

> As of this phase the officer JWT secrets are **required with no dev fallback**
> (parity with the Student & Coordinator portals) — the server fails fast if
> they are missing.

## Frontend (`frontend/.env`)

Next.js is same-origin (rewrites `/api/*` to the backend), so no cross-origin
API base is needed. Configure the rewrite target/port via Next config/env as
deployed.
