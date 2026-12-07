# AGENTS.md — Contributor & Coding Agent Guide

## Project Architecture
FounderReach is a TypeScript modular monolith built on **Next.js 15 App Router** + **Prisma (SQLite)** + **Tailwind CSS v4**.
Business logic is strictly separated from Next.js Route Handlers (`src/app/api/**`) and UI components (`src/components/**`):

- `prisma/schema.prisma`: Relational SQLite schema (`UserProfile`, `Education`, `Experience`, `Project`, `Skill`, `Startup`, `Founder`, `Match`, `EmailDraft`, `Outreach`, `OutreachActivity`).
- `prisma/seed-data.ts` & `prisma/seed.ts`: Idempotent seed data for 20 real Indian startups and 43 founders.
- `src/lib/db.ts`: Singleton Prisma client.
- `src/lib/env.ts`: Runtime environment loader & sanitized diagnostics (never exposes API keys).
- `src/lib/errors.ts`: `AppError` classes and centralized `handleApiError` response helper.
- `src/lib/validation.ts`: Zod input schemas for profiles, emails, test sending, and outreach.
- `src/lib/resume-parser.ts`: Local PDF (`pdf-parse/lib/pdf-parse.js`) and DOCX (`mammoth`) text extraction + structured heuristic extraction.
- `src/lib/matching.ts`: Deterministic weighted scoring engine (`35%` skills, `25%` role, `20%` domain, `10%` experience/projects, `10%` location).
- `src/lib/ai/prompts.ts` & `src/lib/ai/provider.ts`: Provider-independent AI abstraction (`DeterministicTemplateProvider`, `OllamaProvider`, `OpenAICompatibleProvider`) with timeouts, anti-hallucination validation, and automatic fallback.
- `src/lib/email-sender.ts`: Strict `TEST_RECIPIENT_EMAIL` allowlist enforcement and optional Resend integration.
- `src/lib/services/*`: Server-side orchestration (`profile-service.ts`, `startup-service.ts`, `email-service.ts`, `outreach-service.ts`, `dashboard-service.ts`).

## Important Commands
- `npm run dev` — Start local Next.js dev server.
- `npm run typecheck` — Run `tsc --noEmit`.
- `npm run lint` — Run Next.js ESLint checks.
- `npm test` — Run Vitest unit & integration test suite.
- `npm run build` — Build production bundle.
- `npx prisma migrate dev` — Create/apply SQLite migrations.
- `npm run db:seed` — Idempotently seed startups and founders.

## Non-Negotiable Constraints
1. **No Real Founder Emails Sent**: `assertAllowedTestRecipient` in `src/lib/email-sender.ts` must always block any email address other than `process.env.TEST_RECIPIENT_EMAIL`. Never implement bulk sending.
2. **No Fabricated Data**: Never invent startup metadata, tech stacks, founder names, or email addresses. Unavailable emails must remain `null` (`EmailSourceType.NONE`).
3. **Deterministic Scoring**: Match scores must remain deterministic TypeScript calculations in `src/lib/matching.ts`—do not outsource scoring to an LLM.
4. **Offline-Safe Build**: Do not introduce external build-time font downloads (`next/font/google`) or mandatory cloud API keys.
5. **PDF Parser Import**: Always import `pdf-parse/lib/pdf-parse.js` rather than `pdf-parse` root to avoid its legacy test-fixture side effect.
6. **Draft Integrity**: `saveEmailDraftForFounder` must keep a draft bound to its owning `UserProfile` and target `Founder`. Draft edits from another profile or a different founder are rejected.

## Testing Notes
- Unit tests cover matching, email generation/fallback, sender allowlist, resume parsing, and outreach transitions.
- Integration tests (`tests/email-service.test.ts`, `tests/profile-service.test.ts`, `tests/outreach-service.test.ts`) use the real seeded SQLite database. They create temporary profiles and remove them afterwards, relying on Prisma cascade deletes.
- Vitest is configured with `fileParallelism: false` because SQLite is a single-writer database and tests share one file.
- Run `npm run db:seed` before integration tests if `prisma/dev.db` is missing.

## Documentation Map
- `README.md` — setup, verification, and limitations.
- `docs/ARCHITECTURE.md` — layers and data flow.
- `docs/METHODOLOGY.md` — research and scoring methodology.
- `docs/RESEARCH_SOURCES.md` — provenance for every seeded startup.
- `docs/HANDOFF.md` — present state, verification evidence, and suggested next steps.
