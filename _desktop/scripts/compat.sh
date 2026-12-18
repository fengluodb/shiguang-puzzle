#!/bin/bash
# Build authentic V0.4 / V0.5 / V0.6 / V0.7 save producers without touching either checkout.
set -euo pipefail
cd "$(dirname "$0")/.."
export LEGACY_DESKTOP
mkdir -p target
LEGACY_DESKTOP=$(mktemp -d "${RUNNER_TEMP:-$PWD/target}/compat.XXXXXXXX")
function stage_version() {
  local dest="$LEGACY_DESKTOP/$1"
  mkdir -p "$dest"
  git -C .. archive "$2" | tar -xf - -C "$dest"
  node "$dest/_desktop/scripts/prepare.cjs" >/dev/null
}
stage_version 0.4 dfd339b53d82ff3b4f83e07356d70aced196464e
stage_version 0.5 044cdf4c9edc45b19f5fc7b3a1b8e32394dbda6a
stage_version 0.6 54ac7f996a1e14997e6b01582c9d18e450ae9249
stage_version 0.7 948e99aee92616b4d6e84ddd4eeb0634c758ac47
node --test --test-name-pattern="Upgrade V" desktop.test.cjs
