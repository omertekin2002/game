#!/bin/bash
set -euo pipefail
src=$(realpath "$(dirname "$0")")
work=${1:-"$HOME/starseed-art/work/home-folk"}
mkdir -p "$work"
node "$src/../../npcs/paint.mjs" "$work"
node "$src/paint.mjs" "$work"
"$HOME/starseed-art/heavy.sh" "${BLENDER:-blender}" -b --factory-startup --python-exit-code 1 -P "$src/build.py" -- "$work" --draft
node "$src/pack.mjs" "$work/folk.glb"
