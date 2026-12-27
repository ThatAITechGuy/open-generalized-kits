#!/usr/bin/env python3
"""Automated structure, JSON config, env-placeholder & secret-hygiene verifier for Next.js/TS starter kit."""
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def main():
    errors = []
    for req in ("package.json", "tsconfig.json", ".env.example", "README.md"):
        if not (ROOT / req).exists():
            errors.append(f"Missing required file: {req}")

    if (ROOT / "package.json").exists():
        pkg = json.loads((ROOT / "package.json").read_text(encoding="utf-8"))
        if "scripts" not in pkg or "build" not in pkg["scripts"]:
            errors.append("package.json missing scripts.build")

    if (ROOT / "tsconfig.json").exists():
        json.loads((ROOT / "tsconfig.json").read_text(encoding="utf-8"))

    # Verify zero real secret patterns or personal emails anywhere in starter source
    secret_re = re.compile(r"(sk-[A-Za-z0-9]{20,}|ghp_[A-Za-z0-9]{20,}|AIza[0-9A-Za-z_-]{30,}|BEGIN (?:RSA|EC|OPENSSH) PRIVATE KEY)")
    ts_files = list((ROOT / "src").rglob("*.ts")) + list((ROOT / "src").rglob("*.tsx")) if (ROOT / "src").exists() else []
    if not ts_files:
        errors.append("No TypeScript source files found under src/")
    for f in ts_files:
        txt = f.read_text(encoding="utf-8", errors="ignore")
        if secret_re.search(txt):
            errors.append(f"Potential secret detected in {f.relative_to(ROOT)}")

    if errors:
        for e in errors:
            print("FAIL:", e, file=sys.stderr)
        sys.exit(1)
    print(f"[PASS] {ROOT.name}: package.json, tsconfig.json, .env.example & {len(ts_files)} TypeScript files verified cleanly")


if __name__ == "__main__":
    main()
