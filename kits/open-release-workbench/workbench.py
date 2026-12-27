#!/usr/bin/env python3
"""
Open Release Workbench — Generalized zero-dependency release catalog planner,
SHA-256 asset receipt generator/verifier, and pre-release security auditor.

Clean-room generalized and expanded from a private studio release checker into a
portable open-source tool usable by any indie software, game, or creative studio.
"""
from __future__ import annotations

import argparse
from collections import Counter
import datetime as dt
from hashlib import sha256
import json
from pathlib import Path, PurePosixPath
import re
import stat
import sys

ROOT = Path(__file__).resolve().parent
FIELDS = {"id", "title", "family", "origin", "observation", "first_slice", "acceptance", "exclude"}
FAMILIES = {"skill", "framework", "texture", "style", "strategy", "tool", "kit", "workflow"}
FORBIDDEN_ASSET_NAMES = {".env", ".env.local", ".DS_Store", "id_rsa", "id_ed25519", "debug.log"}
FORBIDDEN_SUFFIXES = {".pem", ".key", ".p12", ".sqlite", ".db"}


def load_catalog(path: Path) -> dict[str, dict[str, str]]:
    records = json.loads(path.read_bytes())
    if not isinstance(records, list) or not records:
        raise ValueError("Expected a nonempty list of catalog items")
    by_id: dict[str, dict[str, str]] = {}
    for item in records:
        if not isinstance(item, dict) or item.keys() != FIELDS:
            raise ValueError("Catalog entry has unexpected fields")
        if not all(isinstance(v, str) and v.strip() for v in item.values()):
            raise ValueError("All catalog fields must contain non-empty text")
        slug = item["id"]
        if not re.fullmatch(r"[a-z0-9]+(?:-[a-z0-9]+)*", slug) or slug in by_id:
            raise ValueError(f"Invalid or repeated ID {slug}")
        if item["family"] not in FAMILIES:
            raise ValueError(f"Unknown family in {slug}: {item['family']}")
        origin = item["origin"]
        if (
            not re.fullmatch(r"[a-zA-Z0-9_./-]+", origin)
            or any(part in ("", ".", "..") for part in origin.split("/"))
        ):
            raise ValueError(f"Expected a safe relative source path for {slug}")
        by_id[slug] = item
    return by_id


def verify_origins(records: dict[str, dict[str, str]], workspace: Path) -> int:
    for item in records.values():
        current = workspace.resolve(strict=True)
        for part in PurePosixPath(item["origin"]).parts:
            current = current / part
            info = current.lstat()
            if stat.S_ISLNK(info.st_mode) or getattr(info, "st_file_attributes", 0) & getattr(stat, "FILE_ATTRIBUTE_REPARSE_POINT", 0):
                raise ValueError(f"Redirected symlink/reparse source for {item['id']}")
    return len(records)


def audit_release_folder(folder: Path, max_asset_mb: float = 50.0) -> list[str]:
    """Audit a release asset folder for symlinks, forbidden secret filenames, and oversized blobs."""
    issues: list[str] = []
    max_bytes = int(max_asset_mb * 1024 * 1024)
    if not folder.is_dir():
        return [f"Release folder does not exist: {folder}"]
    for candidate in sorted(folder.iterdir()):
        if candidate.is_symlink():
            issues.append(f"Symlink disallowed in release bundle: {candidate.name}")
            continue
        if not candidate.is_file():
            issues.append(f"Nested directory disallowed in flat release bundle: {candidate.name}")
            continue
        if candidate.name in FORBIDDEN_ASSET_NAMES or candidate.name.startswith(".env.") or candidate.suffix.lower() in FORBIDDEN_SUFFIXES:
            issues.append(f"Forbidden secret/local file in release bundle: {candidate.name}")
        size = candidate.stat().st_size
        if size > max_bytes:
            issues.append(f"Asset exceeds {max_asset_mb:g} MiB cap: {candidate.name} ({size} bytes)")
    return issues


