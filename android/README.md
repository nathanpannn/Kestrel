# Kestrel Motorsport for Android

The APK embeds the mobile game in a fullscreen, hardware-accelerated WebView. The activity requests sensorLandscape so the phone can turn either way in landscape. Its local HTTPS origin serves only files in the packaged game. There is no network permission or local server. The app uses Android's WebView for WebGL 2, ES modules, gzip decompression and origin storage. Keep Android System WebView up to date.

## Build on Windows

Use PowerShell 7.3 or later, a JDK supporting Java 11 compilation (tested with JDK 22), Android SDK Platform 36 and Android SDK Build Tools 36.0.0. Set `ANDROID_HOME` and `JAVA_HOME` or pass `-SdkRoot` and `-JdkRoot`. The prebuilt web assets in `docs/` are included. No Android Studio project, external server or Node installation is needed to build the APK.

For a new development signing identity, run the following from the repository root on Windows.

```powershell
pwsh -File android/Build-Android.ps1 -CreateSigningKey
```

For subsequent builds from the same account, use the existing key.

```powershell
pwsh -File android/Build-Android.ps1
```

The script compiles resources and Java, creates DEX bytecode, packages assets, aligns the archive and signs it. The verified APK is written to `dist/`. The app ID is `io.github.nathanpannn.kestrel`. Run `python packaging/release.py --set-version X.Y.Z` from the repository root before building a new release. This also sets the Android version code.

The default key directory is `$HOME\.android\kestrel`. The PKCS#12 key and Windows DPAPI-protected password stay outside this repository. Keep a secure backup of the signing key and a recoverable copy of its password. The DPAPI file depends on the original Windows account. A newly generated key cannot update an app signed with a different key.

## Signing an unsigned build

Build the offline game without any signing credentials using the following command.

```powershell
pwsh -File android/Build-Android.ps1 -Unsigned
```

The output filename ends in `-Android-unsigned.apk`. It is aligned for signing and cannot be installed yet. Give the owner this file and its SHA-256 over a trusted channel. The owner should review the corresponding source, verify the hash, and place the APK in `dist/` on the original signing machine. Use the existing Windows signing account and key directory.

```powershell
pwsh -File android/Build-Android.ps1 -SignExisting dist/Kestrel-v1.6.0-Android-unsigned.apk
python packaging/release.py --verify dist --aapt "$env:ANDROID_HOME/build-tools/36.0.0/aapt2.exe"
```

The signing step checks the package ID, version, alignment and signing certificate. The final verification also requires the Windows and web ZIPs. The v1.5.0 certificate SHA-256 is `ebbe82174d733b3dec3b61edabe6cc2fbe8c8d26c20b2106898a997a6d01a5d5`. Keep the keystore and DPAPI file on the signing machine. Test an in-place upgrade from v1.5.0 and verify that records and medals are preserved.

## Smoke test

Install on a suitable Android device. Disable network access and start a new drive on each circuit. Check simultaneous steering and gas, both landscape orientations, lap timing and the graphics selector. Back pauses a drive. A second Back returns to the garage. Switching apps during a drive should return to a paused game. The FPS counter measures the device's actual rendering speed.
