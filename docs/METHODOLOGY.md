# FounderReach Methodology

## 1. Approach
The brief asks for a cold-emailing tool inspired by Mapped's workflow—upload background, find ranked people with clear relevance reasons, inspect profiles, review/edit personalized emails, send a safe test to yourself, and track outreach—tailored to Indian startups.

Rather than building a thin wrapper around a cloud LLM, I designed **FounderReach** as a local-first, modular full-stack product where every step in the funnel is backed by real relational data and deterministic verification:
- A local PDF/DOCX parser extracts structured candidate facts and explicitly forces user review before saving.
- A curated SQLite database of 20 real Indian AI, SaaS, Developer Tools, and Automation startups (43 founders) serves as the discovery pool.
- A deterministic TypeScript scoring engine ranks founders with transparent sub-scores and evidence rather than opaque LLM percentages.
- A provider-independent email studio generates concise, grounded emails and routes test delivery exclusively through a server-side allowlist.

## 2. Data Sourcing
I curated **20 real Indian-founded startups** across AI/ML, Developer Tools, SaaS, and Automation (including Sarvam AI, Composio, Portkey, Simplismart, Appsmith, ToolJet, Hoppscotch, Chatwoot, Plane, Neysa, RagaAI, Soket AI, Smallest.ai, Gnani.ai, Sprinto, Rocketlane, Atomicwork, TrueFoundry, SuperTokens, and Bolna).

Selection criteria:
- Engineering-driven Indian startups (Bengaluru, Mumbai, Chennai, Hyderabad, Kochi) where a founding/full-stack/AI engineer or intern could meaningfully contribute.
- Publicly verifiable leadership, product focus, and technology stacks from official company websites, GitHub repositories, Y Combinator/investor portfolio announcements, and public funding releases—never scraping LinkedIn or private directories.
- Strict separation between confirmed facts and unverified fields: company stages and technologies are only stored when backed by a public source URL and research date (`2026-12-07`).

See [RESEARCH_SOURCES.md](./RESEARCH_SOURCES.md) for the complete startup-by-startup audit table.

**Provenance verification (2026-12-07):** Funding-stage labels were spot-checked against public announcements rather than inferred. For example, Portkey's acquisition by Palo Alto Networks, Simplismart's Series C, and Rocketlane's Series C are all corroborated by official or trade-press releases. Where a public source could not be confirmed, the field was left conservative or empty instead of guessed. Founder personal emails remain `null` throughout the seed data.

