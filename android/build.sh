#!/usr/bin/env bash
# Builds out/SubjectZeroTwo.apk. Ubuntu: apt install aapt apksigner zipalign dalvik-exchange libandroid-23-java, plus a JDK.
# Signs with $KEYSTORE (default android/release.keystore, password $KEYPASS). Keep that file: updates must use the same key.
set -euo pipefail; cd "$(dirname "$0")/.."; B=android/build; JAR=${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}; KS=${KEYSTORE:-android/release.keystore}; PASS=${KEYPASS:-subjectzerotwo}
rm -rf $B; mkdir -p $B/{classes,gen,assets/www} out; npx vite build; cp -r dist/. $B/assets/www; find $B/assets -name '*.woff' -delete
cp -r android/res $B/res; node android/icon.mjs $B/res
aapt package -f -m -M android/AndroidManifest.xml -S $B/res -A $B/assets -I "$JAR" -J $B/gen -F $B/raw.apk -0 glb -0 webp -0 woff2 -0 arsc -0 mp3 -0 bin
javac -nowarn -source 8 -target 8 -bootclasspath "$JAR" -d $B/classes $(find android/src $B/gen -name '*.java')
dalvik-exchange --dex --min-sdk-version=24 --output=$B/classes.dex $B/classes; (cd $B && aapt add raw.apk classes.dex >/dev/null)
zipalign -f 4 $B/raw.apk $B/aligned.apk
[ -f "$KS" ] || keytool -genkeypair -keystore "$KS" -storepass "$PASS" -alias game -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Subject Zero-Two"
apksigner sign --ks "$KS" --ks-pass "pass:$PASS" --min-sdk-version 24 --out out/SubjectZeroTwo.apk $B/aligned.apk; apksigner verify --verbose out/SubjectZeroTwo.apk | head -5; ls -la out/SubjectZeroTwo.apk
