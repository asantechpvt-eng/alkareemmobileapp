# Al-Kareem Cash & Carry — Mobile App

Android + iPhone shopping app for Al-Kareem Cash & Carry, Hasilpur.
One Capacitor codebase for both platforms. The app is a shell over the live
store at https://alkareemcashandcarry.vercel.app — website update = app
update, and orders placed in the app land in the same website admin.

- App ID: `com.alkareem.cashcarry`
- App name: Al-Kareem Cash & Carry
- Version: 1.0.0 (Android versionCode 1)

## How it works

- `capacitor.config.ts` sets `server.url` to the live store and limits
  navigation to that host. HTTPS only; cleartext traffic is off.
- `www/index.html` is only an offline fallback page.
- Icons and splash screens are generated from the store's AK brand mark
  (sources in `assets/`). Regenerate with `npx capacitor-assets generate`.

## Local build

Prerequisites: Node 22+, JDK 17, Android SDK (platform 36). iOS builds need
a Mac with Xcode.

```bash
npm ci
npx cap sync
# Android debug APK
cd android && ./gradlew assembleDebug
# APK: android/app/build/outputs/apk/debug/app-debug.apk
```

Release signing (local): the keystore lives OUTSIDE this repo at
`~/workspace/alkareem-mobile-app-keys/alkareem-release.keystore` (alias
`alkareem`, password in the mode-600 file next to it — never commit either).
Export the `ALKAREEM_KEYSTORE_*` / `ALKAREEM_KEY_*` environment variables
(see `android/app/build.gradle`) before `./gradlew bundleRelease`.

## GitHub Actions builds

Both workflows are **manual only** (`workflow_dispatch`) so free minutes are
never spent on pushes. Push this project to GitHub, then run them from the
repo's Actions tab:

- **Build Android** (`.github/workflows/build-android.yml`) — Ubuntu runner,
  JDK 17. Produces a debug APK artifact every run, plus a release AAB
  (signed once the `ANDROID_KEYSTORE_*` / `ANDROID_KEY_*` secrets are set,
  unsigned until then).
- **Build iOS** (`.github/workflows/build-ios.yml`) — macOS runner. Builds
  the unsigned simulator target today (proves the project compiles; not
  installable on a real iPhone). The signed archive/export steps are in the
  file as comments — uncomment them after adding the `IOS_CERTIFICATE_*`,
  `IOS_PROVISIONING_PROFILE_BASE64` and `APPLE_TEAM_ID` secrets.

## Store publishing (after accounts are bought)

**Google Play** — create the app in Play Console with package
`com.alkareem.cashcarry`, upload the signed `app-release.aab` from the
Android workflow, fill the listing (icon in `assets/icon-only.png`,
screenshots from the store), and submit for review.

**App Store** — in App Store Connect create the app with bundle ID
`com.alkareem.cashcarry`. On a Mac (or the iOS workflow once signing secrets
exist): open `ios/App/App.xcodeproj` in Xcode, select the team, Product →
Archive, then distribute to App Store Connect and submit for review.

## Three-way connection (note only — POS work is not in this project)

Website + Mobile App + Cash & Carry POS will share one data system. The POS
is a separate offline desktop app and is the master for prices and stock:
a price updated in the POS syncs to the server when internet is available,
and the website and this app then show the new price. The POS will have an
Online Orders section showing website/app orders. None of that code lives
here — this app only consumes the live store.

App link page: https://asantechpvt-eng.github.io/alkareemmobileapp/
APK download: https://github.com/asantechpvt-eng/alkareemmobileapp/releases/download/latest/app-debug.apk
