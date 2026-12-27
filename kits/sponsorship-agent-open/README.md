# Sponsorship Agent Open — Generalized Creator Sponsorship CRM & Deal Starter

Clean-room generalized open-source **Next.js + TypeScript + Supabase** starter kit for independent content creators, podcasters, and small talent agencies managing brand outreach, sponsorship pipelines, deliverable tracking, and agent API integrations.

## Improvements & Generalization Over Original Private Repo
- Removed `debug.log`, `.claude/` workspace state, internal `REFINED_BUSINESS_PLAN.md`, and internal `analysis/` spreadsheets.
- Normalized `.env.local.example` -> `.env.example` (zero secrets, strictly placeholder values) and updated API protocol links to public relative repo documentation.
- Added automated static structural & secret-hygiene verifier (`verify_kit.py`).

## Quick Start
```bash
cd kits/sponsorship-agent-open
cp .env.example .env.local   # fill in your own Supabase project URL & anon key
npm install
npm run dev
# Automated static verification:
python3 verify_kit.py
```

*License: MIT · Part of [`ThatAITechGuy/open-generalized-kits`](https://github.com/ThatAITechGuy/open-generalized-kits)*
