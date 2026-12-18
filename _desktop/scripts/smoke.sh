#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
cargo build --locked --release --features smoke-test
export SHIGUANG_TEST_DIR
SHIGUANG_TEST_DIR=$(mktemp -d "$PWD/target/sample.XXXXXXXX")
./target/release/shiguang-puzzle
./target/release/shiguang-puzzle
# The native frame command should write a real PNG in the isolated library.
exported=$(find "$SHIGUANG_TEST_DIR" -name '拾光相框画-*.png' -type f -print -quit)
test -n "$exported"
sips -g pixelWidth "$exported" | grep -q 'pixelWidth: 3412'
