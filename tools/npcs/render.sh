#!/usr/bin/env bash
# Run from the repository root with Blender 5.2.6 and an authenticated Colab CLI.
set -euo pipefail
work=${1:-test-results/npcs-studio}
mkdir -p "$work/final"
node tools/npcs/paint.mjs "$work"
"${BLENDER:-blender}" -b --factory-startup --python-exit-code 1 -P tools/npcs/build.py -- "$work"
session="npcs-art-$(date +%s)"
colab new -s "$session" --gpu L4
trap 'colab stop -s "$session"; colab sessions' EXIT
colab upload -s "$session" "$work/npcs.blend" /content/npcs.blend
colab upload -s "$session" tools/village/bake.py /content/bake.py
colab upload -s "$session" tools/npcs/studio.py /content/studio.py
colab exec -s "$session" --timeout 0 -f tools/npcs/colab.py
colab download -s "$session" /content/npcs.zip "$work/npcs.zip"
unzip -o "$work/npcs.zip" -d "$work/final"
