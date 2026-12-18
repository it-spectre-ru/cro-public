#!/usr/bin/env bash
set -euo pipefail
umask 022

root=/stas/live
repo=https://github.com/it-spectre-ru/cro-public.git
url=https://vps-66990e80.vps.ovh.net/stas/
smoke=/usr/local/libexec/stas-live/smoke.mjs
export PATH=/stas/runtime/bin:/usr/bin:/bin
export npm_config_cache="$root/npm-cache"

IFS= read -rt 10 sha
[[ "$sha" =~ ^([0-9a-f]{40}|[0-9a-f]{64})$ ]] || exit 2
exec 9>"$root/deploy.lock"
flock -w 30 9

check_head() {
  local head
  head=$(git ls-remote --exit-code "$repo" refs/heads/main)
  if [[ "${head%%$'\t'*}" != "$sha" ]]; then
    echo "Refusing to deploy a commit other than the current main HEAD" >&2
    exit 1
  fi
}

verify() {
  node "$smoke" "$1"
  curl -fsS --max-time 10 "${1}live-preview.svg" | grep -Fq "data-commit=\"$sha\""
}

activate() {
  ln -s "$1" "$work/current"
  mv -Tf "$work/current" "$root/current"
  sudo -n /usr/bin/systemctl restart stas-cro.service
}

check_head
previous=$(readlink "$root/current")
release="$root/releases/$sha"
if [[ "$previous" == "$release" ]]; then
  verify "$url"
  exit 0
fi

work=$(mktemp -d "$root/build.XXXXXXXX")
candidate=
rollback=false
cleanup() {
  if [[ -n "$candidate" ]]; then
    kill "$candidate" 2>/dev/null || true
    wait "$candidate" || true
  fi
  if [[ "$rollback" == true ]]; then
    echo "Restoring $previous" >&2
    activate "$previous"
  fi
  rm -rf "$work"
}
trap cleanup EXIT
trap 'exit 1' HUP INT TERM

git clone --quiet --depth=1 --no-tags --branch main "$repo" "$work/source"
cd "$work/source"
[[ "$(git rev-parse HEAD)" == "$sha" ]]
version=$(node -p "require('./package.json').version")
[[ "$version" =~ ^[0-9]+\.[0-9]+\.[0-9]+([+-][A-Za-z0-9.+-]+)?$ ]]
label="v$version · ${sha:0:8}"
width=$((8 * ${#label} + 20))
cat > public/live-preview.svg <<SVG
<svg xmlns="http://www.w3.org/2000/svg" width="$((width + 120))" height="32" role="img" aria-label="Live preview $label" data-commit="$sha">
  <title>Live preview $label</title>
  <rect width="100%" height="32" rx="6" fill="#192434"/>
  <path fill="#0969da" d="M6 0H120V32H6Q0 32 0 26V6Q0 0 6 0"/>
  <path fill="white" d="M13 10L23 16L13 22Z"/>
  <g fill="white" font-size="13">
    <text x="30" y="21" font-family="Arial,sans-serif" font-weight="bold">Live preview</text>
    <text x="130" y="21" font-family="monospace">$label</text>
  </g>
</svg>
SVG

env -u DATABASE_URL bash deploy/stas-stage/build.sh /stas/
cd .output
env -u DATABASE_URL ALLOW_PGLITE=1 NITRO_HOST=127.0.0.1 NITRO_PORT=18081 NITRO_APP_BASE_URL=/stas/ node server/index.mjs &
candidate=$!
verify http://127.0.0.1:18081/stas/
kill "$candidate"
wait "$candidate" || true
candidate=

check_head
cd "$work/source"
# Deployment and systemd have separate environments. Never skip migrations
# silently when the deployment user lacks access to production credentials.
node --input-type=module -e 'import { requireProductionDatabase } from "./scripts/db-policy.mjs"; requireProductionDatabase(process.env)'
npm run db:migrate
cd "$root"
rm -rf "$release"
mv "$work/source/.output" "$release"
rollback=true
activate "$release"
verify "$url"
rollback=false
echo "Deployed $sha to $url"
find "$root/releases" -mindepth 1 -maxdepth 1 -type d ! -path "$release" ! -path "$previous" -mtime +7 -exec rm -rf -- {} +
