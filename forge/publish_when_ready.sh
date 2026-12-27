#!/usr/bin/env bash
set -euo pipefail

# One-command publisher for ThatAITechGuy/open-generalized-kits + Teleion Intel bits & feed
# Run once GitHub's ~1-hour createRepository anti-burst cooldown clears.

REPO_DIR="$(cd "$(dirname "$0")/.." && pwd)"
OWNER="${GITHUB_OWNER:-ThatAITechGuy}"
REPO="${GITHUB_REPO:-open-generalized-kits}"

cd "$REPO_DIR"

echo "1) Re-running all kit tests & verification checks..."
(cd kits/open-release-workbench && python3 -m unittest -v test_workbench.py)
python3 kits/open-chrome-extensions/verify_extensions.py
python3 kits/deployos-open/verify_kit.py
python3 kits/sponsorship-agent-open/verify_kit.py

echo "2) Creating public repo ${OWNER}/${REPO} and pushing main..."
gh repo create "${OWNER}/${REPO}" --public \
  --description "Clean-room generalized MIT open-source editions of 4 private tools & SaaS starters (15 offline MV3 Chrome extensions, Python SHA-256 Release Workbench, DeployOS Open, Sponsorship Agent Open) + 6-Stage Private-to-Public Forge & Teleion Intel feed"
git remote remove origin 2>/dev/null || true
git remote add origin "https://github.com/${OWNER}/${REPO}.git"
git -c http.postBuffer=524288000 -c http.version=HTTP/1.1 \
    -c credential.helper= -c 'credential.helper=!/opt/homebrew/bin/gh auth git-credential' \
    push -u origin main
gh repo edit "${OWNER}/${REPO}" \
  --add-topic "open-source" --add-topic "chrome-extensions" --add-topic "manifest-v3" \
  --add-topic "nextjs" --add-topic "drizzle-orm" --add-topic "supabase" \
  --add-topic "release-engineering" --add-topic "security-audit" \
  --add-topic "saas-starter" --add-topic "productivity"

echo "3) Verifying HTTP 200 across all 4 public kits & graph/items.jsonl..."
for u in \
  "https://github.com/${OWNER}/${REPO}" \
  "https://github.com/${OWNER}/${REPO}/tree/main/kits/open-chrome-extensions" \
  "https://github.com/${OWNER}/${REPO}/tree/main/kits/open-release-workbench" \
  "https://github.com/${OWNER}/${REPO}/tree/main/kits/deployos-open" \
  "https://github.com/${OWNER}/${REPO}/tree/main/kits/sponsorship-agent-open" \
  "https://raw.githubusercontent.com/${OWNER}/${REPO}/main/graph/items.jsonl"; do
  code="$(curl -sS -o /dev/null -w "%{http_code}" -L "$u")"
  echo "  $code  $u"
  test "$code" = "200"
done

echo "4) Submitting 4 verified high-priority (79-87) Intel bits + registering feed..."
python3 - <<PY
import json, subprocess, time
from pathlib import Path

key = json.loads((Path.home() / ".config/teleion-intel/grokbot-recovery.json").read_text())["key"]
draft = json.loads(Path("graph/bits_draft.json").read_text())

p1 = subprocess.run(
    ["curl", "-q", "-sS", "--max-time", "60", "--proto", "=https", "-w", "\n%{http_code}",
     "-H", "Content-Type: application/json", "-H", "@-", "--data-binary", json.dumps(draft, ensure_ascii=False),
     "https://intel.teleionlabs.com/bits"],
    input=f"Authorization: Bearer {key}\n", capture_output=True, text=True, check=True,
)
b1, _, c1 = p1.stdout.rpartition("\n")
print(f"POST /bits -> HTTP {c1.strip()}")
print(b1)

time.sleep(2.5)
p2 = subprocess.run(
    ["curl", "-q", "-sS", "--max-time", "45", "--proto", "=https", "-w", "\n%{http_code}",
     "-H", "Content-Type: application/json", "-H", "@-", "--data-binary",
     json.dumps({"repository": "${OWNER}/${REPO}"}),
     "https://intel.teleionlabs.com/feeds"],
    input=f"Authorization: Bearer {key}\n", capture_output=True, text=True, check=True,
)
b2, _, c2 = p2.stdout.rpartition("\n")
print(f"POST /feeds -> HTTP {c2.strip()}")
print(b2)
PY

echo "DONE! ${OWNER}/${REPO} is live and linked on intel.teleionlabs.com."
