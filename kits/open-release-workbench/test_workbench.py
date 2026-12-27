#!/usr/bin/env python3
"""Expanded unit tests for Open Release Workbench (catalog, SHA-256 receipts, security audit)."""
import json
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from workbench import (
    ROOT,
    audit_release_folder,
    format_brief,
    generate_receipt,
    load_catalog,
    verify_downloads,
    verify_origins,
)


class OpenReleaseWorkbenchTests(unittest.TestCase):
    def test_sample_catalog_loads_cleanly(self):
        records = load_catalog(ROOT / "catalog.example.json")
        self.assertGreaterEqual(len(records), 3)
        first = next(iter(records.values()))
        self.assertIn("## Acceptance test", format_brief(first))

    def test_duplicate_and_escaping_path_rejected(self):
        first = next(iter(load_catalog(ROOT / "catalog.example.json").values()))
        with TemporaryDirectory() as tmp:
            file = Path(tmp) / "catalog.json"
            for records in ([first, first], [dict(first, origin="../outside")]):
                file.write_text(json.dumps(records), encoding="utf-8")
                with self.assertRaises(ValueError):
                    load_catalog(file)

    def test_generate_and_verify_receipt_roundtrip(self):
        with TemporaryDirectory() as tmp:
            folder = Path(tmp)
            (folder / "kit-v1.0.0.tar.gz").write_bytes(b"hello release bundle")
            (folder / "CHECKSUMS.txt").write_bytes(b"sha256sum")
            receipt = generate_receipt(folder, repository="example/kit", tag="v1.0.0", commit="abc1234")
            self.assertEqual(len(receipt["assets"]), 2)
            self.assertEqual(verify_downloads(receipt, folder), 2)

            # Mutating one byte must fail SHA-256 check
            (folder / "kit-v1.0.0.tar.gz").write_bytes(b"hello release bundlX")
            with self.assertRaisesRegex(ValueError, "Changed download"):
                verify_downloads(receipt, folder)

    def test_extra_asset_and_security_audit(self):
        with TemporaryDirectory() as tmp:
            folder = Path(tmp)
            (folder / "sample.bin").write_bytes(b"abc")
            receipt = generate_receipt(folder, repository="example/kit", tag="v0.1.0", commit="def5678")
            (folder / "extra.bin").write_bytes(b"extra")
            with self.assertRaisesRegex(ValueError, "exactly"):
                verify_downloads(receipt, folder)

            # Security audit catches forbidden secret files and symlinks
            (folder / ".env").write_text("SECRET=1", encoding="utf-8")
            (folder / "link.bin").symlink_to(folder / "sample.bin")
            issues = audit_release_folder(folder)
            self.assertTrue(any("Forbidden" in i for i in issues))
            self.assertTrue(any("Symlink" in i for i in issues))

    def test_verify_origins_blocks_symlink_escape(self):
        with TemporaryDirectory() as tmp:
            ws = Path(tmp)
            real = ws / "real.py"
            real.write_text("print(1)", encoding="utf-8")
            (ws / "tools").mkdir()
            (ws / "tools" / "link.py").symlink_to(real)
            records = {
                "demo": {
                    "id": "demo", "title": "Demo", "family": "tool", "origin": "tools/link.py",
                    "observation": "o", "first_slice": "f", "acceptance": "a", "exclude": "e",
                }
            }
            with self.assertRaisesRegex(ValueError, "Redirected"):
                verify_origins(records, ws)


if __name__ == "__main__":
    unittest.main()
