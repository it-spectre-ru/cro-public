#!/usr/bin/env bash
# Package the pinned Playwright runtime outside the public directory on Ubuntu.
set -euo pipefail
command -v bwrap >/dev/null
dest="$(realpath -m "${1:-.output/browser}")"
mkdir -p "$dest/node_modules"
cp -R node_modules/playwright-core "$dest/node_modules/"
export PLAYWRIGHT_BROWSERS_PATH="${PLAYWRIGHT_BROWSERS_PATH:-$PWD/.audit-browsers}"
node node_modules/playwright-core/cli.js install chromium --only-shell
cp -R "$PLAYWRIGHT_BROWSERS_PATH"/chromium_headless_shell-*/chrome-headless-shell-linux64 "$dest/chrome"
install -m 755 deploy/stas-stage/isolated-chrome.sh "$dest/launch"
cd "$dest"
mkdir -p packages
cd packages
apt-get download fonts-liberation libatk1.0-0t64 libatk-bridge2.0-0t64 libxcomposite1 \
  libxdamage1 libxfixes3 libxrandr2 libgbm1 libasound2t64 libatspi2.0-0t64 \
  libxrender1 libdrm2 libxi6 libxres1
for pkg in *.deb; do dpkg-deb -x "$pkg" ../runtime; done
cd ..
cat > runtime/fonts.conf <<'XML'
<fontconfig>
  <dir>/runtime/usr/share/fonts</dir><cachedir>/tmp/fonts</cachedir>
  <alias><family>sans-serif</family><prefer><family>Liberation Sans</family></prefer></alias>
  <alias><family>serif</family><prefer><family>Liberation Serif</family></prefer></alias>
  <alias><family>monospace</family><prefer><family>Liberation Mono</family></prefer></alias>
</fontconfig>
XML
./launch --version
