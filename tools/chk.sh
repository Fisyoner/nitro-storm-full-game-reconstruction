#!/bin/bash
# parse-check every script (4 at a time)
cd "$(dirname "$0")/../game"; GD=${GODOT:-godot}
ls scripts/*.gd test/*.gd | xargs -P4 -I{} sh -c 'timeout 40 '$GD' --headless --path . --check-only -s {} 2>&1 | grep -A1 -E "Parse Error|Compile Error" | grep -vE "^--" | paste - - | grep -vE "not found: (Snd|Game)|depended" | cut -c1-230 | sort -u'
