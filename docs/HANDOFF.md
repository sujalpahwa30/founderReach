# FounderReach — Handoff

**Last updated:** 2026-12-07
**Status:** Working local-first build; automated checks and the end-to-end browser workflow pass.

## 1. What This Project Is

FounderReach is a local-first founder-discovery and test-only cold-email studio for Indian AI, SaaS, Developer Tools, and Automation startups. It is a Next.js 15 (App Router) + TypeScript + Tailwind v4 + Prisma/SQLite modular monolith. No paid APIs are required.

## 2. Environment & Safety Defaults

Current local `.env` (safe for a demo):

```dotenv
DATABASE_URL="file:./dev.db"
AI_PROVIDER="template"
TEST_RECIPIENT_EMAIL=""
RESEND_API_KEY=""
```

- `AI_PROVIDER="template"` uses the deterministic, offline template engine.
- `TEST_RECIPIENT_EMAIL=""` means every test send is rejected server-side; there is no live delivery.
- `RESEND_API_KEY=""` keeps delivery in simulated-preview mode even when an allowlist is configured.
- Founder personal emails in the seed database are `null` by design; the app never emails founders.

## 3. Current Database State

Seeded idempotently with `npm run db:seed`:

| Entity | Count |
|---|---|
| Startups | 20 |
| Founders | 43 |
| Founders with email | 0 (intentional) |
| Demo user profiles | 1 |
| Recomputed matches | 43 |
| Email drafts | 1 (DRAFT) |
| Outreach records | 1 (DRAFT) |

The demo profile is the built-in "Aarav Mehta" sample. It can be replaced by uploading a resume or editing the form.

## 4. How to Run

```bash
npm install
npx prisma generate
npx prisma migrate dev
npm run db:seed        # idempotent
npm run dev            # http://localhost:3000
```

If port 3000 is occupied, Next.js automatically selects 3001; use the URL printed in the terminal.

Production:

```bash
npm run build
npm run start
```

## 5. Verification Evidence (2026-12-07)

### Automated checks

| Command | Result |
|---|---|
| `npm run typecheck` | Passed |
| `npm run lint` | Passed — no ESLint warnings or errors |
| `npm test` | Passed — 7 test files, 33 tests |
| `npm run build` | Passed — compiled, type-checked, 14 routes generated |
| `npx prisma validate` | Schema valid |
| `npx prisma migrate status` | Database up to date (1 migration) |

Test files:

- `tests/matching.test.ts` — weighted scoring, determinism, ranking, sparse profiles, zero-skill profiles.
- `tests/email-generation.test.ts` — template grounding, sparse-profile honesty, anti-hallucination validation, Ollama failure fallback, malformed-JSON fallback.
- `tests/email-sender.test.ts` — allowlist behavior, simulated mode, Resend path (mocked), arbitrary-address rejection, missing-allowlist rejection, provider error handling.
- `tests/resume-parser.test.ts` — PDF extraction, structured sections, unsupported types, malformed files, missing fields, Bangalore normalization, size/extension limits.
- `tests/outreach-service.test.ts` — status transitions, notes, follow-up, activity history, missing founder.
- `tests/email-service.test.ts` — draft creation, outreach sync, in-place edits, cross-founder/cross-profile rejection, missing-draft rejection, test-send allowlist block.
- `tests/profile-service.test.ts` — profile save transaction, child-row replacement, deterministic match recomputation, edit-in-place idempotency.

### Browser workflow (real dev server + seeded SQLite)

- Dashboard `/` — live metrics show 20 startups, 43 founders, 43 matches, 1 draft.
- Profile `/profile` — loaded the demo profile; edited **Headline** and **Phone**; saved successfully; `GET /api/profile` returned the updated phone (`+91 90000 12345`) and 10 skills.
- Resume parsing — uploaded a locally generated PDF and DOCX to `POST /api/profile/resume`; both parsed locally, extracted contact details, skills, education/projects, and returned `requiresReview`.
- Discover `/discover` — clicked **Recalculate Scores**; 43 of 43 matches displayed, no console errors.
- Founder detail `/founders/[id]` — rendered background, match score, sub-scores, and outreach links.
- Campaigns `/campaigns` — generated a grounded email, edited the body, clicked **Run Simulated Test Preview**; the current editor content was saved first (verified through `/api/emails/drafts`) and delivery was rejected because `TEST_RECIPIENT_EMAIL` is empty.
- Outreach `/outreach` — changed a status; toast and activity history updated ("Status changed from …").
- Settings `/settings` — provider, masked test recipient, delivery mode, and database counts rendered; API keys never displayed.

## 6. Changes Made in This Pass

- **Draft integrity:** `saveEmailDraftForFounder` now rejects edits from a different profile or a different founder instead of silently re-assigning a draft.
- **Stale-send fix:** test delivery re-saves the current subject/body before sending, so the previewed email matches the editor.
- **Founder switch fix:** changing the selected founder in Campaigns detaches the previous draft so a new draft is created for the new recipient.
- **Outreach error handling:** failed PATCH requests now show a visible error toast instead of failing silently.
- **Discover error handling:** recompute failures now show an inline error instead of being swallowed.
- **Profile phone field:** added a phone input wired to the existing `phone` column.
- **Resume parser cleanup:** removed dead `Bangalore` branch from the skills loop.
- **Test coverage:** added email-service and profile-service integration tests; extended matching and resume-parser edge cases. Vitest now runs files sequentially to protect the single SQLite database.
- **Build hygiene:** pinned `outputFileTracingRoot` to the project directory to avoid a parent lockfile changing Next.js workspace detection.
- **Docs:** updated `README.md`, `AGENTS.md`, `docs/ARCHITECTURE.md`, `docs/METHODOLOGY.md`, and added this handoff.

## 7. Known Limitations

- Single-user workspace; no auth or multi-tenant isolation. The most recently updated `UserProfile` is treated as active.
- Resume parsing is heuristic; multi-column and scanned-image resumes need manual review (the UI enforces this).
- No real founder email discovery/verification pipeline is included; emails are `null` and sending is test-only.
- Local AI is optional; the deterministic template provider is the default and always works offline.
- Integration tests use the real SQLite file and rely on cascade deletes for cleanup.

## 8. Suggested Next Steps

1. Add authentication and explicit per-user profile selection before any multi-user deployment.
2. Add an opt-in email-verification pipeline (MX/SPF/DMARC + SMTP) behind a feature flag, still gated by an explicit send confirmation.
3. Add draft deletion and duplicate-draft management in the Campaigns UI.
4. Replace the heuristic resume parser with a structured parser for complex layouts, keeping local-only processing.
5. Add Playwright end-to-end tests so the browser workflow above is automated in CI.
