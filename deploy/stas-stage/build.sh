#!/usr/bin/env bash
set -euo pipefail

export NITRO_PRESET=node-server
export NITRO_APP_BASE_URL="${1:?Supply the preview base path}"
export VITE_AUTH_ENABLED=false

npm ci --ignore-scripts --no-audit --no-fund
npm run typecheck
npm run build
install -m 644 node_modules/@electric-sql/pglite/dist/{pglite.data,pglite.wasm,initdb.wasm} .output/server/_libs/
if [[ "$NITRO_APP_BASE_URL" == "/stas/" ]]; then
  bash deploy/stas-stage/browser.sh
fi
