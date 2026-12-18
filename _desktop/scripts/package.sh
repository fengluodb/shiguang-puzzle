#!/bin/bash
# Run on macOS with Node.js, Rust, the Command Line Tools and dmgbuild.
set -euo pipefail
cd "$(dirname "$0")/.."
[[ "$(uname -s)" == Darwin ]]
export MACOSX_DEPLOYMENT_TARGET=13.0
version=$(plutil -extract CFBundleShortVersionString raw Info.plist)
[[ "$version" == "$(node -p "require('./tauri.conf.json').version")" ]]
[[ "$version" == "$(cargo metadata --locked --format-version 1 --no-deps | node -pe "JSON.parse(require('fs').readFileSync(0)).packages[0].version")" ]]
if [[ "${GITHUB_REF:-}" == refs/tags/* ]]; then
  [[ "$GITHUB_REF" == "refs/tags/desktop-v$version" ]] || { echo "Expected desktop-v$version"; exit 1; }
fi
cargo build --locked --release
arch=$(uname -m)
app="dist/拾光拼图.app"
dmg="dist/Shiguang-Puzzle-$version-macOS-$arch.dmg"
stage=$(mktemp -d target/package.XXXXXXXX)
bundle="$stage/拾光拼图.app"
assets="$bundle/Contents/Resources"
iconset="$stage/AppIcon.iconset"
mkdir -p "$assets" "$bundle/Contents/MacOS" "$iconset" dist
for points in 16 32 128 256 512; do
  for density in 1 2; do
    suffix=""
    if [ "$density" = 2 ]; then suffix="@2x"; fi
    sips -Z "$((points*density))" icons/icon.png --out "$iconset/icon_${points}x${points}${suffix}.png" >/dev/null
  done
done
iconutil -c icns "$iconset" -o "$assets/AppIcon.icns"
cp Info.plist "$bundle/Contents/Info.plist"
cp target/release/shiguang-puzzle "$bundle/Contents/MacOS/"
plutil -lint "$bundle/Contents/Info.plist"
codesign --force --sign - --timestamp=none "$bundle"
codesign --verify --deep --strict "$bundle"
if [[ -e "$app" ]]; then mv "$app" "$stage/previous.app"; fi
mv "$bundle" "$app"
if [[ -e "$dmg" ]]; then mv "$dmg" "$stage/previous.dmg"; fi
"${DMGBUILD:-dmgbuild}" -s scripts/dmg.py "拾光拼图" "$dmg"
hdiutil verify "$dmg"
(cd dist && shasum -a 256 "$(basename "$dmg")" | tee "$(basename "$dmg").sha256")
