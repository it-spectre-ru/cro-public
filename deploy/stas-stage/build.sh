#!/usr/bin/env bash
set -euo pipefail

export NITRO_PRESET=node-server
export NITRO_APP_BASE_URL="${1:?Supply the preview base path}"
export VITE_AUTH_ENABLED=false

npm ci --ignore-scripts --no-audit --no-fund
npm run typecheck
node --experimental-transform-types --experimental-test-module-mocks --test --test-concurrency=1 \
  src/server/ai/{llm,pipeline,metrics}.test.ts src/server/reports/{audits,assessment}.test.ts
node --test scripts/audit-baseline.test.mjs
started=$SECONDS
npm run build
echo "Build duration: $((SECONDS - started))s"
find .output/public -name '*.js' -printf '%s\n' | awk '{sum += $1} END {print "Client JS bytes:", sum}'
if [[ "$NITRO_APP_BASE_URL" == "/stas/" ]]; then
  bash deploy/stas-stage/browser.sh
fi
