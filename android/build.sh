#!/usr/bin/env bash
# Standalone Linux build with Android SDK 35. No Gradle cache needed.
set -euo pipefail
cd "$(dirname "$0")"
: "${ANDROID_HOME:?Set ANDROID_HOME to the Android SDK root}"
tools="$ANDROID_HOME/build-tools/35.0.0"
platform="$ANDROID_HOME/platforms/android-35/android.jar"
src="$PWD/app/src/main"
out="${OUT_DIR:-$PWD/build-apk}"
mkdir -p "$out"
tmp="$(mktemp -d)"
trap 'rm -rf "$tmp"' EXIT
mkdir -p "$tmp/classes" "$tmp/dex"
"$tools/aapt2" compile --dir "$src/res" -o "$tmp/res.zip"
# AGP supplies its namespace from build.gradle. The standalone linker needs it here.
sed 's/ android:versionName=/ package="ru.badgerbrowser.mobile" android:versionName=/' "$src/AndroidManifest.xml" >"$tmp/AndroidManifest.xml"
"$tools/aapt2" link -I "$platform" --manifest "$tmp/AndroidManifest.xml" -A "$src/assets" --min-sdk-version 29 --target-sdk-version 35 --java "$tmp/src" -o "$tmp/base.apk" "$tmp/res.zip"
find "$src/java" "$tmp/src" -name '*.java' -print0 | xargs -0 java -m jdk.compiler/com.sun.tools.javac.Main -source 8 -target 8 -Xlint:-options -bootclasspath "$platform:$tools/core-lambda-stubs.jar" -encoding UTF-8 -d "$tmp/classes"
find "$tmp/classes" -name '*.class' -print0 | xargs -0 "$tools/d8" --release --min-api 29 --lib "$platform" --output "$tmp/dex"
(cd "$tmp/dex" && zip -q -0 ../base.apk classes*.dex)
"$tools/zipalign" -f -p 4 "$tmp/base.apk" "$tmp/aligned.apk"
if [[ -n "${BB_KEYSTORE:-}" ]];then
    : "${BB_PASSWORD_FILE:?Specify BB_PASSWORD_FILE for signing}"
    target="$out/BadgerBrowser-1.0-Android.apk"
    "$tools/apksigner" sign --ks "$BB_KEYSTORE" --ks-key-alias "${BB_ALIAS:-badger}" --ks-pass "file:$BB_PASSWORD_FILE" --v4-signing-enabled false --out "$target" "$tmp/aligned.apk"
    "$tools/apksigner" verify --verbose --print-certs "$target"
    "$tools/zipalign" -c 4 "$target"
else
    cp "$tmp/aligned.apk" "$out/unsigned.apk"
    echo "Unsigned package. Use your own app signing key before installation."
fi

