# SkyDive — Lightweight Android APK Wrapper

This `/android` module wraps **SkyDive** into a fast, hardware-accelerated Android launcher APK with:
- `HOME` launcher intent filter (set SkyDive as your default Android launcher)
- `QUERY_ALL_PACKAGES` for real installed app and Google app discovery
- `NativeLauncher` Kotlin bridge (`launchPackage`, `listInstalledApps`, `listGoogleApps`, `dial`, `composeSms`, `vibrate`, system settings links)
- Minimal `AccessibilityService` and `NotificationListenerService` declarations
- `WebViewAssetLoader` serving local `assets/www/` cleanly at `https://appassets.androidplatform.net/`
- R8 minification and resource shrinking for fast cold start and compact APK size

## Download the APK via GitHub Actions
Push this repository to GitHub. Every push to `main` (or manual run under **Actions > Build SkyDive APK**) automatically compiles and uploads **`skydive-apk`** for direct download.

## Persistent Signing Key (Optional — Recommended for Updates)
To keep the exact same SHA-256 signing fingerprint across every future APK update (so Android installs updates seamlessly without uninstalling):

1. Generate a keystore **once** on your computer (never commit `.jks` to Git):
   ```bash
   keytool -genkeypair -v -keystore skydive.jks -keyalg RSA -keysize 2048 -validity 10000 -alias skydive
   ```
2. Base64-encode the keystore file:
   - Linux/macOS: `base64 -i skydive.jks | tr -d '\n'`
   - Windows PowerShell: `[Convert]::ToBase64String([IO.File]::ReadAllBytes("skydive.jks"))`
3. Add these 4 secrets under **GitHub Repository > Settings > Secrets and variables > Actions**:
   - `SKYDIVE_KEYSTORE_BASE64` — the base64 string from step 2
   - `SKYDIVE_KEYSTORE_PASSWORD` — your keystore password
   - `SKYDIVE_KEY_ALIAS` — `skydive`
   - `SKYDIVE_KEY_PASSWORD` — your key password

If those secrets are not configured yet, GitHub Actions still builds and uploads a working `SkyDive.apk`. Once configured, it automatically builds a release-signed `SkyDive.apk` with your persistent hash key and prints the SHA-256 fingerprint in the workflow summary.

## Local Build
1. Build the web bundle from the project root:
   ```bash
   npm run build
   ```
2. Copy `dist/` into `android/app/src/main/assets/www/`.
3. Open `/android` in Android Studio (or run `gradle assembleRelease` / `gradle assembleDebug` with Gradle 8.10.2 and JDK 17).

## AI Keys
Each user adds their own Gemini, OpenAI, Claude or DeepSeek key under **Settings > AI**. Keys are encrypted with the Android Keystore and sent only to that provider. Never put a key in the repository or the APK.
