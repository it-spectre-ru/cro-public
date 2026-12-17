#!/bin/sh
set -eu
base=$(dirname "$0")
# Only the DevTools pipe crosses the boundary. The server fetches validated assets.
ulimit -c 0
ulimit -t 25
exec /usr/bin/bwrap --unshare-all --die-with-parent --new-session --clearenv \
  --ro-bind /usr/lib /usr/lib --symlink usr/lib /lib --ro-bind /usr/lib64 /usr/lib64 --symlink usr/lib64 /lib64 \
  --ro-bind "$base/chrome" /chrome --ro-bind "$base/runtime" /runtime \
  --dev /dev --proc /proc --tmpfs /tmp --chdir /tmp \
  --setenv HOME /tmp --setenv LANG C.UTF-8 --setenv FONTCONFIG_FILE /runtime/fonts.conf \
  --setenv LD_LIBRARY_PATH /runtime/usr/lib/x86_64-linux-gnu \
  /chrome/chrome-headless-shell "$@"
