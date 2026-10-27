> **Stale reference (written Jul 2026).** Parts of this file no longer match the code. Read `SYSTEM.md` and `AGENTS.md` at the repo root first; where they disagree, the code wins, then `SYSTEM.md`.

# TEC Cell Portal — Database

Shared database `parul_internship_system`. Documents keep a string `id`; Mongo
`_id`/`__v` are stripped by `toJSON`/`toObject`. Models in `backend/src/db/models.ts`.

## Collections

| Collection | Access | Owner |
|---|---|---|
| `advertisements` | **read + write** | TEC |
| `applications` | **read + write** | TEC |
| `auditLogs` | append | shared (Admin-governed) |
| `emailLogs` | append | TEC/shared |
| `notifications` | create + read | shared model |
| `students` | read | Student |
| `trainings` | read (status projection) | Coordinator |
| `users` / `cells` | read | Admin |

## `applications` (owned) — key fields

`id`, `applicationId`, `advertisementId`, `studentId`/`userId`/`enrollmentNumber`,
`studentName`, `email`, `phone`, `department`, `cgpa`, `status`, `appliedDate`,
`timeline[]`, `interviewDetails`, `interviewResult`, `rejection`,
`joiningDetails`, `assignedCellId`, `trainingId`, `internship{}` (lifecycle),
`documents{ applicationPdf, offerLetter, completionCertificate }` (references +
metadata only — no binaries), `createdAt`, `updatedAt`.

## Indexes

`advertisements`: `id` (unique), `isDeleted`. `applications`: `id`/`applicationId`/
`advertisementId` indexed. `auditLogs`: `entity`/`entityId`. (Reads that span
joined student/training fields are resolved in-memory over the aggregated
collection — see `repositories/mongo/applicationRepo.ts`.)

## Relationships

- `applications.advertisementId` → `advertisements.id` (N:1).
- `applications.studentId`/`enrollmentNumber` → `students` (read join).
- `applications.assignedCellId` → `cells` (set at interview-complete).
- `applications.trainingId` / `trainings.applicationId` → `trainings` (read join).

## Transactions

Application workflow transitions are single-document updates (atomic). Document
generation writes a reference sub-object; the PDF binary is written to disk.

## Event synchronization

- **Coordinator → TEC:** the Coordinator writes `trainings.status` and emits
  `TRAINING_STARTED`/`TRAINING_COMPLETED`. TEC **projects** `applications.status`
  by reading the `trainings` collection during application reads
  (`applicationRepo.enrich`) and overriding the derived status (`Training In
  Progress` / `Training Completed`). Ready-To-Join is gated on the training
  record (feedback + attendance + recommendation).
- **TEC → Student:** application status + generated document references are read
  by the Student Portal (gateway) and reflected in the student's UI.
- **Realtime:** `realtime/changeStream.ts` broadcasts DB changes over socket.io.

The Coordinator never writes `applications`; TEC never writes `trainings`.
