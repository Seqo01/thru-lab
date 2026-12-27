#!/usr/bin/env bash
# Build the pinned WCC with its own runtime, without installing or replacing anything.
set -euo pipefail
dest="$(cd "$(dirname "$0")" && pwd)/vendor"
rev=9e66d65d1a67995bb31cad19f670c67d390ccc20
archive=94001728178fd9c0bfeac24d5cd4ffb709919f8a94adb76c69ff714444495620
tmp=$(mktemp -d)
printf 'Build directory %s\n' "$tmp"
cd "$tmp"
if [ -n "${XCC_ARCHIVE:-}" ]; then
  cp "$XCC_ARCHIVE" xcc.tar.gz
else
  curl --fail --location --proto '=https' --proto-redir '=https' "https://codeload.github.com/tyfkda/xcc/tar.gz/$rev" -o xcc.tar.gz
fi
echo "$archive  xcc.tar.gz" | sha256sum -c -
tar -xzf xcc.tar.gz
cd "xcc-$rev"
make -j3 wcc-gen2
echo '006957a772cb5ee8ab663ffa6927c98f0d5ea22c4ac462c63e58008664a2cbf3  cc.wasm' | sha256sum -c -
for path in cc.wasm include/stdint.h include/stddef.h LICENSE; do
  cmp "$path" "$dest/${path##*/}"
done
echo 'Verified cc.wasm, headers and MIT license against upstream.'
