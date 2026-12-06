# Parity for Android

A thin wrapper: one `WebView` showing the repository's `index.html`, which is copied into the app at build time. The app asks for no permissions, so it works offline from the first launch and has nothing to declare in Play's data-safety form.

- Package: `io.github.jerrychen97.parity` (permanent once uploaded to Play — change it in `app/build.gradle` before the first upload if you want another)
- Android 8.0+ (`minSdk 26`), targets Android 16 (`targetSdk 36`)

## Build

The **Android** workflow builds on every `v*` tag, on demand from the Actions tab, and on pull requests that touch the app. Once the signing secrets below exist it produces

- `parity-<version>.apk` — installs straight onto a phone (allow "install unknown apps"), no Play needed
- `parity-<version>.aab` — the bundle to upload to Google Play

A `v*` tag also publishes both as a GitHub release. Without the secrets only an `app-debug.apk` artifact is built.

Locally, with the Android SDK and Gradle 8.13+: `gradle -p android assembleDebug`.

## One-time setup for Play

1. Make an upload key and keep the file and passwords somewhere safe:

   ```
   keytool -genkeypair -v -keystore upload.jks -alias upload -keyalg RSA -keysize 2048 -validity 10000
   base64 -w0 upload.jks
   ```

2. In the repository's Settings → Secrets and variables → Actions, add `KEYSTORE_BASE64` (the base64 output), `KEYSTORE_PASSWORD`, `KEY_ALIAS` (`upload`) and `KEY_PASSWORD`.
3. Push a tag such as `v1.0` and download `parity-1.0.aab` from the release.
4. In Play Console: create the app (App, Free), accept Play App Signing, and upload the bundle to **Internal testing**. Add your own Google account as a tester and install from the opt-in link — this needs no review of a production release.
5. Before any wider release, fill in the store listing from [`../store`](../store), the content rating, target audience (not aimed at children), ads (none), and data safety (no data collected or shared). Privacy policy URL: <https://jerrychen97.github.io/parity/privacy.html>.

Each workflow run uses its run number as `versionCode`, so later uploads are always newer.
