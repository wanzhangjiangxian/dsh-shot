#!/bin/bash
# Build the native companion.
#
#   bash helpers/build.sh
#
# Output: helpers/bin/dsh-shot-helper
#
# It builds for this Mac's architecture and also tries the other one; when the
# cross-architecture Swift runtime is missing (the usual case on Apple Silicon
# without an Intel SDK) that slice is skipped and the binary stays single-arch.
# Run the script on an Intel Mac to get an x86_64 build.
#
# The plugin spawns this binary on load. Rebuild after editing main.swift, then
# disable/re-enable the plugin (or restart DSH) so the host picks up the new one.
set -euo pipefail
cd "$(dirname "$0")"

SDK="$(xcrun --show-sdk-path)"
MIN="11.0"
OUT="bin/dsh-shot-helper"
HOST_ARCH="$(uname -m)"

# Keep every temporary artifact inside the package: a sandboxed shell cannot
# write to the shared /var/folders temp area, and Swift's module cache does so
# by default.
WORK="$(cd .. && pwd)/.build/toolchain"
mkdir -p "$WORK/tmp" "$WORK/modulecache"
tmpdir="$WORK/out"
rm -rf "$tmpdir"; mkdir -p "$tmpdir"
trap 'rm -rf "$tmpdir"' EXIT

build_one() {
  local target="$1" out="$2"
  TMPDIR="$WORK/tmp" CLANG_MODULE_CACHE_PATH="$WORK/modulecache" \
  swiftc -O -sdk "$SDK" -target "${target}-apple-macos${MIN}" \
    -module-cache-path "$WORK/modulecache" \
    -o "$out" main.swift -framework Cocoa -framework Carbon
}

built=()
for arch in arm64 x86_64; do
  echo "building ${arch}…"
  if build_one "$arch" "$tmpdir/$arch" >/dev/null 2>"$tmpdir/$arch.err"; then
    built+=("$tmpdir/$arch")
    echo "  ok"
  else
    if [ "$arch" = "$HOST_ARCH" ] || { [ "$HOST_ARCH" = "arm64" ] && [ "$arch" = "x86_64" ]; }; then
      echo "  skipped (cross-architecture Swift runtime unavailable)"
    else
      echo "  FAILED:"
      sed -n '1,6p' "$tmpdir/$arch.err"
      exit 1
    fi
  fi
done

[ ${#built[@]} -gt 0 ] || { echo "no slice built"; exit 1; }

mkdir -p bin
if [ ${#built[@]} -eq 1 ]; then
  cp "${built[0]}" "$OUT"
else
  lipo -create "${built[@]}" -output "$OUT"
fi
chmod +x "$OUT"
codesign --force --sign - "$OUT" 2>/dev/null || true

echo "built: $OUT"
lipo -archs "$OUT"
