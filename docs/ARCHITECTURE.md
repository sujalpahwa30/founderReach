# FounderReach Architecture

## 1. System Overview
FounderReach is structured as a **modular monolith** in Next.js App Router:
- **Presentation Layer (`src/app/**`, `src/components/**`)**: Server Components fetch initial state directly from the service layer (`force-dynamic` so SQLite mutations reflect immediately), while interactive Client Components manage editing, filtering, and API calls.
- **API Transport Layer (`src/app/api/**`)**: Thin route handlers that validate payloads via Zod (`src/lib/validation.ts`), delegate to `src/lib/services/*`, and normalize errors via `handleApiError` (`src/lib/errors.ts`).
- **Domain & Service Layer (`src/lib/**`)**: Pure TypeScript modules for resume parsing, deterministic matching, AI prompt construction/inference, and test-only email delivery, plus Prisma-backed service modules.
- **Persistence Layer (`prisma/schema.prisma`)**: Local SQLite database managed by Prisma migrations.

## 2. Data Flow
1. **Profile & Resume Flow**: User uploads a `.pdf` or `.docx` file to `POST /api/profile/resume` -> `parseResumeFile` validates magic bytes, size (`<= 5 MB`), extracts text locally, and returns structured JSON with `requiresReview: true`. After reviewing/editing in the UI, `PUT /api/profile` saves normalized profile records (`UserProfile`, `Education`, `Experience`, `Project`, `Skill`) inside a Prisma transaction and triggers `recomputeMatchesForProfile`.
2. **Matching Flow**: `calculateFounderMatch` scores every founder deterministically against the saved profile (`35%` skill overlap, `25%` role alignment, `20%` industry/domain alignment, `10%` project/experience relevance, `10%` location preference) and persists `Match` records with sub-scores and human-readable explanations.
3. **Email Generation & Test Send Flow**: `POST /api/emails/generate` passes only sanitized structured facts (never raw resumes or PII) to the configured `EmailAIProvider`. Results are validated against forbidden hallucination patterns and fall back to `DeterministicTemplateProvider` on error/timeout. Saving syncs an `EmailDraft` and `Outreach` record. `POST /api/emails/send-test` checks `TEST_RECIPIENT_EMAIL` before either simulating a preview or calling Resend.

## 3. Database Relationships
- `UserProfile` 1:N `Education`, `Experience`, `Project`, `Skill`, `Match`, `EmailDraft`, `Outreach`
- `Startup` 1:N `Founder`, `Match`, `EmailDraft`, `Outreach`
- `Founder` 1:N `Match` (unique per `[userProfileId, founderId]`), `EmailDraft`, `Outreach` (unique per `[userProfileId, founderId]`)
- `Outreach` 1:N `OutreachActivity` (audit trail of status changes, notes, follow-ups, and test previews/sends)

## 4. AI Provider Architecture
`src/lib/ai/provider.ts` defines a minimal `EmailAIProvider` interface:
1. `DeterministicTemplateProvider` (default): Zero-cost, instantaneous, 100% grounded in verified evidence.
2. `OllamaProvider`: Calls local Ollama `/api/chat` with `format: "json"` and an `AbortController` timeout.
3. `OpenAICompatibleProvider`: Ready for future DeepSeek/GLM/OpenAI-compatible endpoints via env vars (`OPENAI_COMPATIBLE_BASE_URL`, `OPENAI_COMPATIBLE_API_KEY`, `OPENAI_COMPATIBLE_MODEL`).

Any provider failure, timeout, or invalid/ungrounded JSON output automatically falls back to `DeterministicTemplateProvider` with a visible `fallbackReason`.

## 5. Key Design Decisions
- **SQLite + Prisma**: Zero external database setup; single-file local persistence ideal for a reproducible evaluation repository.
- **Strict Test Allowlist**: Moving safety enforcement to `assertAllowedTestRecipient` on the server guarantees UI manipulation cannot trigger emails to real founders.
- **System Fonts Over Build-Time Google Fonts**: Ensures deterministic offline builds (`npm run build`).
- **Pinned Workspace Root**: `next.config.ts` sets `outputFileTracingRoot` to the project directory so an unrelated lockfile in a parent directory cannot change Next.js workspace detection.

## 6. Data Integrity Guards
- **Profile save** runs a Prisma transaction that updates the profile and fully replaces its education, experience, project, and skill rows, then recomputes deterministic matches.
- **Draft save** verifies that an edited draft belongs to the active profile *and* the selected founder before writing. Cross-profile or cross-founder updates are rejected with `ValidationError` instead of silently reassigning data.
- **Outreach updates** log `STATUS_CHANGED`, `NOTE_ADDED`, and `FOLLOW_UP_SCHEDULED` activity rows only when values actually change.
- **Test sends** re-save the current editor content before delivery, so the previewed email always matches what the user sees.

## 7. Verification Strategy
- `npm run typecheck` and `npm run lint` gate type and style correctness.
- `npm test` runs unit tests plus SQLite integration tests. Integration tests create isolated temporary profiles and delete them afterwards; Vitest runs files sequentially to avoid concurrent writes to the single SQLite file.
- `npm run build` verifies the production bundle and that all routes compile without network access.
- Manual browser verification covers the dashboard, profile upload/save, discovery, founder detail, campaigns, outreach, and settings pages.
