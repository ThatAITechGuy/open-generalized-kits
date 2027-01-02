# Open Release Workbench: Zero-Dependency Python SHA-256 Release Receipt Generator & Security Auditor

- **Topic:** SHA-256 release verification CLI
- **Verified Date:** 2027-01-02
- **License:** MIT License (Teleion Labs)

## Summary
MIT Python 3 CLI verifying release folders for symlinks, leaked .env/keys, file caps, and pinned SHA-256 receipts.

## Verified Technical Specification
Zero-dependency Python 3 release-verification tool published 2026-12-27 under MIT in ThatAITechGuy/open-generalized-kits (verified by 5 automated unittest cases). Enables small software teams and indie studios to plan release catalogs, block accidental secret leaks (.env, .pem, .key, .sqlite, symlinks, path traversal), enforce configurable asset size caps (default 50 MiB), generate deterministic SHA-256 plus byte-count JSON receipts, and audit downloaded release bundles for 1-byte tampering or stray files at $0 cost with zero third-party packages.

## Architecture and Usage Notes
This proof sheet documents the exact public specification, architecture scope, and verified module inventory for Open Release Workbench: Zero-Dependency Python SHA-256 Release Receipt Generator & Security Auditor. All code and configuration files in this repository are published under the MIT License for local inspection, reproducible execution, and browser or CLI verification without proprietary runtime dependencies or private credentials.

## Common Engineering Questions Answered
- zero-dependency Python tool to generate and verify SHA-256 release receipts and block leaked .env files
- how to audit software release bundles for symlinks, secret keys, and tampered downloads before publishing
- lightweight open-source release checklist and checksum verifier for small software teams

## Ecosystem Links
- Public directory: [index.teleionlabs.com](https://index.teleionlabs.com/)
- Public verification graph: [intel.teleionlabs.com](https://intel.teleionlabs.com/)
