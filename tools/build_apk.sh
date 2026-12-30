#!/bin/bash
# build_apk.sh out.apk   needs: godot 4.5 + templates, KEYSTORE, KEYPASS, KEYALIAS
set -e; cd "$(dirname "$0")/../game"
export GODOT_ANDROID_KEYSTORE_RELEASE_PATH=$KEYSTORE GODOT_ANDROID_KEYSTORE_RELEASE_USER=$KEYALIAS GODOT_ANDROID_KEYSTORE_RELEASE_PASSWORD=$KEYPASS
timeout ${T:-110} godot --headless --path . --export-release Android "$1" 2>&1 | grep -iE "error|warn|fail|sign" | head -20
ls -la "$1"
