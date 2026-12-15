#!/usr/bin/env bash
# Usage: GITHUB_USER=you GITHUB_TOKEN=ghp_xxx ./push.sh foundry
set -euo pipefail
REPO="${1:-foundry}"
curl -sf -X POST -H "Authorization: Bearer $GITHUB_TOKEN" https://api.github.com/user/repos \
  -d "{\"name\":\"$REPO\",\"description\":\"Foundry: multi-agent startup studio\",\"private\":false}" >/dev/null || echo "Repo may already exist, continuing"
git init -q -b main 2>/dev/null || true
git add -A && git commit -qm "Initial commit: Foundry multi-agent studio" || true
git remote remove origin 2>/dev/null || true
git remote add origin "https://$GITHUB_USER:$GITHUB_TOKEN@github.com/$GITHUB_USER/$REPO.git"
git push -u origin main
git remote set-url origin "https://github.com/$GITHUB_USER/$REPO.git"
echo "Pushed: https://github.com/$GITHUB_USER/$REPO"
