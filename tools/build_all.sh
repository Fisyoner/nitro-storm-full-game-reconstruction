#!/bin/bash
cd "$(dirname "$0")"; python3 -c "from cast import CAST;print(*CAST,sep=chr(10))" | xargs -P 3 -n 4 python3 build_chars.py 2>&1 | grep -E "^OK|Error|line "
