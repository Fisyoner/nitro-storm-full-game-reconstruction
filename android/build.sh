#!/bin/bash
# Builds the APK without Android Studio. Needs a JDK plus the Ubuntu packages aapt, apksigner, zipalign and dalvik-exchange, and an
# android.jar for API 33 or later (the SDK's own, or org.robolectric:android-all from Maven Central).
# usage: ANDROID_JAR=… KEYSTORE=… KEYPASS=… android/build.sh out.apk     (run npm run build first)
set -euo pipefail
cd "$(dirname "$0")"; OUT=$(realpath -m "$1"); W=$(mktemp -d); trap 'rm -rf "$W"' EXIT
VERSION=$(node -p "require('../package.json').version"); CODE=$(node -p "require('../package.json').version.split('.').reduce((a,n)=>a*100+ +n,0)")
mkdir -p "$W"/{gen,cls,assets}; cp -r ../dist "$W/assets/game"
aapt2 compile --dir res -o "$W/res.zip"
aapt2 link -o "$W/base.apk" -I "$ANDROID_JAR" --manifest AndroidManifest.xml --java "$W/gen" -A "$W/assets" --min-sdk-version 26 --target-sdk-version 34 \
  --version-code "$CODE" --version-name "$VERSION" -0 webp -0 mp3 -0 glb -0 woff2 "$W/res.zip"
javac -nowarn --release 8 -classpath "$ANDROID_JAR" -d "$W/cls" $(find src "$W/gen" -name '*.java')
dalvik-exchange --dex --min-sdk-version=26 --output="$W/classes.dex" "$W/cls"
(cd "$W" && zip -qj base.apk classes.dex)
zipalign -f -p 4 "$W/base.apk" "$W/aligned.apk"
apksigner sign --ks "$KEYSTORE" --ks-pass env:KEYPASS --out "$OUT" "$W/aligned.apk"
rm -f "$OUT.idsig"; apksigner verify --min-sdk-version 26 "$OUT"; ls -lh "$OUT"
