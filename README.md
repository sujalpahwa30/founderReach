# FounderReach

An AI-assisted platform for discovering relevant founders at Indian startups, generating personalised professional introductions, and tracking outreach activity.

[![Next.js](https://img.shields.io/badge/Next.js-15.5-000000?logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-087EA4?logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4.0-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Prisma](https://img.shields.io/badge/Prisma-6.19-2D3748?logo=prisma&logoColor=white)](https://www.prisma.io/)
[![SQLite](https://img.shields.io/badge/SQLite-local-003B57?logo=sqlite&logoColor=white)](https://www.sqlite.org/)
[![Vitest](https://img.shields.io/badge/Vitest-3.2-6E9F18?logo=vitest&logoColor=white)](https://vitest.dev/)
[![CI](https://github.com/sujalpahwa30/founderReach/actions/workflows/ci.yml/badge.svg)](https://github.com/sujalpahwa30/founderReach/actions/workflows/ci.yml)

## Overview

FounderReach is an independently developed, local-first full-stack project for discovering relevant early-stage Indian startups, understanding why a founder is a good fit, and preparing a grounded introductory email.

The problem it addresses is twofold:

1. Founder research is fragmented across company websites, accelerator profiles, and public announcements.
2. Generic outreach tools produce untrustworthy personalisation because they invent shared context.

FounderReach keeps discovery and scoring deterministic, then uses an optional AI provider only for phrasing. Every match is explainable through weighted sub-scores and evidence, and every email is grounded in saved profile facts, startup metadata, and computed overlap.

FounderReach is an independent project. It is not affiliated with, endorsed by, sponsored by, or owned by any company or startup referenced in its sample dataset.

**Target users:** job seekers, early-career engineers, and anyone researching Indian startups or building reproducible founder-discovery workflows.

## Key features

- **Local resume ingestion** — PDF and DOCX files are parsed on the server with `pdf-parse` and `mammoth`; raw files and extracted text are not sent to external AI services.
- **Editable candidate profile** — identity, summary, skills, education, experience, projects, preferred roles, locations, and achievements.
- **Curated startup database** — 20 Indian AI, SaaS, Developer Tools, and Automation startups with 43 founders, public sources, research dates, and email provenance.
- **Explainable founder matching** — deterministic weighted scoring across skills, role, industry/domain, experience/projects, and location.
- **Founder and startup detail pages** — evidence, match breakdowns, source links, and contact provenance.
- **Personalised email studio** — grounded subject/body generation with four tones, editable drafts, copy, save, and ready-for-review states.
- **Pluggable AI generation** — deterministic template provider by default, optional local Ollama, optional OpenAI-compatible endpoint, and automatic fallback.
- **Test-only email delivery** — a server-side allowlist restricts delivery to a single configured personal address; simulated previews and real Resend tests are tracked as distinct statuses.
- **Outreach tracking** — pipeline statuses, notes, follow-up dates, and an activity history.
- **Light and dark themes** — class-based theme switching with persisted preference, system default on first visit, and no flash of the wrong theme.
- **Runtime diagnostics** — provider, email mode, database counts, and safety posture are visible in Settings without exposing secrets.

## Application workflow

```text
Candidate profile
      ↓
Resume parsing (local, optional)
      ↓
Founder discovery (/discover)
      ↓
Deterministic match scoring + explanations
      ↓
Email generation (/campaigns)
      ↓
Review and edit draft
      ↓
Test-only delivery (allowlisted recipient)
      ↓
Outreach tracking (/outreach)
```

1. Create a profile manually or upload a PDF/DOCX resume and review the extracted fields.
2. Save the profile. The service recomputes match scores for every founder.
3. Browse and filter ranked founders, inspect the score breakdown and evidence.
4. Generate a personalised email for a selected founder.
5. Edit the draft, save it, and mark it ready for review.
6. Record a simulated preview or send a real test email to the configured personal address.
7. Track status, notes, and follow-ups in the outreach tracker.

## Screenshots

No screenshots are included yet. Contributions that add captures of the following screens are welcome:

- Dashboard overview
- Discover results with match evidence
- Email studio and generated draft
- Outreach tracker
- Light and dark theme variants of the same screen

Use real application screenshots rather than mockups or placeholders.

## Technology stack

Versions below reflect the installed lockfile at the time of writing.

| Layer | Technology | Version | Purpose |
|---|---|---:|---|
| Framework | Next.js (App Router) | 15.5.29 | Server Components, routing, route handlers |
| UI runtime | React | 19.3.1 | Server and client rendering |
| Language | TypeScript | 5.9.3 | Strict application typing |
| Styling | Tailwind CSS | 4.0.17 | Utility-first styling and semantic tokens |
| UI primitives | shadcn/ui-style components + `class-variance-authority` | 0.7.1 | Accessible buttons, cards, badges, fields |
| Icons | `lucide-react` | 0.487.0 | Interface and theme icons |
| ORM | Prisma | 6.19.3 | Typed SQLite access and migrations |
| Database | SQLite | Local file | Zero-service local persistence |
| Validation | Zod | 3.25.76 | API and AI-output validation |
| Resume parsing | `pdf-parse` / `mammoth` | 1.1.4 / 1.13.1 | Local PDF and DOCX text extraction |
| AI providers | Template, Ollama, OpenAI-compatible | — | Grounded email phrasing with fallback |
| Email delivery | Resend SDK | 4.8.0 | Optional real test delivery |
| Testing | Vitest + Testing Library | 3.2.7 / 16.3.3 | Unit and service integration tests |

## Architecture

FounderReach is a **modular monolith**. The UI, API transport, domain logic, and persistence live in one deployable Next.js application, separated by clear module boundaries rather than network services.

```mermaid
flowchart TD
  B[Browser] -->|Server Components + client interactions| N[Next.js App Router]
  N -->|Thin route handlers| A["/api/*"]
  A --> Z[Zod validation]
  Z --> S[Service layer]
  S --> DB[(SQLite via Prisma)]
  S --> M[Deterministic matching engine]
  S --> R[Local resume parser]
  S --> AI[AI provider abstraction]
  AI --> T[Template provider]
  AI --> O[Ollama]
  AI --> C[OpenAI-compatible]
  S --> E[Test-only email sender]
  E -->|Allowlist check| X[Simulated preview or Resend test]
```

### Frontend

- `src/app/**` contains App Router pages. Data-heavy pages are Server Components that call the service layer directly.
- `src/components/**` contains shared UI primitives and interactive client components for filtering, editing, generation, and tracking.
- Pages are intentionally `force-dynamic` so SQLite changes are visible immediately in this single-user workspace.
- Theme state is applied by a small blocking script before hydration and toggled by a client component. There is no theme dependency.

### API and service layer

- `src/app/api/**` contains thin route handlers. They validate input, delegate to services, and normalise errors through `handleApiError`.
- `src/lib/services/**` owns profile persistence, match recomputation, startup queries, email drafts, and outreach updates.
- `src/lib/validation.ts` defines Zod schemas shared by API handlers and forms.

### Database access

- `src/lib/db.ts` exposes a singleton Prisma client.
- `prisma/schema.prisma` defines the profile, startup, founder, match, draft, outreach, and activity models.
- Profile saves replace child rows inside a Prisma transaction and then recompute matches.

### Resume processing

- Uploads are validated for extension, MIME type, and a 5 MB size limit.
- `pdf-parse` and `mammoth` extract text locally.
- Heuristic extraction returns structured fields plus warnings; the UI requires review before saving.

### Matching engine

`src/lib/matching.ts` computes a `0–100` score from fixed weights:

| Dimension | Weight |
|---|---:|
| Skills and technology overlap | 35% |
| Role relevance | 25% |
| Industry and domain alignment | 20% |
| Experience and project relevance | 10% |
| Location preference | 10% |

The output includes sub-scores, matched skills, shared interests, relevant projects, and a human-readable explanation. The algorithm is deterministic and has no model dependency.

### AI provider abstraction

`src/lib/ai/provider.ts` defines a minimal `EmailAIProvider` interface with three implementations:

1. `DeterministicTemplateProvider` — default, zero-cost, always available.
2. `OllamaProvider` — local `/api/chat` with JSON formatting and a request timeout.
3. `OpenAICompatibleProvider` — optional endpoint for compatible APIs.

Generated output must pass Zod validation and forbidden-hallucination checks. Any failure, timeout, or invalid response falls back to the deterministic template and surfaces the reason in the UI.

### Outreach management

Draft saves synchronise an `Outreach` record. Status changes, notes, follow-up dates, test previews, and test sends create `OutreachActivity` entries. Simulated previews store `PREVIEW_RECORDED`; real Resend tests store `TEST_SENT`. Test delivery is always separated from manual founder outreach, and only a manual status change can mark a founder as contacted.

### Important engineering decisions

- **Modular monolith over services** — one process, one database, and no operational overhead for a local-first project.
- **Deterministic matching over embeddings** — results are reproducible, inspectable, and require no API key or vector store.
- **Local resume parsing** — keeps sensitive candidate documents on the machine and makes offline builds possible.
- **Template-first AI** — the core workflow remains usable without paid providers; AI is an optional phrasing layer.
- **Server-side email allowlist** — safety cannot be bypassed by changing client-side state.
- **Semantic design tokens** — light and dark themes share one token set instead of duplicated component styles.

## Project structure

```text
FounderReach/
├── .github/workflows/ci.yml      # CI: typecheck, lint, test, build
├── docs/                         # Architecture, methodology, research, handoff notes
├── prisma/
│   ├── migrations/               # SQLite migration history
│   ├── schema.prisma             # Data model
│   ├── seed-data.ts              # Curated startup and founder dataset
│   ├── seed.ts                   # Idempotent seed script
│   └── dev.db                    # Local SQLite database (gitignored)
├── src/
│   ├── app/
│   │   ├── api/                  # Route handlers (profile, matches, emails, outreach, startups)
│   │   ├── campaigns/            # Email studio
│   │   ├── discover/             # Ranked founder discovery
│   │   ├── founders/[id]/        # Founder detail
│   │   ├── outreach/             # Outreach tracker
│   │   ├── profile/              # Resume upload and profile editor
│   │   ├── settings/             # Runtime diagnostics
│   │   ├── startups/             # Directory and startup detail
│   │   ├── globals.css           # Tailwind import, theme tokens, base styles
│   │   ├── layout.tsx            # Root layout and theme bootstrap
│   │   ├── loading.tsx           # Token-based loading skeleton
│   │   ├── error.tsx             # Themed error boundary with retry
│   │   ├── not-found.tsx         # Themed 404 page
│   │   └── page.tsx              # Dashboard
│   ├── components/
│   │   ├── campaigns/            # Email studio client
│   │   ├── discover/             # Discovery filters and match cards
│   │   ├── layout/               # Sidebar, mobile navigation, app shell
│   │   ├── outreach/             # Tracker client
│   │   ├── profile/              # Profile editor
│   │   ├── startups/             # Startup directory client
│   │   ├── theme/                # Sliding theme toggle
│   │   └── ui/                   # Button, card, badge, input primitives
│   ├── lib/
│   │   ├── ai/                   # Prompts and provider implementations
│   │   ├── services/             # Prisma-backed domain services
│   │   ├── db.ts                 # Prisma singleton
│   │   ├── email-sender.ts       # Allowlist and Resend integration
│   │   ├── env.ts                # Runtime configuration and diagnostics
│   │   ├── errors.ts             # API error normalisation
│   │   ├── matching.ts           # Deterministic scoring engine
│   │   ├── resume-parser.ts      # Local PDF/DOCX parsing
│   │   ├── utils.ts              # Shared helpers
│   │   └── validation.ts         # Zod schemas
│   └── types/                    # Local type declarations
├── tests/                        # Vitest unit and integration tests
├── AGENTS.md                     # Contributor and coding-agent constraints
├── next.config.ts                # Next.js configuration
└── package.json                  # Scripts and dependencies
```

## Prerequisites

- **Node.js 20 LTS or newer** (verified with Node 20.11.0)
- **npm 10 or newer** (verified with npm 10.8.2)
- **Git**
- No external database server is required; SQLite is embedded.
- **Optional:** [Ollama](https://ollama.com) for local LLM email phrasing.
- **Optional:** a Resend API key for real test-email delivery.

## Installation and setup

### 1. Clone and install

```bash
git clone <repository-url>
cd FounderReach
npm install
```

PowerShell:

```powershell
git clone <repository-url>
cd FounderReach
npm install
```

### 2. Configure the environment

```bash
cp .env.example .env
```

PowerShell:

```powershell
Copy-Item .env.example .env
```

Edit `.env` and set at minimum `TEST_RECIPIENT_EMAIL` if you want to exercise test delivery. The default `AI_PROVIDER="template"` requires no external service.

### 3. Prepare the database

```bash
npm run db:generate
npm run db:migrate
npm run db:seed
```

If you are syncing an existing schema without creating a migration, `npm run db:push` is available.

### 4. Start the development server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### 5. Production preview

```bash
npm run build
npm run start
```

Next.js development mode compiles routes on first request. For realistic performance measurements and demos, use the production build.

### Windows notes

- Run only one Next.js server at a time. Concurrent servers can corrupt `.next`.
- If the project lives inside a OneDrive-synced folder, OneDrive may lock `.next` during builds. If a build fails unexpectedly, stop the server, delete `.next`, and rebuild.
- Prefer PowerShell commands shown above; the npm scripts are cross-platform.

## Environment variables

`.env.example` is the source of truth. Never commit `.env` or real credentials.

| Variable | Required | Default | Description | Security note |
|---|---|---|---|---|
| `DATABASE_URL` | Yes | `file:./dev.db` | SQLite database path, resolved relative to the Prisma schema. | Local file only; gitignored. |
| `AI_PROVIDER` | No | `template` | `template`, `ollama`, or `openai-compatible`. | Invalid values fall back to `template`. |
| `OLLAMA_BASE_URL` | No | `http://127.0.0.1:11434` | Local Ollama endpoint. | Keep on localhost unless you trust the network. |
| `OLLAMA_MODEL` | No | `llama3.1:8b` | Ollama model name. | Model choice affects latency and output quality. |
| `AI_REQUEST_TIMEOUT_MS` | No | `15000` | Timeout for AI requests. | Prevents hung requests; invalid values fall back to 15000. |
| `OPENAI_COMPATIBLE_BASE_URL` | No | empty | Base URL for an OpenAI-compatible API. | Use HTTPS for remote endpoints. |
| `OPENAI_COMPATIBLE_API_KEY` | No | empty | API key for that endpoint. | Server-only; never expose to the browser. |
| `OPENAI_COMPATIBLE_MODEL` | No | empty | Model identifier. | Must be set with the URL and key to activate. |
| `TEST_RECIPIENT_EMAIL` | For delivery | empty | The only address permitted to receive test emails. | Required for any test delivery; empty rejects every send request. |
| `RESEND_API_KEY` | No | empty | Enables real Resend test delivery. | Server-only secret; empty keeps delivery simulated. |
| `EMAIL_FROM_ADDRESS` | No | `FounderReach Test <onboarding@resend.dev>` | Sender identity for Resend. | Use a verified domain for production sending. |

### Test-email modes

- **Simulated preview:** `TEST_RECIPIENT_EMAIL` is set and `RESEND_API_KEY` is empty. The server stores `PREVIEW_RECORDED` on the draft and outreach record, writes a `SIMULATED_PREVIEW` activity, and transmits nothing.
- **Real test delivery:** both `TEST_RECIPIENT_EMAIL` and `RESEND_API_KEY` are set. Resend sends only to the allowlisted address. On provider acceptance, the server stores `TEST_SENT` and writes a `TEST_EMAIL_SENT` activity.
- **Rejected:** `TEST_RECIPIENT_EMAIL` is empty. No email is sent, no preview is recorded, and draft/outreach statuses are unchanged.
- **Recipient source:** the browser submits only the draft ID. The server reads `TEST_RECIPIENT_EMAIL` from its own environment and re-runs `assertAllowedTestRecipient`; there is no client-supplied recipient.

## Database setup

- **Schema:** `prisma/schema.prisma`
- **Database:** `prisma/dev.db` by default
- **Migrations:** `prisma/migrations/`
- **Seed:** `prisma/seed.ts` using data from `prisma/seed-data.ts`

### Seed data

The seed script performs idempotent upserts by startup slug and founder name. It populates **20 startups** and **43 founders** and does not delete profiles, drafts, outreach records, or matches.

Saving the demo profile generates **43 match rows**, one per founder.

### Commands

```bash
npm run db:generate   # Generate the Prisma client
npm run db:migrate    # Create/apply development migrations
npm run db:push       # Push the schema without a migration
npm run db:seed       # Seed the curated dataset
npm run db:reset      # Destructive reset: drops and recreates the database
```

> **Warning:** `npm run db:reset` deletes all local profiles, matches, drafts, and outreach history. Do not run it on data you want to keep.

## AI provider configuration

### Deterministic template (default)

```env
AI_PROVIDER="template"
```

No network calls, no API key, and no cost. The template uses verified profile facts, startup metadata, matched skills, and projects to compose a grounded email.

### Local Ollama

```env
AI_PROVIDER="ollama"
OLLAMA_BASE_URL="http://127.0.0.1:11434"
OLLAMA_MODEL="llama3.1:8b"
```

Install and start Ollama, then pull the model:

```bash
ollama pull llama3.1:8b
```

The app calls `/api/chat` with JSON formatting and a timeout. Invalid or ungrounded output falls back to the template.

### OpenAI-compatible endpoint

```env
AI_PROVIDER="openai-compatible"
OPENAI_COMPATIBLE_BASE_URL="https://your-endpoint.example/v1"
OPENAI_COMPATIBLE_API_KEY="..."
OPENAI_COMPATIBLE_MODEL="your-model"
```

This is optional. The application does not require any paid AI service to function.

### Fallback behaviour

If the configured provider is unreachable, times out, returns malformed JSON, or fails the grounding checks, FounderReach generates the email with the deterministic template and shows a visible fallback reason. The core workflow never depends on an external model.

## Email safety

FounderReach supports personalised outreach drafting, but its built-in delivery path is intentionally limited to test delivery and is **not** intended to contact founders.

- `assertAllowedTestRecipient` runs on the server before any delivery attempt.
- Only the exact address in `TEST_RECIPIENT_EMAIL` is accepted.
- The browser never supplies or receives the full recipient address. The send-test API accepts only a draft ID, and the server reads the allowlist from its environment.
- Public diagnostics and API responses expose only a masked recipient (for example, `qa*******@example.com`).
- Founder email addresses, even if present in the database, are rejected by the allowlist.
- Test subjects are prefixed with `[TEST PREVIEW for ...]`.
- If `TEST_RECIPIENT_EMAIL` is missing, every delivery request is rejected before any status changes.
- If `RESEND_API_KEY` is missing, the server records a simulated preview and transmits nothing.

### Delivery statuses

| Delivery mode | Draft status | Outreach status | Activity |
|---|---|---|---|
| No delivery attempt | `DRAFT` or `READY_FOR_REVIEW` | `DRAFT` or `READY_FOR_REVIEW` | Draft activity only |
| Simulated preview | `PREVIEW_RECORDED` | `PREVIEW_RECORDED` | `SIMULATED_PREVIEW` |
| Real Resend test | `TEST_SENT` | `TEST_SENT` | `TEST_EMAIL_SENT` |

`TEST_SENT` is written only after Resend accepts the request. Provider acceptance confirms that the request was submitted; it does not prove inbox delivery. A simulated preview never implies that the founder was contacted, and the outreach status remains manual for `CONTACTED_MANUALLY`.

This restriction is enforced in the API layer, not in the UI, so changing client state cannot bypass it.

## Application scripts

| Command | Purpose |
|---|---|
| `npm run dev` | Start the Next.js development server. |
| `npm run build` | Create the production build. |
| `npm run start` | Serve the production build. |
| `npm run lint` | Run Next.js ESLint checks. |
| `npm run typecheck` | Run `tsc --noEmit`. |
| `npm test` | Run the full Vitest suite once. |
| `npm run test:watch` | Run Vitest in watch mode. |
| `npm run db:generate` | Generate the Prisma client. |
| `npm run db:migrate` | Create and apply development migrations. |
| `npm run db:push` | Push the Prisma schema without a migration. |
| `npm run db:seed` | Seed startups and founders. |
| `npm run db:reset` | Reset the database (destructive). |

## Testing

The suite uses Vitest with Testing Library and covers:

- Deterministic match scoring and explanation output (`matching.test.ts`)
- Local resume parsing and validation (`resume-parser.test.ts`)
- AI prompt construction, validation, and fallback (`email-generation.test.ts`)
- Server-side recipient allowlisting and delivery modes (`email-sender.test.ts`)
- Simulated/real delivery status transitions, activity types, and failed-provider safety (`email-service.test.ts`)
- Outreach status, notes, activity history, and recipient masking (`outreach-service.test.ts`)
- Profile persistence and match recomputation (`profile-service.test.ts`)
- Public diagnostics sanitisation, secret non-exposure, and malformed-address masking (`env.test.ts`)
- Delivery panel status text, disabled configuration state, request redaction, and saved-draft badges (`campaigns-client.test.tsx`)

Run all checks:

```bash
npm run typecheck
npm run lint
npm test
npm run build
```

Current verified result: **9 test files, 51 tests passing**. Integration tests create temporary profiles in the local SQLite database and remove them afterwards.

### Continuous integration

`.github/workflows/ci.yml` runs on pushes to `main` and on pull requests. It installs from the lockfile, generates the Prisma client, creates and seeds the SQLite database, then runs typecheck, lint, tests, and the production build.

## Performance and engineering decisions

The following measurements are local observations from a Windows machine with the project inside a OneDrive-synced folder. They are not universal guarantees.

| Path | Before | After |
|---|---:|---:|
| `recomputeMatchesForProfile` (43 founders) | ~414 ms | ~60–66 ms |
| `POST /api/matches` | ~291–355 ms | ~151–177 ms |
| `PUT /api/profile` | ~317–382 ms | ~176–264 ms |
| Founder dropdown query | ~14–20 ms | ~5.6 ms |

Key changes:

- **Batched match writes:** match rows are precomputed, split into updates and creates, and written in one Prisma transaction instead of one `upsert` per founder.
- **Narrow founder query:** campaign and outreach pages use a lightweight option query instead of loading the full discovery dataset.
- **Single-request recompute:** `POST /api/matches` returns fresh matches, removing a follow-up `GET /api/matches`.
- **Production vs development:** production routes were measured at roughly 20–50 ms warm. Development cold compiles were 0.9–7.5 seconds per route. For realistic performance, run the production build and keep the project outside a synced folder when possible.
- **No premature pagination:** the discovery payload is about 320 KB for 43 rows. Pagination should be added when the dataset grows, not at the current scale.
- **Theme without a dependency:** a small client component and a pre-hydration script provide persistence, system default, and flash prevention without adding `next-themes`.

## Security and privacy considerations

- `.env` is gitignored. Only `.env.example` should be committed.
- API keys are never exposed to the browser. Settings and Campaigns show only a masked version of the configured test address; the send-test API accepts only a draft ID and the server reads the allowlist from its environment. The raw recipient is retained only in the database for audit purposes and is masked in outreach API responses.
- Resume files are parsed locally and are not sent to AI providers. Only sanitised structured facts are used for email generation.
- Founder data is limited to public professional information and documented sources. Missing emails are left empty rather than fabricated.
- All API inputs are validated with Zod.
- The test-email allowlist is enforced server-side.
- There is **no authentication, authorisation, or multi-user isolation**. The newest `UserProfile` is treated as active.
- There is **no rate limiting, CSRF token layer, or audit log for API access**. These are required before exposing the app to multiple users or the public internet.
- SQLite is a single-writer database and is suitable for local use, not concurrent multi-user production traffic.

## Current limitations

- Single-user local workspace with no authentication or tenancy.
- Heuristic resume extraction; complex layouts and scanned PDFs may require manual correction.
- Curated sample of 20 startups and 43 founders, not a live data pipeline.
- Direct email delivery to founders is intentionally disabled; only allowlisted test delivery is possible.
- No server-side pagination or full-text search at the database level.
- Limited automated browser testing; most end-to-end flows are verified manually.
- Pages are `force-dynamic`, so there is no route-level caching.
- SQLite and local file storage are not designed for horizontal scaling.

## Roadmap

- Add authentication, user accounts, and per-user data isolation.
- Add server-side pagination, filtering, and search for larger founder datasets.
- Expand the curated dataset through a reviewed ingestion pipeline with provenance checks.
- Add richer matching signals while keeping scores explainable.
- Add end-to-end browser tests for profile, discovery, campaign, and outreach flows.
- Add rate limiting and request auditing for API routes.
- Add optional PostgreSQL support for multi-user deployments.
- Add a production email approval workflow with explicit human confirmation.

## Contributing

1. Fork the repository and create a feature branch.
2. Follow the existing TypeScript, React, Tailwind, and service-layer conventions.
3. Keep changes scoped and preserve the existing visual identity.
4. Add or update tests for behavioural changes.
5. Run `npm run typecheck`, `npm run lint`, `npm test`, and `npm run build`.
6. Open a pull request with a clear summary and verification notes.

Read [AGENTS.md](./AGENTS.md) before making structural changes.

## License

No license file is present in this repository. Reuse, modification, and distribution permissions are not established. Add a license before distributing the project.

## Acknowledgements

- [Next.js](https://nextjs.org/) and [React](https://react.dev/)
- [Tailwind CSS](https://tailwindcss.com/) and [Lucide](https://lucide.dev/)
- [Prisma](https://www.prisma.io/) and [SQLite](https://www.sqlite.org/)
- [Zod](https://zod.dev/)
- [`pdf-parse`](https://www.npmjs.com/package/pdf-parse) and [`mammoth`](https://www.npmjs.com/package/mammoth)
- [Resend](https://resend.com/)
- [Vitest](https://vitest.dev/) and [Testing Library](https://testing-library.com/)
- [Ollama](https://ollama.com/) for optional local model support

## Documentation

- [AGENTS.md](./AGENTS.md) — contributor and coding-agent constraints.
- [docs/ARCHITECTURE.md](./docs/ARCHITECTURE.md) — layers, data flow, and database relationships.
- [docs/METHODOLOGY.md](./docs/METHODOLOGY.md) — research approach, matching weights, costs, and trade-offs.
- [docs/RESEARCH_SOURCES.md](./docs/RESEARCH_SOURCES.md) — startup-by-startup provenance table.
- [docs/HANDOFF.md](./docs/HANDOFF.md) — current state, verification results, and next steps.