def generate_receipt(
    folder: Path,
    *,
    repository: str,
    tag: str,
    commit: str,
    max_asset_mb: float = 50.0,
) -> dict:
    """Build a deterministic SHA-256 + byte-count release receipt for a verified asset folder."""
    issues = audit_release_folder(folder, max_asset_mb=max_asset_mb)
    if issues:
        raise ValueError("Release audit failed: " + "; ".join(issues))
    assets = {}
    for candidate in sorted(folder.iterdir()):
        data = candidate.read_bytes()
        assets[candidate.name] = {
            "bytes": len(data),
            "sha256": sha256(data).hexdigest(),
        }
    if not assets:
        raise ValueError("Cannot generate receipt for an empty asset folder")
    return {
        "repository": repository,
        "tag": tag,
        "commit": commit,
        "generated_utc": dt.datetime.now(dt.timezone.utc).isoformat(),
        "assets": assets,
    }


def verify_downloads(receipt: dict, folder: Path) -> int:
    expected = receipt.get("assets") or {}
    if not expected or {p.name for p in folder.iterdir()} != set(expected):
        raise ValueError("Download folder must contain exactly the pinned assets")
    for name, record in expected.items():
        candidate = folder / name
        if candidate.is_symlink() or not candidate.is_file():
            raise ValueError(f"Expected regular file {name}")
        data = candidate.read_bytes()
        if len(data) != record["bytes"] or sha256(data).hexdigest() != record["sha256"]:
            raise ValueError(f"Changed download {name}")
    return len(expected)


def format_brief(item: dict[str, str]) -> str:
    lines = [f"# {item['title']}"]
    for key, label in [
        ("observation", "Observed"),
        ("first_slice", "Build"),
        ("acceptance", "Acceptance test"),
        ("exclude", "Scope limits"),
    ]:
        lines.append(f"\n## {label}\n\n{item[key]}")
    lines.extend([
        "\n## Evidence to collect\n",
        "- [ ] Source revision, exact files, and MIT/Apache redistribution basis",
        "- [ ] Working runnable example and expected failure diagnosis",
        "- [ ] Clean-checkout verification result and documented limits",
        "- [ ] Public release URL and SHA-256 download receipt",
    ])
    return "\n".join(lines)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--catalog", type=Path, default=ROOT / "catalog.example.json")
    parser.add_argument("--receipt", type=Path, default=ROOT / "receipt.example.json")
    actions = parser.add_mutually_exclusive_group()
    actions.add_argument("--family", choices=sorted(FAMILIES))
    actions.add_argument("--brief", metavar="ID")
    actions.add_argument("--workspace", type=Path)
    actions.add_argument("--downloads", type=Path)
    actions.add_argument("--audit-folder", type=Path)
    actions.add_argument("--generate-receipt", type=Path, metavar="ASSET_FOLDER")
    parser.add_argument("--repo", default="your-org/your-project")
    parser.add_argument("--tag", default="v0.1.0")
    parser.add_argument("--commit", default="0000000")
    parser.add_argument("--out", type=Path)
    args = parser.parse_args(argv)

    try:
        if args.audit_folder:
            issues = audit_release_folder(args.audit_folder)
            if issues:
                raise ValueError("; ".join(issues))
            print(f"PASS: Release folder {args.audit_folder} passed security & hygiene audit.")
            return 0
        if args.generate_receipt:
            rec = generate_receipt(args.generate_receipt, repository=args.repo, tag=args.tag, commit=args.commit)
            text = json.dumps(rec, indent=2) + "\n"
            if args.out:
                args.out.write_text(text, encoding="utf-8")
                print(f"Wrote SHA-256 receipt ({len(rec['assets'])} assets) -> {args.out}")
            else:
                print(text)
            return 0

        records = load_catalog(args.catalog)
        if args.workspace:
            count = verify_origins(records, args.workspace)
            print(f"Verified {count} catalog entry paths safely inside {args.workspace}.")
        elif args.downloads:
            receipt = json.loads(args.receipt.read_bytes())
            count = verify_downloads(receipt, args.downloads)
            print(f"Verified {count} files for {receipt['tag']} at {receipt['commit']}.")
        elif args.brief:
            if args.brief not in records:
                raise ValueError(f"Unknown project ID {args.brief}")
            print(format_brief(records[args.brief]))
        else:
            counts = Counter(item["family"] for item in records.values())
            for family, count in sorted(counts.items()):
                print(f"{family}: {count}")
            for item in records.values():
                if not args.family or item["family"] == args.family:
                    print(f"- {item['id']} [{item['family']}] {item['title']}")
        return 0
    except (OSError, ValueError, KeyError, json.JSONDecodeError) as exc:
        print(f"Error: {exc}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    raise SystemExit(main())
