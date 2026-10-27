> **Stale reference (written Jul 2026).** Parts of this file no longer match the code. Read `SYSTEM.md` and `AGENTS.md` at the repo root first; where they disagree, the code wins, then `SYSTEM.md`.

# TEC Cell Portal — Maintenance Notes

Feature-complete and frozen — bug fixes, dependency updates, and maintenance only.
TEC is the mature reference backend; this phase applied security parity, safe
cleanup, and documentation. The items below are **verified findings deferred to a
build environment** (the repo has no installed `node_modules`, so TypeScript
changes to this large workspace cannot be compiled/verified here — untested
refactors are intentionally not applied).

## Applied this phase
- **JWT secrets now required** (no dev fallback) — `config/env.ts`.
- **Removed** `backend/src/scratch/*` (5 unreferenced debug scripts).
- Full `docs/` set added.

## Deferred cleanup (requires a build + verification pass)
- **Legacy JSON store** — `repositories/json/*`, `repositories/jsonStore.ts`,
  `backend/src/data/*.json`, and `seed.ts` (JSON writer). Dead at runtime
  (`env.db` is a const `'mongo'`) but `seed.ts` still imports the JSON repos, so
  removal requires reworking the seed. `seedMongo.ts` is the real seeder.
- **Resume upload/attendance data** — `middleware/upload.ts`,
  `controllers/resumeController.ts`, resume routes, the `resume` schema/field,
  `FILE_UPLOAD` constant, and attendance fields are business-rule removals per the
  finalized architecture. They touch `@icmp/shared` schemas + the frontend, so
  they need a compile to remove safely. **Note:** the Ready-To-Join gate currently
  reads `attendance` from the training record — reconcile before removing.
- **Legacy round-1 path** — `completeRound1` + `/applications/:id/round-complete`
  + `round_completion` template + `roundCompleteSchema` (self-labeled legacy).
- **Compatibility alias-union** (`utils/compatibility.ts`) — the active but
  unindexed multi-collection read path. Simplify once all portals use canonical
  collection names.
- **Duplicate collection schemas** — `users`/`advertisements`/`applications`/
  `auditLogs`/`emailLogs`/`notifications` are also modeled by the Admin backend;
  consolidating into the shared package is a cross-portal effort.

## Cross-portal invariants (do not break)
- TEC writes only `advertisements` + `applications`; never `trainings`.
- The Coordinator never writes `applications`; TEC projects status from training
  events (read-time enrichment in `applicationRepo`).
- `STUDENT_JWT_ACCESS_SECRET` must equal the Student backend's `JWT_ACCESS_SECRET`;
  `STUDENT_ORIGIN` must include the Student SPA origin (CORS).

## Known limitations
- No automated tests; not build-verified in this repo (run `npm run typecheck` /
  `build` + `npm audit` in CI).
- Dashboard/report reads scan the aggregated collection in-memory
  (`aggregateCollection`) — fine at current scale; add aggregation pipelines +
  indexes for growth.

## Future enhancements (out of scope)
- Explicit change-stream workflow-sync consumer (replacing read-time enrichment),
  aggregation-pipeline dashboards, canonical shared collection models, session
  revocation store.