## 3. Email-Finding Method
For the assignment database, **no founder emails were guessed or fabricated**; all unavailable personal founder emails are stored as `null` (`emailSource: NONE`, `verificationStatus: UNKNOWN`). Where a public contact address appeared on an official site (e.g., `hello@tooljet.com` on ToolJet's site), it is noted as a general company address rather than attributed as a personal founder inbox.

In a production workflow outside the assignment, the compliant email-finding and verification pipeline would operate in four stages:
1. **Public First-Party Discovery**: Check official team/contact pages, GitHub commit/profile metadata, personal websites, and conference speaker bios (`emailSource: PUBLIC`).
2. **Domain Pattern Inference**: Infer standard formats (`first@domain`, `first.last@domain`) only when domain MX records exist (`emailSource: INFERRED_PATTERN`).
3. **Verification Pipeline**:
   - DNS MX + SPF/DMARC lookup (free, local DNS).
   - SMTP RCPT TO / catch-all detection or verification API to classify `VERIFIED`, `UNVERIFIED`, `CATCH_ALL`, or `INVALID`.
4. **Estimated Cost per 1,000 Founders**:
   - **DIY DNS + cautious SMTP verification**: ~\$0–\$5 per 1,000 checks (compute/IP reputation risk on residential IPs).
   - **Dedicated verification APIs** (e.g., MillionVerifier / ZeroBounce / BounceBan): ~\$2–\$8 per 1,000 verifications; enrichment + verification bundles (e.g., Apollo/Hunter/Prospeo tiers) typically range from **\$15–\$49 per 1,000 verified founder contacts** depending on match rate and volume.

## 4. Matching and Personalisation
Matching is **100% deterministic TypeScript** (`src/lib/matching.ts`), never delegated to an LLM:
- **Skill similarity (35%)**: Direct and normalized overlap between candidate skills/project technologies and documented startup technologies/corpus.
- **Role relevance (25%)**: Alignment between candidate's target roles (e.g., Founding Engineer, Full-Stack Engineer, AI Engineer) and startup domain + founder role (CTO/CEO/Chief Science Officer).
- **Industry / domain interest (20%)**: Overlap between candidate technical interests and startup industry/domain tags.
- **Experience & project relevance (10%)**: Keyword/technology hits between candidate projects/internships and the startup's documented stack.
- **Location preference (10%)**: City-level normalization (`Bangalore` ↔ `Bengaluru`, `Remote`, `India`).

Personalization passes **only** the verified overlap facts (`matchedSkills`, `sharedInterests`, `relevantProjects`) and concise startup metadata to the email generator—never raw resumes or unverified claims. Every generated email displays the exact evidence bullets used and blocks fabricated claims (such as invented job postings or personal meetings).

## 5. Tools and AI Used
- **AI Coding Assistant**: Used Antigravity (Gemini 4 Hydrogen (High)) to accelerate scaffolding, TypeScript refactoring, test generation, and documentation review while manually auditing schema design, seed data, and safety boundaries.
- **Runtime AI Architecture**: Designed to require **zero paid APIs**:
  - Default `DeterministicTemplateProvider` runs offline with zero tokens.
  - Optional `OllamaProvider` supports local open-weight models (e.g., `llama3.1:8b`).
  - Optional `OpenAICompatibleProvider` supports future DeepSeek/GLM endpoints via `.env`.
- **Local Libraries**: `pdf-parse` and `mammoth` handle resume text extraction locally on the server.

## 6. Tech Stack and Architecture
- **Next.js 15 (App Router) + React 19 + TypeScript**: Unified frontend and server-side API monolith with strong type safety.
- **Tailwind CSS v4 + shadcn/ui-style primitives**: Crisp, minimal B2B SaaS layout without heavy runtime dependencies.
- **SQLite + Prisma**: Zero-infrastructure relational database with foreign keys, unique constraints, and reproducible migrations/seeds.
- **Zod + Vitest**: End-to-end schema validation and automated unit/integration test coverage.

## 7. Costs
- **Current Assignment Cost**: **\$0 / month**. Runs entirely locally using SQLite, local PDF/DOCX parsing, and deterministic templates (or free local Ollama). Optional Resend free tier allows up to 3,000 test emails/month (100/day) at \$0.
- **At Scale (1,000 active job seekers / ~50,000 emails/month)**:
  - Managed Postgres + App Hosting (e.g., Supabase/Neon + Fly.io/Vercel): ~\$40–\$100/month.
  - LLM Personalization (open-weight DeepSeek/Llama via low-cost inference API at ~500 tokens/email): ~\$5–\$15 for 50,000 emails.
  - Email Verification & Enrichment (1,000–5,000 new founders/month): ~\$15–\$75/month.
  - Transactional Sending (Resend/Postmark/SES): ~\$5–\$20/month.
  - **Total estimated scale cost**: ~\$65–\$210/month (under \$0.25 per active user/month).

## 8. Limitations and Trade-offs
- **Heuristic Resume Parser**: Local regex/section parsing handles standard single-column PDF/DOCX resumes well, but complex multi-column designs or scanned image PDFs require manual review and editing (which the UI explicitly enforces).
- **Empty Founder Emails by Design**: To strictly uphold the no-fabrication rule without automated scraping, founder personal emails are left empty (`null`) in the seed DB rather than guessed.
- **Single-User Local Workspace**: No multi-tenant auth layer was added because the brief prioritizes a working local product over unnecessary auth/infrastructure; adding multi-user auth later is straightforward via the existing `UserProfile` foreign keys.

## 9. Beyond the Product (Brownie Points)
If evolving FounderReach into a production product:
1. **GitHub & Blog Signal Ingestion**: Pull public GitHub repos, recent releases, and founder engineering blog posts (via official RSS/GitHub APIs) so every email references what a startup shipped this month.
2. **Automated DNS + MX + Catch-All Verifier**: Build a background job queue that checks MX/SPF records and labels domain catch-all behavior before outreach.
3. **Outcome-Aware Ranking Feedback**: Learn which match weights correlate with replies (`REPLIED` / `INTERESTED` in `Outreach`) to calibrate per-user ranking.
4. **Gmail / Outlook OAuth Draft Sync**: Instead of blind automated bulk blasting, push approved drafts directly into the user's own Gmail Drafts folder so they send thoughtfully from their real inbox.
