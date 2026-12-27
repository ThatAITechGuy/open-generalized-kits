# Open Generalized Kits — Clean-Room Public Editions of Private Tools & SaaS Starters

> **MIT-Licensed, Privacy-Hardened, Zero-Secret Clean-Room Generalizations** ready for public reuse, self-hosting, and direct `intel.teleionlabs.com` linking.

Every kit in this repository was built through the automated **6-Stage Clean-Room Private-to-Public Forge** (`forge/private_to_public_forge.py`):
1. **Fresh Zero-History Clean-Room Export:** Zero private git logs, zero `.env` secrets, zero `debug.log`, zero internal strategy/acquisition memos.
2. **Genuine Open-Source Generalization & Upgrades:** Replaced commercial paywall hooks with zero-network MIT shims, added deterministic SHA-256 receipt generation & security auditing, normalized `.env.example` configs, and parameterized hardcoded paths.
3. **Dual Security & PII Firewall:** Verified `0` blocks under strict secret/PII/local-path scanning.
4. **Automated Functional & Syntax Verification:** Verified Python `unittest`, Manifest V3 schema compliance, `node --check` across all 60 JS extension files, and TypeScript/JSON starter validation.
5. **Self-Hosted Teleion Intel Feed (`graph/items.jsonl`):** Pre-validated against `POST https://intel.teleionlabs.com/bits/check`.

---

## Shipped Wave 1 Public Kits (`kits/`)

| Kit | Generalized From | Stack | Key Open-Source Improvements | Verification |
|---|---|---|---|---|
| **[`kits/open-chrome-extensions/`](kits/open-chrome-extensions/)** | `chrome-extensions-portfolio` | JS / Manifest V3 (15 extensions) | Replaced commercial ExtensionPay hooks with zero-network MIT local-first shim; stripped `extensionpay.com` permissions; added `verify_extensions.py` | 15 MV3 manifests + 60 JS files syntax-checked (`0` trackers) |
| **[`kits/open-release-workbench/`](kits/open-release-workbench/)** | `studio-release-workbench` | Pure Python 3 stdlib | Parameterized CLI (`--catalog`/`--receipt`), added `--generate-receipt` (SHA-256) & `--audit-folder` security gate, expanded unit tests | `5/5` `unittest` cases PASS |
| **[`kits/deployos-open/`](kits/deployos-open/)** | `deployos` | Next.js / TypeScript / Drizzle ORM | Stripped internal business-strategy memos, verified clean `.env.example`, added `verify_kit.py` | Config, schema & TS hygiene PASS |
| **[`kits/sponsorship-agent-open/`](kits/sponsorship-agent-open/)** | `sponsorship-agent` | Next.js / TypeScript / Supabase | Stripped `debug.log`, `.claude/`, internal business plans & spreadsheets; normalized `.env.example` & public API docs; added `verify_kit.py` | Config, schema & TS hygiene PASS |

---

## Wave 2 Roadmap & Full Private-to-Public Audit Matrix
See **[`PRIVATE_TO_PUBLIC_AUDIT_MATRIX.md`](PRIVATE_TO_PUBLIC_AUDIT_MATRIX.md)** for the full security & generalization checklist covering remaining private repositories (`streameros`, `promptlens`, `single-founder-ai`, `ai-influencer-auto-bot`, `wordpress-posting`, `pathnav`, and the 4 game/3D studios).

## Run Full Verification Suite Locally
```bash
python3 -m unittest -v kits/open-release-workbench/test_workbench.py
python3 kits/open-chrome-extensions/verify_extensions.py
python3 kits/deployos-open/verify_kit.py
python3 kits/sponsorship-agent-open/verify_kit.py
```

## Self-Hosted Teleion Intel Feed
- Raw JSONL Feed: [`graph/items.jsonl`](graph/items.jsonl) (`4` SMB/creator/developer bits + typed connections)
- Manifest: [`graph/manifest.json`](graph/manifest.json)
