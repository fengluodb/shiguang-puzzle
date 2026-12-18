#!/bin/bash
# Check exactly what a player would drag from the mounted installer.
set -euo pipefail
cd "$(dirname "$0")/../dist"
version=$(plutil -extract CFBundleShortVersionString raw ../Info.plist)
dmg="Shiguang-Puzzle-$version-macOS-$(uname -m).dmg"
test "$(stat -f %z "$dmg")" -lt 50000000
shasum -a 256 -c "$dmg.sha256"
mount=$(mktemp -d /private/tmp/shiguang-check.XXXXXXXX)
hdiutil attach -readonly -nobrowse -noautoopen -mountpoint "$mount" "$dmg"
trap 'hdiutil detach "$mount" && { test ! -d "$mount" || rmdir "$mount"; }' EXIT
test "$(readlink "$mount/Applications")" = "/Applications"
app="$mount/拾光拼图.app"
codesign --verify --deep --strict "$app"
test "$(plutil -extract LSMinimumSystemVersion raw "$app/Contents/Info.plist")" = "13.0"
test "$(lipo -archs "$app/Contents/MacOS/shiguang-puzzle")" = "$(uname -m)"
test "$(plutil -extract CFBundleVersion raw "$app/Contents/Info.plist")" = "$(plutil -extract CFBundleVersion raw ../Info.plist)"
test "$(plutil -extract CFBundleShortVersionString raw "$app/Contents/Info.plist")" = "$version"
test "$(plutil -extract CFBundleIdentifier raw "$app/Contents/Info.plist")" = com.fengluodb.shiguang-puzzle
cmp "$app/Contents/MacOS/shiguang-puzzle" "拾光拼图.app/Contents/MacOS/shiguang-puzzle"
test -z "$(find "$mount" \( -name '*.sqlite3*' -o -name progress.json -o -name photo.b64 \) -print)"
