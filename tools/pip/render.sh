#!/usr/bin/env bash
# Run from the repository root with an authenticated Colab CLI.
set -euo pipefail
work=${1:-test-results/pip-studio}
test -f "$work/pip.blend"
mkdir -p "$work/final"
session="pip-art-$(date +%s)"
colab new -s "$session" --gpu L4
trap 'colab stop -s "$session"; colab sessions' EXIT
colab upload -s "$session" "$work/pip.blend" /content/pip.blend
colab upload -s "$session" tools/village/bake.py /content/bake.py
colab upload -s "$session" tools/pip/studio.py /content/studio.py
colab exec -s "$session" --timeout 0 -f tools/village/colab.py
colab download -s "$session" /content/pip.zip "$work/pip.zip"
unzip -o "$work/pip.zip" -d "$work/final"
