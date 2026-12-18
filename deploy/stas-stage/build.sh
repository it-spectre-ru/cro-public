#!/usr/bin/env bash
set -euo pipefail

export NITRO_PRESET=node-server
export NITRO_APP_BASE_URL="${1:?Supply the preview base path}"
export VITE_AUTH_ENABLED=false

npm ci --ignore-scripts --no-audit --no-fund
npm run typecheck
npm run build
if [[ "$NITRO_APP_BASE_URL" == "/stas/" ]]; then
  # Production enters through the PostgreSQL preflight. Only the isolated
  # pre-activation smoke test can launch the underlying Nitro entry directly.
  mv .output/server/index.mjs .output/server/runtime.mjs
  install -m 644 deploy/stas-live/start.mjs .output/server/index.mjs
  bash deploy/stas-stage/browser.sh
fi
