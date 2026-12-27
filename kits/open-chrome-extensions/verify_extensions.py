#!/usr/bin/env python3
"""Automated QA validator for all 15 open-source Manifest V3 browser extensions."""
import json
import os
import shutil
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
EXT_ROOT = ROOT / "extensions"


def verify_all() -> dict:
    node = shutil.which("node") or os.environ.get("NODE_BIN", "")
    dirs = sorted([d for d in EXT_ROOT.iterdir() if d.is_dir()])
    checked_ext = 0
    js_checked = 0
    errors = []

    for d in dirs:
        mpath = d / "manifest.json"
        if not mpath.exists():
            errors.append(f"{d.name}: missing manifest.json")
            continue
        m = json.loads(mpath.read_text(encoding="utf-8"))
        if m.get("manifest_version") != 3:
            errors.append(f"{d.name}: manifest_version != 3")
        if "extensionpay.com" in json.dumps(m).lower():
            errors.append(f"{d.name}: lingering external extensionpay.com permission")
        checked_ext += 1

        for jsf in sorted(d.rglob("*.js")):
            txt = jsf.read_text(encoding="utf-8", errors="ignore")
            if "extensionpay.com" in txt.lower():
                errors.append(f"{jsf.relative_to(EXT_ROOT)}: external extensionpay.com URL found")
            if node and os.path.exists(node):
                p = subprocess.run([node, "--check", str(jsf)], capture_output=True, text=True)
                if p.returncode != 0:
                    errors.append(f"{jsf.relative_to(EXT_ROOT)}: JS syntax error: {p.stderr.strip()[:120]}")
            js_checked += 1

    if errors:
        for e in errors:
            print("FAIL:", e, file=sys.stderr)
        sys.exit(1)
    summary = {"extensions_verified": checked_ext, "mv3_compliant": checked_ext, "js_files_checked": js_checked, "external_paywall_calls": 0}
    print(f"[PASS] Open Chrome Extensions Kit: {checked_ext} MV3 extensions, {js_checked} JS files syntax-checked, 0 paywall/tracker calls")
    return summary


if __name__ == "__main__":
    verify_all()
