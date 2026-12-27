# Private-to-Public Clean-Room Generalization Audit Matrix

Policy: **NEVER flip a raw private repository directly to public.** Historical git commits, `debug.log`, `.env.*`, `api_keys.py`, internal strategy memos, or paid-service slugs can linger in private histories. Every public edition is generated as a **clean-room, improved, security-audited, MIT-licensed release**.

## Wave 1 — Shipped, Improved & Verified Public (`kits/`)

| Private Source | Public Clean-Room Kit | Scrubbed / Removed | Key Upgrades Added | Gate Status |
|---|---|---|---|---|
| `studio-release-workbench` | `kits/open-release-workbench/` | Hardcoded internal repo/release refs, old git log | Custom `--catalog`/`--receipt`, `--generate-receipt` (SHA-256), `--audit-folder` security check, 5-case `unittest` | **PASS** |
| `chrome-extensions-portfolio` | `kits/open-chrome-extensions/` | `ACQUISITION-STRATEGY.md`, `EXTPAY-SETUP.md`, `MARKETING-PLAN.md`, `REVIEW-STRATEGY.md`, `dist/`, `extensionpay.com` permissions | Zero-network MIT `ExtPay.js` local-first shim across all 15 built MV3 extensions + `verify_extensions.py` (60 JS files) | **PASS** |
| `deployos` | `kits/deployos-open/` | `docs/BUSINESS_STRATEGY_RESEARCH.md`, lockfile bloat, old git log | Generalized `README.md`, verified `.env.example`, automated `verify_kit.py` | **PASS** |
| `sponsorship-agent` | `kits/sponsorship-agent-open/` | `debug.log`, `.claude/`, `CLAUDE.md`, `REFINED_BUSINESS_PLAN.md`, `analysis/` | Renamed `.env.local.example` -> `.env.example`, fixed public API doc link, added `verify_kit.py` | **PASS** |

## Wave 2 — Audited Candidates Ready for Clean-Room Generalization

| Private Source | Size / Stack | Recommended Generalized Public Kit | Mandatory Scrubbing Before Public Release |
|---|---|---|---|
| `streameros` | 1.8 MB · Python / FastAPI | `kits/streameros-open/` (modular creator newsletter & CRM tools) | Exclude internal `BUSINESS_PLAN`, `SWOT`, `MARKETING_STRATEGY`, verify `.env.example` & pytest suite |
| `promptlens` | 290 KB · TS / Chrome + Fastify | `kits/promptlens-open/` (visual prompt intelligence extension + API) | Exclude `B2B_EXPANSION_PLAN.md`, `STARTUP_PLAN.md`, verify `Caddyfile` & `.env.example` have zero personal domains |
| `ai-influencer-auto-bot` | 139 KB · Python / FastAPI | `kits/multi-llm-publisher-open/` (8-provider FastAPI router + scheduler) | Audit `config/` & `scrapers/` for personal API keys or ToS-sensitive scrapers; ship clean provider router & pytest |
| `wordpress-posting` | 657 KB · Python | `kits/open-content-qa-pipeline/` (SEO, grammar, coherence, schema & quality-gate library) | **STRICTLY EXCLUDE `api_keys.py`, `site_profiles.py`, `.ipynb` outputs, and personal blog URLs**; extract pure reusable QA modules |
| `single-founder-ai` | 599 KB · Python + Research | `kits/micro-vertical-research-kit/` | Audit & extract dated, primary-source SMB research benchmarks only; drop private strategy & handoff memos |
| `pathnav` | 23 MB · TypeScript | Standalone `daypath-open` | Strip large assets/lockfiles, audit CI/CD secrets & federation hostnames, verify TypeScript build |
| `teleion-fox-arcade`, `tideworks-creative-library`, `game-orchard-studio`, `teleion-studio-archive` | 68–118 MB · HTML/Godot/Blender | Curated playable web-arcade showcase & reusable shader/Godot templates | Exclude raw private recovery indexes, personal notes, and >15 MiB media/archives; keep lightweight HTML5 playable builds |
