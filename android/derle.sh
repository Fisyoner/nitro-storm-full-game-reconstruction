#!/bin/bash
# Builds the APK without Gradle or the Android SDK. Needs Node, a JDK and (Debian/Ubuntu): apt install aapt apksigner zipalign dalvik-exchange
# Updates install over an older version only when signed with the same key: keep android/anahtar.jks (not in git).
set -euo pipefail; cd "$(dirname "$0")/.."
B=${BUILD_DIR:-android/build}; KEY=${ANDROID_KEYSTORE:-android/anahtar.jks}; PASS=${ANDROID_KEYPASS:-anadolu-surus}; FW=$B/framework.jar; V=14-robolectric-10818077
rm -rf "${B:?}/classes" "${B:?}/assets"; mkdir -p "$B/classes" "$B/assets/oyun"
[ -s "$FW" ] || curl -fsS -o "$FW" "https://repo1.maven.org/maven2/org/robolectric/android-all/$V/android-all-$V.jar"
npx vite build --logLevel error; cp -r dist/. "$B/assets/oyun/"
javac -nowarn -encoding UTF-8 --release 8 -cp "$FW" -d "$B/classes" android/java/tr/anadolusurus/oyun/*.java
(cd "$B/classes" && dalvik-exchange --dex --min-sdk-version=26 --output=../classes.dex .)
aapt2 compile --dir android/res -o "$B/res.zip"
# everything is stored uncompressed: the server seeks inside the archives
aapt2 link -I "$FW" --manifest android/AndroidManifest.xml -A "$B/assets" -0 "" --min-sdk-version 26 --target-sdk-version 34 -o "$B/unsigned.apk" "$B/res.zip"
(cd "$B" && zip -qj unsigned.apk classes.dex); zipalign -f 4 "$B/unsigned.apk" "$B/aligned.apk"
[ -f "$KEY" ] || keytool -genkeypair -keystore "$KEY" -storepass "$PASS" -alias oyun -keyalg RSA -keysize 2048 -validity 12000 -dname "CN=Anadolu Surus"
apksigner sign --ks "$KEY" --ks-pass "pass:$PASS" --min-sdk-version 26 --out "$B/anadolu-surus.apk" "$B/aligned.apk"; ls -la "$B/anadolu-surus.apk"
