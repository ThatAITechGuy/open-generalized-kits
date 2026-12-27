# Open Release Workbench (Generalized Clean-Room Fork)

Zero-dependency Python 3 release catalog planner, deterministic **SHA-256 asset receipt generator & verifier**, and **pre-release security/hygiene auditor** for indie studios, open-source maintainers, and small software teams.

## Key Improvements Over Original Private Tool
- **Generalized CLI flags:** Supports any `--catalog` and `--receipt` file (no hardcoded internal repository paths).
- **New `--generate-receipt` command:** Automatically builds pinned SHA-256 + byte-length release receipts for any asset folder.
- **New `--audit-folder` security gate:** Rejects symlinks, `.env*`, `.pem`/`.key`, `.sqlite`/`.db`, nested unreviewed folders, and oversized binaries before publication.
- **Expanded 5-case `unittest` suite:** Verifies path-traversal rejection, symlink blocking, SHA-256 tamper detection, extra-file detection, and receipt round-tripping.

## Quick Start
```bash
cd kits/open-release-workbench
python3 -m unittest -v test_workbench.py
python3 workbench.py
python3 workbench.py --brief offline-asset-packager
python3 workbench.py --generate-receipt ./dist --repo your-org/your-app --tag v1.0.0 --commit abc1234 --out release-v1.0.0.json
python3 workbench.py --downloads ./dist --receipt release-v1.0.0.json
```

*License: MIT · Part of [`ThatAITechGuy/open-generalized-kits`](https://github.com/ThatAITechGuy/open-generalized-kits)*
