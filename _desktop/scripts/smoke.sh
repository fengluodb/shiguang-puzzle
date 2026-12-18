#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
cargo build --locked --release --features smoke-test
export SHIGUANG_TEST_DIR
SHIGUANG_TEST_DIR=$(mktemp -d "$PWD/target/sample.XXXXXXXX")
./target/release/shiguang-puzzle
./target/release/shiguang-puzzle
