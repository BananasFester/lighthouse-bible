#!/usr/bin/env bash
# Optional. Copies the app's fonts (Fraunces, Lora, Nunito) into test/fonts/ so test/visual.py
# can render them where Google Fonts is blocked, as in some sandboxes. Not needed on a normal network.
set -euo pipefail
cd "$(dirname "$0")"
tmp=$(mktemp -d)
for pkg in @fontsource-variable/fraunces@5.3.0 @fontsource-variable/lora@5.3.0 @fontsource-variable/nunito@5.3.0; do
  (cd "$tmp" && npm pack "$pkg" --silent >/dev/null)
done
for f in "$tmp"/*.tgz; do
  d="$tmp/$(basename "$f" .tgz)"; mkdir -p "$d"; tar -xzf "$f" -C "$d"
done
mkdir -p fonts
for name in fraunces-latin-full-normal fraunces-latin-full-italic lora-latin-wght-normal lora-latin-wght-italic nunito-latin-wght-normal; do
  cp "$tmp"/*/package/files/"$name".woff2 fonts/
done
rm -rf "$tmp"
echo "Fonts saved to test/fonts/"
