#!/bin/bash
# usage: optimise.sh <normalised_dir> <out_dir>  - simplify, resize to webp, meshopt
set -e; IN=$1; OUT=$2; export IN OUT
one(){ n=$1; r=$2; t=$3; npx gltf-transform optimize $IN/$n.glb $OUT/$n.glb --compress meshopt --texture-compress webp --texture-size $t --simplify $([ $r = 1 ] && echo false || echo true) --simplify-ratio $r --simplify-error 0.004 --palette false >/dev/null 2>&1 && echo "$n $(stat -c%s $OUT/$n.glb)" || echo "FAIL $n"; }
export -f one
printf '%s\n' "seat 1 1024" "scope 1 1024" "pedestal 1 1024" "panel .5 1024" "rack 1 1024" "hatch 1 1024" "sat 1 1024" "tendril .6 512" "metal_tool_chest .35 512" "clipboard .3 512" "modified_thermos .2 512" "vintage_spacecraft_instrument .4 512" "medical_box .5 512" "korean_fire_extinguisher_01 .3 512" "security_camera_01 .25 512" "portable_cassette_player .25 512" "retro_multimeter .4 512" | xargs -P 3 -I{} bash -c 'one {}'
