#!/bin/bash
# run_prev.sh sheet ids...
s=$1; shift; cd "$(dirname "$0")"
printf '%s\n' "$@" | xargs -P 4 -I{} sh -c 'python3 preview.py {} 2>&1 | grep -E "verts|Error|line" '
python3 sheet.py $s "$@"
