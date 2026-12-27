# DeployOS Open — Generalized Recruitment & Compliance Agency SaaS Starter

Clean-room generalized open-source **Next.js + TypeScript + Drizzle ORM** application starter for licensed international labor recruitment and staffing agencies managing candidate pipelines, document verification checklists, medical/visa/compliance milestones, and employer job orders.

## Improvements & Generalization Over Original Private Repo
- Removed internal business-strategy and market-research memos (`BUSINESS_STRATEGY_RESEARCH.md`) so the repository stays focused on clean, reusable engineering architecture, database schemas, Drizzle migrations, and UI/API code.
- Verified clean `.env.example` placeholders with zero live API keys, zero personal emails, and zero lockfile bloat.
- Added automated structural & security verification script (`verify_kit.py`).

## Quick Start
```bash
cd kits/deployos-open
cp .env.example .env.local   # fill in your own PostgreSQL / auth keys
pnpm install
pnpm dev
# Automated static verification (zero Node install required):
python3 verify_kit.py
```

*License: MIT · Part of [`ThatAITechGuy/open-generalized-kits`](https://github.com/ThatAITechGuy/open-generalized-kits)*
