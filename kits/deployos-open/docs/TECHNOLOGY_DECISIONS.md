# DeployOS — Technology Decision Matrix

> Every technology, hosting, architecture, and service provider decision with full pros/cons analysis.
> Last updated: 2026-03-07

---

## Table of Contents

1. [Frontend Framework](#1-frontend-framework)
2. [CSS & UI Component Library](#2-css--ui-component-library)
3. [Backend / API Layer](#3-backend--api-layer)
4. [ORM / Database Client](#4-orm--database-client)
5. [Database Hosting](#5-database-hosting)
6. [Authentication Provider](#6-authentication-provider)
7. [File / Document Storage](#7-file--document-storage)
8. [OCR Provider](#8-ocr-provider)
9. [AI / LLM Provider](#9-ai--llm-provider)
10. [Email Service](#10-email-service)
11. [SMS Service](#11-sms-service)
12. [Payment Provider](#12-payment-provider)
13. [Application Hosting](#13-application-hosting)
14. [Cloud Provider (AWS vs GCP vs Azure)](#14-cloud-provider-aws-vs-gcp-vs-azure)
15. [Error Monitoring](#15-error-monitoring)
16. [Product Analytics](#16-product-analytics)
17. [Architecture: Monorepo vs Polyrepo](#17-architecture-monorepo-vs-polyrepo)
18. [Architecture: Multi-Tenancy Model](#18-architecture-multi-tenancy-model)
19. [Architecture: ID Strategy](#19-architecture-id-strategy)
20. [Architecture: State Management](#20-architecture-state-management)
21. [Architecture: File Upload Pattern](#21-architecture-file-upload-pattern)
22. [Architecture: Background Jobs](#22-architecture-background-jobs)
23. [Decision Summary](#23-decision-summary)

---

## 1. Frontend Framework

### Option A: Next.js 15 (App Router)

| Pros | Cons |
|------|------|
| Full-stack in one framework (API routes, SSR, SSG, RSC) | App Router still has rough edges (caching behavior, RSC mental model) |
| React Server Components reduce client bundle size | Steeper learning curve than Pages Router |
| Largest React ecosystem, most hiring pool | Vercel-centric optimizations (some features work best on Vercel) |
| Built-in image optimization, font loading, metadata API | Middleware is edge-only, limited Node.js API access |
| Excellent TypeScript support | Cold starts on serverless can be 1-3s |
| tRPC, Clerk, Drizzle all have first-class Next.js integrations | Opinionated file-based routing may not suit all patterns |
| Incremental Static Regeneration for marketing pages | Bundle size grows with feature count if not careful |

### Option B: Remix / React Router 7

| Pros | Cons |
|------|------|
| Excellent data loading patterns (loaders/actions) | Smaller ecosystem than Next.js |
| Progressive enhancement / works without JavaScript | Fewer third-party integrations (Clerk, tRPC less mature) |
| No client-side state management needed for most cases | Less community content, fewer tutorials |
| Deploy anywhere (not tied to one platform) | No RSC support yet |
| Nested routing with error boundaries built-in | Smaller team, acquired by Shopify |

### Option C: SvelteKit

| Pros | Cons |
|------|------|
| Smallest bundle size, fastest runtime performance | Much smaller ecosystem than React |
| Simpler mental model (no virtual DOM, reactive by default) | Harder to hire developers who know Svelte |
| Built-in form actions, progressive enhancement | Fewer UI component libraries (no shadcn equivalent at same maturity) |
| Excellent DX, less boilerplate | tRPC integration is community-maintained, not first-class |
| Compiles away the framework | Clerk has no official Svelte SDK |

### Option D: Nuxt 3 (Vue)

| Pros | Cons |
|------|------|
| Vue is popular in Asian markets (good for PH target market) | Smaller Western ecosystem than React |
| Auto-imports, less boilerplate | TypeScript support improving but not as mature as Next.js |
| Nitro server engine is very fast | tRPC integration is community-built |
| Good SSR/SSG support | Clerk has no official Vue SDK |
| Pinia state management is simpler than Redux | Fewer enterprise case studies |

### **Decision: Next.js 15 (App Router)**

**Rationale:** The ecosystem advantage is decisive. Clerk, tRPC, Drizzle, shadcn/ui, Vercel — all have first-class Next.js support. For a solo/small team, minimizing integration friction matters more than theoretical performance gains. The target users (PH agency staff) will access via browser on tablets/desktops, so SSR performance is more important than minimal bundle size.

---

## 2. CSS & UI Component Library

### Option A: shadcn/ui + Tailwind CSS

| Pros | Cons |
|------|------|
| You own the code (copy-paste, not npm dependency) | Must manually update components when shadcn releases fixes |
| Built on Radix UI primitives (accessible, unstyled) | Initial setup takes more time than installing a library |
| Tailwind CSS for utility-first styling | Tailwind class strings can get long and hard to read |
| Growing ecosystem (charts, tables, forms) | Not a "drop-in" design system — requires design decisions |
| No version lock-in — customize freely | Less polished out-of-box compared to Ant Design / MUI |
| Tree-shakeable — only include what you use | Need to build some domain-specific components from scratch |

### Option B: Material UI (MUI)

| Pros | Cons |
|------|------|
| Most mature React component library | Heavy bundle size (~300KB+ gzipped for full library) |
| Comprehensive component set (data grid, date pickers, etc.) | Opinionated design — hard to make it not look like "Material" |
| Strong TypeScript support | Styling system (Emotion/styled-components) conflicts with Tailwind |
| Enterprise-grade data grid component | License cost for advanced DataGrid ($15-50/dev/month) |
| Well-documented, huge community | Slower to adopt new React patterns (RSC, Server Actions) |

### Option C: Ant Design

| Pros | Cons |
|------|------|
| Extremely comprehensive enterprise component set | Very opinionated Chinese design language |
| Excellent table, form, and admin components | Large bundle size |
| Good TypeScript support | Hard to customize appearance significantly |
| Popular in Asian markets | Uses CSS-in-JS (less compatible with Tailwind) |
| Built-in internationalization | React 19 / RSC support lagging |

### Option D: Mantine

| Pros | Cons |
|------|------|
| Modern, well-designed components | Smaller community than MUI or Ant Design |
| Hooks library included | Uses CSS modules (different paradigm from Tailwind) |
| Good form handling built-in | Less enterprise adoption |
| Excellent documentation | Doesn't own the code like shadcn (npm dependency) |

### **Decision: shadcn/ui + Tailwind CSS**

**Rationale:** For a SaaS product, owning the component code is critical — we'll need heavy customization for domain-specific UI (document checklists, pipeline boards, compliance dashboards). Tailwind's utility-first approach works well with the tRPC + RSC data flow. No vendor lock-in. The data-table component from shadcn (built on TanStack Table) covers our most complex UI need.

---

## 3. Backend / API Layer

### Option A: tRPC v11

| Pros | Cons |
|------|------|
| End-to-end type safety (no codegen, no runtime overhead) | Only works with TypeScript clients (no mobile app support without adapter) |
| Zod validation shared between client and server | Not a REST API — harder for third-party integrations |
| React Query integration (caching, optimistic updates) | Learning curve for teams unfamiliar with tRPC |
| Server-side prefetching with RSC (v11) | Not suitable if you need a public API |
| Middleware system for auth, tenancy, logging | Smaller community than REST/GraphQL |
| No API schema to maintain separately | If you ever need a mobile app, you'll need a REST/GraphQL layer too |

### Option B: Next.js API Routes (REST)

| Pros | Cons |
|------|------|
| Universally understood, any client can consume | No automatic type safety (must manually sync types) |
| Easy to add mobile clients later | Verbose — each endpoint is a separate file |
| Simple mental model | No built-in validation (must add Zod manually per route) |
| Works with any API documentation tool (Swagger/OpenAPI) | No built-in caching/query invalidation (must wire up React Query manually) |
| No additional dependencies | More boilerplate for CRUD operations |

### Option C: GraphQL (Apollo / Yoga)

| Pros | Cons |
|------|------|
| Flexible queries — client requests exactly what it needs | Complexity overhead for a small team (schema, resolvers, types) |
| Strong typing via SDL | N+1 query problem requires DataLoader |
| Excellent for complex relational data | Caching is harder than REST |
| Subscriptions for real-time features | Codegen step required for TypeScript types |
| Good tooling (Apollo DevTools, GraphQL Playground) | Over-engineering for an MVP with one client (web) |

### **Decision: tRPC v11**

**Rationale:** With a single web client (no mobile app in Phase 1), tRPC's end-to-end type safety is a massive productivity win. Shared Zod schemas between client forms and server validation eliminate an entire class of bugs. The React Query integration gives us caching, optimistic updates, and query invalidation for free. If we need a REST API later (mobile app, public API), we can add a thin REST layer that calls the same service functions.

---

## 4. ORM / Database Client

### Option A: Drizzle ORM

| Pros | Cons |
|------|------|
| SQL-like API — you think in SQL, not abstractions | Younger project (v0.x, less battle-tested in production) |
| No code generation step (unlike Prisma) | Fewer learning resources and tutorials |
| Lightweight — no engine binary, fast serverless cold starts | Migration tooling less mature than Prisma Migrate |
| Excellent TypeScript inference | Relational query API is less intuitive than Prisma's |
| Works natively with Neon's serverless driver | Smaller community for troubleshooting |
| Schema defined in TypeScript (single source of truth) | Some advanced PostgreSQL features need raw SQL |
| Drizzle Kit for migrations (push and generate) | Documentation can be sparse for edge cases |

### Option B: Prisma

| Pros | Cons |
|------|------|
| Most popular Node.js ORM, largest community | Prisma Client engine binary (~15MB) — slow cold starts on serverless |
| Prisma Studio for visual database browsing | Prisma Schema Language is a separate DSL to learn |
| Prisma Migrate is mature and reliable | Code generation step required after schema changes |
| Excellent documentation and tutorials | Cannot write raw SQL easily (escape hatch exists but awkward) |
| Intuitive relation queries | More opinionated — fights you on some PostgreSQL patterns |
| Strong TypeScript support | Memory-heavy in serverless environments |

### Option C: Kysely

| Pros | Cons |
|------|------|
| Type-safe SQL query builder (thinnest abstraction) | No ORM features (relations, eager loading) — just a query builder |
| Zero overhead, closest to raw SQL | More verbose for simple CRUD |
| Works with any SQL database | Fewer ecosystem integrations |
| Excellent for complex queries | Must manage migrations separately |
| No code generation | Steeper learning curve for non-SQL developers |

### Option D: Raw SQL (pg / postgres.js)

| Pros | Cons |
|------|------|
| Maximum control, zero abstraction | No type safety without manual effort |
| Best performance — no ORM overhead | Tedious for CRUD operations |
| Full PostgreSQL feature access | SQL injection risk if not careful |
| No dependency to maintain | No migration tooling |

### **Decision: Drizzle ORM**

**Rationale:** Drizzle's SQL-like API means we're writing PostgreSQL, not learning a DSL. No engine binary = fast serverless cold starts on Vercel. Native Neon serverless driver support. Schema-in-TypeScript means one source of truth. The migration tooling (Drizzle Kit) is sufficient for MVP. If we hit edge cases, we can drop to raw SQL easily.

---

## 5. Database Hosting

### Option A: Neon

| Pros | Cons |
|------|------|
| Serverless PostgreSQL — scales to zero, auto-scales up | Relatively new (founded 2021) — less production track record |
| Database branching (create branch per PR for preview) | Cold start latency on scale-to-zero (300-500ms first query) |
| Built-in connection pooling (no PgBouncer needed) | Free tier limited to 0.5GB storage, 1 project |
| Neon serverless driver works in edge/serverless runtimes | Limited to PostgreSQL (no managed Redis, etc.) |
| Generous free tier for development | No built-in auth, storage, or edge functions (unlike Supabase) |
| Point-in-time recovery | Fewer regions than AWS RDS |
| Read replicas included | |

### Option B: Supabase

| Pros | Cons |
|------|------|
| Full platform: PostgreSQL + Auth + Storage + Realtime + Edge Functions | Opinionated — Row Level Security (RLS) is encouraged/expected |
| Built-in auth (could replace Clerk) | RLS policies add complexity, especially with Drizzle |
| Built-in file storage (could replace R2) | Database is always-on (not serverless — $25/mo minimum for production) |
| Real-time subscriptions via PostgreSQL | Vendor lock-in to Supabase's abstractions |
| Dashboard with SQL editor | If you don't use Auth/Storage/Realtime, you're paying for unused features |
| Large community, good documentation | Connection pooling requires PgBouncer setup on some plans |
| Self-hostable | |

### Option C: AWS RDS PostgreSQL

| Pros | Cons |
|------|------|
| Most battle-tested managed PostgreSQL | Not serverless (always-on, pay even when idle) |
| Full PostgreSQL feature set | Requires VPC, security groups, IAM — complex setup |
| Multi-AZ for high availability | Minimum ~$15-30/mo for smallest production instance |
| Automated backups, point-in-time recovery | No database branching |
| Global availability | Connection pooling requires separate PgBouncer/RDS Proxy |
| Compliance certifications (SOC2, HIPAA, etc.) | Overkill for MVP |

### Option D: PlanetScale (MySQL)

| Pros | Cons |
|------|------|
| Excellent branching and schema change workflow | **MySQL, not PostgreSQL** — limits ORM/tooling choices |
| Serverless, scales to zero | No foreign key constraints by default |
| Vitess-backed (battle-tested at YouTube scale) | Recently removed free tier |
| Non-blocking schema changes | MySQL has fewer advanced features than PostgreSQL |

### Option E: CockroachDB Serverless

| Pros | Cons |
|------|------|
| Distributed SQL, global by default | PostgreSQL-compatible but not identical (some features missing) |
| Serverless with scale-to-zero | Higher latency for single-region use cases |
| Strong consistency guarantees | Overkill for an MVP that starts in one region |
| Free tier: 10GB storage, 50M request units | Drizzle support is community-maintained |

### **Decision: Neon**

**Rationale:** Serverless scale-to-zero means we pay nothing during development and minimal costs with early customers. Database branching per PR is invaluable for preview deployments. The Neon serverless driver works natively in Vercel's edge/serverless functions. We don't need Supabase's auth/storage (using Clerk + R2), so we'd be paying for unused features. AWS RDS is overkill and operationally heavy for an MVP.

---

## 6. Authentication Provider

### Option A: Clerk

| Pros | Cons |
|------|------|
| Built-in Organizations feature = multi-tenancy out of the box | Pricing: Free for 10K MAU, then $0.02/MAU ($25/mo Pro plan) |
| Pre-built UI components (sign-in, sign-up, user profile) | Vendor lock-in — hard to migrate away from |
| RBAC built into Organizations | Some UI customization limitations |
| First-class Next.js App Router integration | Philippines users may see latency to US-based Clerk servers |
| Webhooks for syncing user/org events to our database | Less control over auth flow compared to self-hosted |
| Social login, MFA, magic links all built in | Another external dependency |
| Handles session management, JWT, security updates | |

### Option B: NextAuth.js (Auth.js) v5

| Pros | Cons |
|------|------|
| Free, open source, self-hosted | No built-in Organizations/multi-tenancy (must build ourselves) |
| Full control over auth flow and UI | Must build sign-in/sign-up UI from scratch |
| Works with any database (via adapters) | RBAC must be built from scratch |
| No vendor lock-in | Session management complexity |
| Large community | Social provider setup is manual per provider |
| Edge-compatible in v5 | Must handle security updates ourselves |

### Option C: Supabase Auth

| Pros | Cons |
|------|------|
| Free with Supabase plan | Tied to Supabase ecosystem |
| Built-in user management UI | No Organizations feature (must build multi-tenancy) |
| Social login, magic links, MFA | Row Level Security (RLS) encouraged but adds complexity |
| PostgreSQL-native (auth.users table) | Less flexible than Clerk for B2B SaaS patterns |
| Self-hostable | Not designed for multi-tenant B2B applications |

### Option D: Kinde

| Pros | Cons |
|------|------|
| B2B-focused (organizations, RBAC built-in) | Smaller community than Clerk |
| Free for 10.5K MAU | Less mature, fewer integrations |
| Good Next.js integration | Less documentation and tutorials |
| Feature flags built-in | Newer company, less proven |
| Generous free tier | |

### Option E: WorkOS + AuthKit

| Pros | Cons |
|------|------|
| Enterprise-grade (SSO, SCIM, Directory Sync) | Over-engineered for SMB recruitment agencies |
| Free up to 1M MAU | UI is basic, requires more customization |
| Organizations built-in | Less community content than Clerk |
| Good for B2B SaaS | SSO/SCIM features irrelevant for target market |

### **Decision: Clerk**

**Rationale:** The Organizations feature maps 1:1 to our multi-tenant agency model. Pre-built UI saves 1-2 weeks of auth UI development. RBAC (owner/manager/staff roles) is built-in. The cost ($0.02/MAU after 10K) is negligible relative to our subscription pricing ($45-270/mo). The risk of vendor lock-in is acceptable for MVP — if we outgrow Clerk, we'll have revenue to fund a migration.

---

## 7. File / Document Storage

### Option A: Cloudflare R2

| Pros | Cons |
|------|------|
| **Zero egress fees** — critical for document-heavy app | Smaller ecosystem than S3 |
| S3-compatible API (easy to switch from/to S3) | No built-in CDN for public files (need Cloudflare CDN separately) |
| 10GB free storage + 10M free requests/mo | No built-in image transformation (unlike Cloudflare Images) |
| Automatic geographic distribution | Less mature than S3 (fewer features like lifecycle rules) |
| Presigned URLs supported | Console/dashboard less polished than AWS |
| Workers integration for server-side processing | No server-side encryption at rest by default (added 2024) |

### Option B: AWS S3

| Pros | Cons |
|------|------|
| Most mature object storage, battle-tested at scale | **Egress fees**: $0.09/GB — adds up with document downloads |
| Comprehensive feature set (lifecycle, replication, versioning) | Complex IAM policies |
| Global availability (every AWS region) | More expensive overall for document-heavy apps |
| Best ecosystem integration (Lambda, CloudFront, etc.) | Overkill for MVP |
| Server-side encryption, compliance certifications | Pricing is complex and hard to predict |

### Option C: Google Cloud Storage

| Pros | Cons |
|------|------|
| Tight integration with Google Cloud Vision (OCR) | Egress fees similar to S3 |
| Good performance, global availability | Less S3-compatible (different API) |
| Uniform bucket-level access (simpler than S3 policies) | Less ecosystem than S3 |
| Nearline/Coldline for archival | GCP console is less intuitive |

### Option D: Supabase Storage

| Pros | Cons |
|------|------|
| Built into Supabase platform | Tied to Supabase ecosystem |
| PostgreSQL RLS for access control | Not S3-compatible API |
| Image transformation built-in | Less control than dedicated storage |
| Simple API | Migration to another provider requires rewriting upload logic |

### Option E: Uploadthing

| Pros | Cons |
|------|------|
| Simplest developer experience for Next.js | Abstracts away too much control |
| Built-in file validation, type checking | Pricing based on storage ($10/2GB, $30/20GB) — expensive at scale |
| No presigned URL boilerplate | Vendor lock-in |
| React components included | Not suitable for large-scale document storage |

### **Decision: Cloudflare R2**

**Rationale:** Zero egress fees is the deciding factor. Recruitment agencies will upload and download thousands of documents (passports, contracts, medical certificates). With S3, egress fees alone could reach $50-100/month per active agency. R2's S3-compatible API means we can switch to S3 later if needed. The 10GB/10M request free tier covers early development.

---

## 8. OCR Provider

### Option A: Google Cloud Vision API

| Pros | Cons |
|------|------|
| Best accuracy on multi-language documents (Filipino, Arabic, English) | Cost: $1.50/1,000 pages (first 1K free/month) |
| Handles poor scan quality well | Requires GCP account and API key management |
| Fast: 1-3 seconds per page | Data sent to Google's servers (privacy consideration) |
| Document AI for structured extraction (passports, IDs) | Document AI is separate, more expensive product |
| JSON response with bounding boxes and confidence scores | No on-premise option |
| 1,000 free units/month | |

### Option B: AWS Textract

| Pros | Cons |
|------|------|
| Excellent form and table extraction | Cost: $1.50/1,000 pages (standard), $15/1,000 (forms/tables) |
| AnalyzeID specifically for identity documents | Requires AWS account |
| Async processing for large documents | Slightly slower than GCV for single pages |
| Queries feature (ask questions about a document) | Less accurate on non-English documents |
| HIPAA eligible | |

### Option C: Azure AI Document Intelligence (formerly Form Recognizer)

| Pros | Cons |
|------|------|
| Pre-built models for IDs, invoices, receipts | Cost: $1.50/1,000 pages (read), $10/1,000 (prebuilt models) |
| Custom model training | Requires Azure account |
| Good accuracy on structured documents | Slower API response times |
| Read API is competitive with GCV | Less accurate on handwritten text |

### Option D: Tesseract (self-hosted)

| Pros | Cons |
|------|------|
| Free, open source | **Poor accuracy on scanned Filipino/Arabic documents** |
| No data leaves your servers | Requires server binary installation (complicates serverless) |
| No API cost | Slow processing (5-15 seconds per page) |
| Full control | No confidence scores or bounding boxes |
| | Requires manual pre-processing (deskew, threshold, etc.) |
| | Maintenance burden |

### Option E: EasyOCR (Python, self-hosted)

| Pros | Cons |
|------|------|
| Free, open source, 80+ languages | Requires Python runtime (can't run in Node.js serverless) |
| Better accuracy than Tesseract | Requires GPU for reasonable speed |
| Good on varied font styles | Must self-host (Docker container or dedicated server) |
| | Not suitable for serverless architecture |

### **Decision: Google Cloud Vision API**

**Rationale:** Best accuracy on the document types we'll encounter (Filipino government IDs, Arabic work permits, English contracts). 1-3 second response time is acceptable for synchronous processing on upload. $1.50/1,000 pages is negligible cost. The free 1,000 units/month covers development. If we need structured extraction (passport field parsing), we can upgrade to Document AI later. Tesseract/EasyOCR's accuracy is unacceptable for documents that gate worker deployments.

---

## 9. AI / LLM Provider

### Option A: Claude (Anthropic) — Sonnet for speed, Opus for reasoning

| Pros | Cons |
|------|------|
| Excellent structured output (JSON mode, tool use) | No fine-tuning support |
| Strong reasoning for compliance rule evaluation | Smaller model ecosystem than OpenAI |
| Large context window (200K tokens) — can process many workers at once | API can have availability issues during peak times |
| Predictable pricing ($3/$15 per 1M tokens for Sonnet) | No image generation (need separate service if needed) |
| Good at following complex instructions | Less brand recognition in enterprise sales |
| Tool use / function calling for guaranteed output format | |
| Extended thinking for complex compliance decisions | |

### Option B: OpenAI GPT-4o / GPT-4o-mini

| Pros | Cons |
|------|------|
| Largest ecosystem, most integrations | Higher cost for comparable quality ($2.50/$10 for GPT-4o) |
| Fine-tuning available | Structured output less reliable than Claude's tool_use |
| Best brand recognition ("we use OpenAI" impresses clients) | 128K context window (smaller than Claude's 200K) |
| Function calling support | Rate limits can be restrictive on lower tiers |
| Faster inference on GPT-4o-mini | Less strong at following nuanced instructions |
| Vision built-in | |

### Option C: Google Gemini 2.0

| Pros | Cons |
|------|------|
| Competitive pricing ($1.25/$5 per 1M tokens for Flash) | API stability has been inconsistent |
| 1M+ token context window | Structured output less reliable |
| Tight GCP integration (with Cloud Vision) | Smaller developer ecosystem |
| Multimodal (text, image, audio, video) | Less predictable response quality |
| Generous free tier | |

### Option D: Open source (Llama 3, Mixtral) via Groq or Together AI

| Pros | Cons |
|------|------|
| Lowest cost ($0.05-0.50 per 1M tokens) | Lower quality for complex reasoning tasks |
| No vendor lock-in | Less reliable structured output |
| Fastest inference via Groq | Smaller context windows |
| Can self-host for data privacy | Compliance reasoning quality insufficient |
| | Must manage model versioning |

### **Decision: Claude (Anthropic) — Sonnet 4.6 primary, Opus 4.6 for complex reasoning**

**Rationale:** Claude's structured output via tool_use is the most reliable for our job matching system (must return valid JSON with scores). The 200K context window lets us process 50+ worker profiles in a single API call. Sonnet 4.6 ($3/1M input, $15/1M output) offers the best quality-to-cost ratio for interactive matching. Opus reserved for complex compliance reasoning (e.g., evaluating edge cases in country-specific rules). The compliance domain requires strong instruction-following — Claude excels here.

---

## 10. Email Service

### Option A: Resend

| Pros | Cons |
|------|------|
| Modern API, excellent DX | Newer company (founded 2023) — less track record |
| React Email for component-based templates | Free tier: 100 emails/day (3,000/month) |
| Simple pricing: $20/mo for 50K emails | No marketing email features (no campaigns, lists) |
| Fast delivery, good deliverability | Fewer analytics than SendGrid |
| First-class Next.js/TypeScript support | No dedicated IP on lower plans |
| Clean documentation | |

### Option B: SendGrid (Twilio)

| Pros | Cons |
|------|------|
| Most battle-tested email API | More complex API, heavier SDK |
| Free tier: 100 emails/day | UI and documentation feel dated |
| Marketing + transactional in one platform | Pricing gets expensive at scale |
| Dedicated IPs available | Deliverability has declined (shared IP reputation issues) |
| Extensive analytics and tracking | Acquired by Twilio — less focused product |
| Email validation service | |

### Option C: Amazon SES

| Pros | Cons |
|------|------|
| Cheapest at scale ($0.10/1,000 emails) | No pre-built templates or component system |
| Best deliverability (AWS infrastructure) | Complex setup (SES, IAM, verification) |
| Unlimited sending on production account | Must handle bounces, complaints, suppressions manually |
| Tight AWS ecosystem integration | No marketing email features |
| | Sandbox mode by default (must request production access) |

### Option D: Postmark

| Pros | Cons |
|------|------|
| Best deliverability for transactional email | No free tier (starts at $15/mo for 10K emails) |
| Fastest delivery times | More expensive than Resend/SES |
| Excellent bounce/spam handling | Transactional only (no marketing) |
| Simple API | Smaller ecosystem |
| Message streams for separation | |

### **Decision: Resend**

**Rationale:** React Email templates let us build beautiful, maintainable email templates as React components — same language as the rest of our stack. The API is modern and TypeScript-native. 100 emails/day free tier covers MVP development. $20/month for 50K emails is well within our cost budget. We don't need marketing email features in Phase 1. If deliverability becomes an issue at scale, we can switch to Amazon SES (the API abstraction layer makes this easy).

---

## 11. SMS Service

### Option A: Semaphore (Philippines)

| Pros | Cons |
|------|------|
| **PH-native**: best delivery rates to PH mobile numbers | Philippines-only — no international SMS |
| Cheapest for PH market (~₱0.35-0.50/SMS, ~$0.006-0.009) | Basic API compared to Twilio |
| Local sender ID support | No voice, WhatsApp, or other channels |
| Good documentation for PH developers | Less reliability guarantees |
| Regulatory compliance for PH SMS | No international expansion path |
| Free trial credits | Smaller company — risk of service changes |

### Option B: Twilio

| Pros | Cons |
|------|------|
| Global coverage (200+ countries) | **Expensive for PH**: ~$0.04/SMS (4-6x more than Semaphore) |
| Most comprehensive messaging API (SMS, WhatsApp, Voice) | Complex pricing |
| Excellent reliability and SLAs | Overkill for PH-only MVP |
| Programmable messaging, conversation APIs | US-focused documentation |
| Strong TypeScript SDK | |
| International expansion path | |

### Option C: Globe Labs / Smart DevNet (PH Telco APIs)

| Pros | Cons |
|------|------|
| Direct telco integration — highest delivery rates | Separate API for Globe and Smart subscribers |
| Free SMS allocation for registered apps | Must register as developer with each telco |
| No middleman costs | APIs are basic, documentation is poor |
| | Globe Labs has been unreliable historically |
| | Rate limits and caps |

### Option D: MessageBird (now Bird)

| Pros | Cons |
|------|------|
| Good global coverage | More expensive than Semaphore for PH |
| Multi-channel (SMS, WhatsApp, email) | Less PH-specific support |
| Flow builder for automated sequences | Heavier platform than needed |
| Competitive pricing outside US | |

### **Decision: Semaphore (primary) + Twilio (fallback/international)**

**Rationale:** Phase 1 is Philippines-only. Semaphore is 4-6x cheaper than Twilio for PH SMS and has the best local delivery rates. Use Semaphore for all PH notifications. Abstract the SMS service behind an interface so we can add Twilio for international expansion in Phase 2 (Pakistan, Bangladesh, etc.) without changing calling code.

---

## 12. Payment Provider

### Option A: PayMongo

| Pros | Cons |
|------|------|
| **PH-native**: GCash, Maya, bank transfer, credit card all built-in | Philippines-only — no international payments |
| Filipino agencies can pay with familiar methods | API less mature than Stripe |
| Lower fees than Stripe for local transactions (2.5-3.5%) | Subscription/recurring billing is newer feature |
| Webhook support | Less documentation and community resources |
| PHP currency support | Fewer advanced features (no billing portal, invoicing) |

### Option B: Stripe

| Pros | Cons |
|------|------|
| Most mature payment platform | **No GCash/Maya** — Filipino agencies can't pay with preferred methods |
| Excellent API, documentation, TypeScript SDK | Higher fees for PH (3.9% + ₱25 per transaction) |
| Billing portal, invoicing, subscriptions all built-in | Payouts to PH bank accounts can be slow (7-14 days) |
| Global expansion ready | Some Filipino businesses struggle with Stripe verification |
| Revenue recovery (dunning management) | |
| Tax calculation built-in | |

### Option C: Xendit

| Pros | Cons |
|------|------|
| Southeast Asian focus (PH, ID, TH, MY, VN) | Less mature than Stripe |
| GCash, Maya, bank transfer support | Smaller developer community |
| Good for SEA expansion path | Less documentation in English |
| Competitive fees | API feels less polished than PayMongo |

### Option D: Paddle

| Pros | Cons |
|------|------|
| Merchant of Record (handles tax, compliance, invoicing) | No local PH payment methods (GCash, Maya) |
| Simple pricing | 5% + $0.50 per transaction (expensive) |
| Great for SaaS subscriptions | Philippines not a supported payout country |
| Handles VAT/GST globally | |

### **Decision: PayMongo**

**Rationale:** GCash and Maya support is non-negotiable for the PH market. Most agency owners pay via GCash or bank transfer, not credit cards. PayMongo's 2.5-3.5% fees are competitive. The subscription API covers our recurring billing needs. When we expand internationally (Phase 2+), we'll add Stripe as a second provider for non-PH markets.

---

## 13. Application Hosting

### Option A: Vercel

| Pros | Cons |
|------|------|
| Purpose-built for Next.js (same company) | Expensive at scale ($20/seat/mo Pro, usage-based functions) |
| Zero-config deployment, preview deployments per PR | Serverless function limits (10s default, 60s max on Pro) |
| Edge Functions, ISR, image optimization built-in | Vendor lock-in (some Next.js features are Vercel-optimized) |
| Excellent DX (push to deploy, instant rollback) | Function cold starts (1-3s) |
| Global CDN | Limited server-side control |
| Free tier generous for MVP | Egress pricing on Pro plan |

### Option B: Railway

| Pros | Cons |
|------|------|
| Simple container deployment | Less Next.js-specific optimizations |
| Always-on (no cold starts) | Must manage Dockerfile/buildpacks |
| Persistent storage, cron jobs built-in | Less global CDN coverage |
| Transparent pricing (~$5-20/mo for small app) | No preview deployments without extra setup |
| PostgreSQL and Redis built-in | Smaller community |
| Good for non-serverless architecture | |

### Option C: Render

| Pros | Cons |
|------|------|
| Simple deployment (Docker or buildpack) | Cold starts on free tier (spins down after 15 min idle) |
| Background workers, cron jobs built-in | Slower builds than Vercel |
| Transparent pricing | Less Next.js optimization |
| PostgreSQL managed service available | Fewer regions |
| Persistent disk storage | Preview environments cost extra |

### Option D: AWS Amplify

| Pros | Cons |
|------|------|
| Full AWS ecosystem integration | More complex setup than Vercel |
| SSR support for Next.js | Less optimized for Next.js than Vercel |
| Custom domain, SSL, CDN included | AWS console is complex |
| Pay-per-use pricing | Documentation can be confusing |
| CI/CD built-in | Cold starts |

### Option E: Coolify (self-hosted)

| Pros | Cons |
|------|------|
| Open source, self-hosted PaaS | Must manage server yourself |
| No platform costs (just server cost ~$5-20/mo) | No global CDN without CloudFlare |
| Full control over infrastructure | Must handle scaling, monitoring, backups |
| Docker-based deployment | Less DX than managed platforms |
| Can run on any VPS (Hetzner, DigitalOcean) | One more thing to maintain |

### **Decision: Vercel**

**Rationale:** Vercel is the optimal host for Next.js — same company, best DX, zero-config deployment. Preview deployments per PR are invaluable for development. The free tier (100GB bandwidth, serverless functions) covers MVP easily. Cold starts are acceptable (1-3s) since our users aren't latency-sensitive. The Pro plan ($20/seat/month) is well within budget once we have paying customers. Railway is the backup if we need always-on servers for background processing.

---

## 14. Cloud Provider (AWS vs GCP vs Azure)

### Context

We're not going all-in on one cloud provider. We're using best-of-breed services. But for ancillary services (OCR, queues, secrets), we need to pick a primary cloud.

### Option A: Google Cloud Platform (GCP)

| Pros | Cons |
|------|------|
| **Google Cloud Vision** (our OCR choice) is native to GCP | Smaller market share than AWS |
| Good pricing for AI/ML services | Console UX is less intuitive than AWS |
| Firebase for future mobile features | Fewer managed services than AWS |
| Strong in Asia-Pacific regions | Less enterprise adoption |
| $300 free credits for new accounts | IAM model is different from AWS (steeper learning curve for some) |

### Option B: Amazon Web Services (AWS)

| Pros | Cons |
|------|------|
| Largest ecosystem, most services | Complex pricing, easy to accidentally overspend |
| Best for enterprise sales ("we run on AWS") | IAM complexity |
| Most compliance certifications | Not needed for MVP — adds operational overhead |
| Textract for OCR (alternative to GCV) | |
| S3, SQS, Lambda — proven at scale | |
| Asia-Pacific regions (Singapore, Mumbai, Tokyo) | |

### Option C: Microsoft Azure

| Pros | Cons |
|------|------|
| Azure AI Document Intelligence (good OCR) | Most complex developer experience |
| Good for enterprises using Microsoft ecosystem | Higher prices for comparable services |
| Active Directory integration | Less relevant for our target market (PH agencies) |
| | Fewer startup-friendly pricing tiers |

### Option D: Multi-cloud / Best-of-breed (Minimal cloud dependency)

| Pros | Cons |
|------|------|
| Use managed SaaS for each need (Neon, R2, Clerk, etc.) | No unified billing or monitoring |
| No cloud vendor lock-in | Multiple accounts to manage |
| Pick the best tool for each job | Slightly more complex networking |
| Lower operational overhead (no VPCs, IAM, etc.) | |

### **Decision: Multi-cloud / Best-of-breed with GCP for OCR**

**Rationale:** We're using Vercel (hosting), Neon (database), Cloudflare R2 (storage), Clerk (auth) — all managed SaaS. The only cloud provider dependency is GCP for Google Cloud Vision OCR. This minimizes operational overhead (no VPCs, IAM roles, security groups). We keep the architecture simple and portable. If we need to consolidate onto one cloud later (for enterprise compliance), AWS would be the natural choice given its market position.

---

## 15. Error Monitoring

### Option A: Sentry

| Pros | Cons |
|------|------|
| Industry standard for error tracking | Pricing increases with event volume |
| Excellent Next.js/React integration | Can be noisy without proper configuration |
| Performance monitoring, session replay | SDK can increase bundle size |
| Source maps support | Self-hosted option requires significant resources |
| Alert routing (Slack, email, PagerDuty) | |
| Free tier: 5K errors, 10K performance events/month | |

### Option B: LogRocket

| Pros | Cons |
|------|------|
| Session replay (see exactly what user experienced) | More expensive ($99/mo for 10K sessions) |
| Error tracking + UX analytics combined | Heavier client-side SDK |
| React-specific features | Less focused on error tracking vs Sentry |
| Network request monitoring | Privacy concerns with session recording |

### Option C: Bugsnag

| Pros | Cons |
|------|------|
| Good error grouping and prioritization | Less popular than Sentry |
| Release tracking | Fewer integrations |
| Simple pricing | Less community content |
| Low overhead SDK | |

### Option D: Highlight.io

| Pros | Cons |
|------|------|
| Open source, self-hostable | Less mature than Sentry |
| Error tracking + session replay + logging | Smaller community |
| Generous free tier | Self-hosting requires infrastructure |
| Modern UI | |

### **Decision: Sentry**

**Rationale:** Industry standard, best Next.js integration, comprehensive error tracking with performance monitoring. Free tier covers MVP. The source maps support is essential for debugging production issues in minified Next.js bundles.

---

## 16. Product Analytics

### Option A: PostHog

| Pros | Cons |
|------|------|
| Open source, self-hostable | Heavier SDK than simple analytics tools |
| Event tracking, funnels, retention, feature flags | Self-hosting requires ClickHouse (resource-heavy) |
| Session recording (like LogRocket) | Cloud pricing based on events |
| Free tier: 1M events/month | Can be complex to configure properly |
| No data leaves your servers (if self-hosted) | |
| A/B testing built-in | |

### Option B: Mixpanel

| Pros | Cons |
|------|------|
| Best-in-class product analytics | $25/mo after free tier (20K MTU) |
| Excellent funnel and retention analysis | More expensive at scale |
| Data modeling is intuitive | No session recording |
| Good mobile SDK (for future app) | No feature flags |

### Option C: Amplitude

| Pros | Cons |
|------|------|
| Powerful behavioral analytics | Complex setup |
| Good for product-led growth analysis | Free tier has data limits |
| Cohort analysis, impact analysis | Heavier than needed for MVP |
| | Enterprise-focused pricing |

### Option D: Plausible / Umami (simple analytics)

| Pros | Cons |
|------|------|
| Lightweight, privacy-focused | No event tracking, funnels, or retention |
| Simple page view analytics | Not suitable for product analytics |
| GDPR-compliant by default | No feature flags |
| Cheap ($9/mo) or self-hostable | |

### **Decision: PostHog (Cloud)**

**Rationale:** 1M events/month free tier is generous. Combines event tracking, funnels, session recording, and feature flags in one tool — eliminates need for multiple analytics products. Self-hostable later if data privacy becomes a concern. Feature flags are useful for progressive rollout of new features to agencies.

---

## 17. Architecture: Monorepo vs Polyrepo

### Option A: Single Next.js App (no monorepo tooling)

| Pros | Cons |
|------|------|
| Simplest setup — one `package.json`, one deploy | All code in one build — slow builds at scale |
| No monorepo configuration to learn | Can't share code with separate services (mobile, workers) |
| Fastest time to first deployment | No package isolation |
| One Vercel project, one preview per PR | |

### Option B: Turborepo Monorepo

| Pros | Cons |
|------|------|
| Shared packages (UI components, validators, types) | Configuration complexity (turbo.json, workspace setup) |
| Parallel builds, remote caching | Overkill for a single app |
| Standard for large Next.js projects | Deployment is more complex |
| Good for if we add a mobile app or worker service | Learning curve |

### Option C: Nx Monorepo

| Pros | Cons |
|------|------|
| Most powerful monorepo tooling | Highest configuration complexity |
| Affected-based builds (only rebuild what changed) | Opinionated — can conflict with Next.js patterns |
| Plugin ecosystem | Overkill for MVP |
| | Steep learning curve |

### **Decision: Single Next.js App**

**Rationale:** We have one product, one deployment target, no mobile app, no separate worker services in Phase 1. A monorepo adds configuration overhead with zero benefit. If we add a mobile app or separate background worker service in Phase 2+, we can migrate to Turborepo then — the directory structure we're using (`src/server/`, `src/lib/`, `src/components/`) maps cleanly to Turborepo packages.

---

## 18. Architecture: Multi-Tenancy Model

### Option A: Row-Level Isolation (shared database, `agency_id` column)

| Pros | Cons |
|------|------|
| Simplest to implement and operate | All tenants share one database — noisy neighbor risk |
| Single database connection, single migration | Must enforce `agency_id` on EVERY query (bug = data leak) |
| Cheapest (one database) | Harder to provide data residency per tenant |
| Easy to query across tenants (admin dashboards) | Backup/restore is all-or-nothing |
| Scales to thousands of tenants | Large tables at scale (millions of rows) |

### Option B: Schema-Per-Tenant

| Pros | Cons |
|------|------|
| Better isolation (separate schemas, no accidental cross-tenant queries) | Migration complexity (must migrate all schemas) |
| Can backup/restore individual tenants | Connection pool per schema can exhaust limits |
| PostgreSQL handles hundreds of schemas well | Harder to query across tenants |
| | Operational overhead grows with tenant count |

### Option C: Database-Per-Tenant

| Pros | Cons |
|------|------|
| Maximum isolation | **Unmanageable at 13,000+ potential tenants** |
| Easy per-tenant backup/restore | Extremely expensive (one database per tenant) |
| Full data residency control | Migration across all databases is a nightmare |
| No noisy neighbor | Connection management is a major challenge |

### Option D: Row-Level Security (PostgreSQL RLS)

| Pros | Cons |
|------|------|
| Database-level enforcement (impossible to accidentally leak) | RLS policies add query overhead |
| Works with row-level isolation | Complex to debug when policies are wrong |
| Single migration path | Drizzle ORM has limited RLS support |
| Defense in depth | Can be confusing for developers |
| | Setting `current_setting('app.agency_id')` on every connection |

### **Decision: Row-Level Isolation with `agency_id` column**

**Rationale:** With 13,000+ potential agencies, schema-per-tenant and database-per-tenant are operationally impossible. Row-level isolation with `agency_id` on every tenant-scoped table is the standard pattern for multi-tenant SaaS. We enforce this at the tRPC middleware layer (inject `agency_id` from Clerk session, pass to all queries). Composite indexes `(agency_id, ...)` ensure query performance. We may add PostgreSQL RLS as defense-in-depth later, but the application-level enforcement is sufficient for MVP.

---

## 19. Architecture: ID Strategy

### Option A: UUID v4

| Pros | Cons |
|------|------|
| Universally unique, no coordination needed | Random — poor B-tree index locality (slower writes) |
| Built-in PostgreSQL `gen_random_uuid()` | Not sortable (can't order by ID to get creation order) |
| Standard, widely supported | 36 characters (verbose in URLs) |
| No information leakage | Index fragmentation at scale |

### Option B: UUID v7 (time-sortable)

| Pros | Cons |
|------|------|
| Time-sortable (good B-tree index locality) | Requires library or custom function (not built into PostgreSQL) |
| Universally unique | Newer spec — less library support |
| Contains timestamp (useful for debugging) | 36 characters (verbose in URLs) |
| Better write performance than v4 at scale | |

### Option C: CUID2 / NanoID

| Pros | Cons |
|------|------|
| Shorter than UUID (default 24 chars for CUID2) | Not a standard — some libraries don't support |
| Collision-resistant | No built-in PostgreSQL support (must generate in app) |
| URL-friendly | Less tooling support than UUID |
| Good sort order (CUID2) | |

### Option D: Auto-Increment Integer

| Pros | Cons |
|------|------|
| Smallest storage, fastest index performance | Information leakage (user can guess IDs, count records) |
| Built-in PostgreSQL `SERIAL`/`BIGSERIAL` | Not globally unique (can't merge databases) |
| Human-readable | Enumeration attacks |
| Sequential = best B-tree performance | Not suitable for distributed systems |

### **Decision: UUID v4 with `gen_random_uuid()` (migrate to v7 if needed)**

**Rationale:** PostgreSQL's built-in `gen_random_uuid()` requires zero additional dependencies. At our expected scale (thousands of agencies, hundreds of thousands of workers), UUID v4's random distribution is not a performance bottleneck. We can migrate to UUID v7 later if write performance becomes an issue. The simplicity of using PostgreSQL's built-in function outweighs the theoretical performance advantage of v7.

---

## 20. Architecture: State Management

### Option A: TanStack Query (via tRPC) — Server State

| Pros | Cons |
|------|------|
| tRPC v11 provides this out of the box | Not for client-only state (form state, UI state) |
| Automatic caching, refetching, invalidation | Must manage cache invalidation properly |
| Optimistic updates for better UX | Learning curve for cache management |
| SSR hydration with Next.js RSC | |
| Handles loading/error states | |

### Option B: Zustand (Client State)

| Pros | Cons |
|------|------|
| Simplest global state library | Another dependency to manage |
| Tiny bundle size (1KB) | Easy to overuse (put server state here instead of TanStack Query) |
| Works with React DevTools | |
| No boilerplate | |

### Option C: Jotai (Atomic State)

| Pros | Cons |
|------|------|
| Atomic model (fine-grained updates) | Different mental model (atoms) |
| Works well with React Suspense | Can be confusing with many atoms |
| Tiny bundle size | Less intuitive for global state |

### Option D: Redux Toolkit

| Pros | Cons |
|------|------|
| Most battle-tested state management | Massive overkill for this project |
| Excellent DevTools | Boilerplate-heavy even with RTK |
| Large community | Learning curve |
| RTK Query for server state | TanStack Query is lighter and sufficient |

### **Decision: TanStack Query (via tRPC) for server state + React state/context for UI state**

**Rationale:** tRPC v11 wraps TanStack Query, giving us caching, invalidation, and optimistic updates for all server data. For UI-only state (sidebar open/closed, modal state, form steps), React's built-in `useState` and `useContext` are sufficient. No need for Zustand or Redux — adding a global state library for a handful of UI flags is over-engineering.

---

## 21. Architecture: File Upload Pattern

### Option A: Presigned URL (browser → storage directly)

| Pros | Cons |
|------|------|
| No server bandwidth cost (file goes directly to R2) | Two-step process (get URL, then upload) |
| No server memory pressure for large files | More complex client-side code |
| Faster upload (direct to storage) | Must validate file type/size client-side AND server-side |
| Scales independently of app servers | Presigned URL can be shared (time-limited mitigation) |

### Option B: Server Relay (browser → server → storage)

| Pros | Cons |
|------|------|
| Simpler client code (just POST to API) | Server bandwidth = bottleneck |
| Server validates file before storing | Vercel serverless function body limit (4.5MB) |
| One-step process | Memory pressure on serverless functions |
| | Slower upload (double the network trip) |
| | Higher hosting costs |

### **Decision: Presigned URL**

**Rationale:** Vercel serverless functions have a 4.5MB body size limit — insufficient for document scans (often 5-15MB). Presigned URLs bypass the server entirely, uploading directly to R2. The two-step flow (1. GET presigned URL from our API, 2. PUT file to R2) is a standard pattern with good library support. We validate file type and size on both client and server (the presigned URL includes content-type and size restrictions).

---

## 22. Architecture: Background Jobs

### Option A: Vercel Cron Jobs

| Pros | Cons |
|------|------|
| No additional infrastructure | Limited to once-per-minute minimum (Hobby: once/day, Pro: once/minute) |
| Simple HTTP endpoint trigger | Max execution time: 60s (Pro), 300s (Enterprise) |
| Free on Pro plan | No job queuing, retries, or scheduling |
| Zero configuration | Not suitable for long-running tasks |

### Option B: Inngest

| Pros | Cons |
|------|------|
| Event-driven background functions | Additional SaaS dependency |
| Retries, scheduling, fan-out built-in | Free tier: 5K events/month |
| Works with Vercel serverless functions | Must learn Inngest patterns |
| Step functions (multi-step workflows) | |
| Durable execution (survives function restarts) | |
| Free tier generous for MVP | |

### Option C: Trigger.dev

| Pros | Cons |
|------|------|
| Open source background jobs for Next.js | Must self-host for production (or use cloud) |
| Long-running tasks (up to 5 min) | Smaller community than Inngest |
| Cron, event-driven, scheduled | Cloud pricing based on usage |
| Dashboard for monitoring jobs | |

### Option D: BullMQ + Redis (self-hosted queue)

| Pros | Cons |
|------|------|
| Most powerful job queue for Node.js | Requires Redis server (additional infrastructure) |
| Retries, scheduling, priorities, rate limiting | Doesn't work in serverless (needs persistent process) |
| Dashboard (Bull Board) | Must host a separate worker process |
| No SaaS dependency | Operational overhead |

### **Decision: Vercel Cron (Phase 1) + Inngest (Phase 2)**

**Rationale:** For MVP, our only background job is the nightly compliance check. Vercel Cron can trigger an API endpoint once per day — sufficient. When we need event-driven workflows (OCR processing, notification queuing, multi-step deployment pipelines), Inngest provides the right abstraction without requiring us to manage Redis or a separate worker process.

---

## 23. Decision Summary

| Category | Decision | Runner-Up | Key Reason |
|----------|----------|-----------|------------|
| **Frontend** | Next.js 15 (App Router) | Remix | Ecosystem: Clerk, tRPC, shadcn all have first-class support |
| **UI Library** | shadcn/ui + Tailwind | Mantine | Own the code, no vendor lock, Tailwind ecosystem |
| **API Layer** | tRPC v11 | Next.js API Routes (REST) | End-to-end type safety, React Query integration |
| **ORM** | Drizzle | Prisma | No engine binary, fast serverless cold starts, SQL-like API |
| **Database** | Neon (PostgreSQL) | Supabase | Serverless scale-to-zero, branching, pure PostgreSQL |
| **Auth** | Clerk | NextAuth | Built-in Organizations = multi-tenancy, pre-built UI |
| **File Storage** | Cloudflare R2 | AWS S3 | Zero egress fees — critical for document-heavy app |
| **OCR** | Google Cloud Vision | AWS Textract | Best multi-language accuracy, fast, affordable |
| **AI/LLM** | Claude (Sonnet 4.6 + Opus 4.6) | GPT-4o | Best structured output, 200K context, strong reasoning |
| **Email** | Resend | SendGrid | React Email templates, modern API, TypeScript-native |
| **SMS** | Semaphore + Twilio fallback | Twilio only | 4-6x cheaper for PH market |
| **Payments** | PayMongo | Stripe | GCash/Maya support (non-negotiable for PH market) |
| **Hosting** | Vercel | Railway | Purpose-built for Next.js, zero-config, preview deploys |
| **Cloud Provider** | Multi-cloud (GCP for OCR) | AWS | Minimize operational overhead, use best-of-breed SaaS |
| **Error Monitoring** | Sentry | Highlight.io | Industry standard, best Next.js integration |
| **Analytics** | PostHog | Mixpanel | 1M free events, open source, feature flags included |
| **Monorepo** | Single Next.js app | Turborepo | One product, zero overhead, migrate later if needed |
| **Multi-Tenancy** | Row-level (`agency_id`) | Schema-per-tenant | Standard for SaaS at scale, simplest to operate |
| **ID Strategy** | UUID v4 (`gen_random_uuid()`) | UUID v7 | Built-in PostgreSQL, zero dependencies |
| **State** | TanStack Query (via tRPC) | Zustand | tRPC provides this; no extra library needed |
| **File Upload** | Presigned URL | Server relay | Vercel 4.5MB limit, better performance |
| **Background Jobs** | Vercel Cron → Inngest | Trigger.dev | Simplest for Phase 1, Inngest for Phase 2 |

---

## Cost Projection Per Customer Per Month (at 100 customers)

| Service | Cost/Customer/Month | Notes |
|---------|-------------------|-------|
| Claude API | $15-25 | ~50K tokens/day for matching + compliance |
| Neon PostgreSQL | $2-5 | Shared cluster, usage-based |
| Cloudflare R2 | $0.50-1 | ~1GB storage per agency, zero egress |
| Google Cloud Vision | $0.50-1 | ~300 pages/month OCR per agency |
| Resend | $0.50-1 | ~200 emails/month per agency |
| Semaphore SMS | $1-3 | ~100 SMS/month per agency |
| Vercel | $2-5 | Pro plan shared across all customers |
| Clerk | $0.50-1 | ~5 users per agency at $0.02/MAU |
| Sentry + PostHog | $1-2 | Shared across all customers |
| **Total** | **$23-44** | |

At PHP 7,500/mo ($135) Professional plan = **$91-112 gross margin (67-83%).**

---

## Migration Paths (If a Decision is Wrong)

| If Wrong | Migrate To | Effort | Notes |
|----------|-----------|--------|-------|
| Clerk → NextAuth | High (2-3 weeks) | Must rebuild auth UI, org management, RBAC |
| Neon → Supabase/RDS | Low (1-2 days) | Standard PostgreSQL — change connection string |
| R2 → S3 | Low (1 day) | S3-compatible API — change endpoint and keys |
| Drizzle → Prisma | Medium (1-2 weeks) | Rewrite schema and queries |
| tRPC → REST | High (2-3 weeks) | Must create REST endpoints for all procedures |
| Vercel → Railway | Medium (3-5 days) | Add Dockerfile, adjust build config |
| Resend → SES | Low (1 day) | Swap email service client |
| Semaphore → Twilio | Low (1 day) | Swap SMS service client |
| PayMongo → Stripe | Medium (1 week) | Different API, must handle migration of subscriptions |
| GCV → Textract | Low (1-2 days) | Swap OCR service client |

---

*Document prepared for DeployOS project. All decisions are for Phase 1 MVP scope. Revisit at Phase 2 kickoff.*
