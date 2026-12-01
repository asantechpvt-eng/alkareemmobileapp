# Al-Kareem Cash & Carry — Mobile App

Android + iPhone store app for Al-Kareem Cash & Carry, Hasilpur.
One Capacitor codebase for both platforms. Since v1.1.0 the app is a proper
local storefront bundled in `www/` (home, categories, shop, product detail,
cart, checkout, order tracking) that reads live data from the website APIs
at https://alkareemcashandcarry.vercel.app — same products, prices and
orders, one admin. It is no longer a website shell.

- App ID: `com.alkareem.cashcarry`
- App name: Al-Kareem Cash & Carry
- Version: 1.5.0 (Android versionCode 6)

## v1.5.0 features (all device-saved, no server account)

- **My Account**: name + mobile number + saved addresses (default address),
  first-time skippable prompt after the welcome tour, checkout prefill.
- **Order history + Reorder**: past orders with live status, "Order Again",
  "My Monthly List" (save cart/order, one-tap add-all), Home "Order Again" row.
- **Loyalty points**: earn 1 point per Rs 100 of order total; redeem
  100 points = Rs 50 off at checkout (deducted only on successful orders).
- **Favorites + price-drop alerts**: heart on cards/detail; in-app banner +
  badge when a favorite's price drops (no push notifications yet).
- **Reviews**: device-local 1–5 stars + comment (no reviews API exists);
  averages shown only from real on-device reviews.
- **Gift Packs**: curated packs from real products; price = exact item sum.
- **Ramzan & Eid Specials** home section (flag `SEASONAL_SECTION_ENABLED`).
- **Free delivery threshold**: `FREE_DELIVERY_ABOVE = 3000` in `www/js/app.js`
  (PLACEHOLDER — owner will change later). Cart shows a progress bar;
  at/above the threshold checkout shows FREE delivery. Below it, the app
  shows "Delivery in Hasilpur — delivery charges confirmed on call."
  (no fee amount or area list invented — owner will supply later).

## How it works

- `www/` holds the full store app (vanilla HTML/CSS/JS). Live data comes
  from `/api/products`, `/api/categories`, `/api/offers`, `/api/settings`;
  orders post to `/api/orders` and tracking reads `/api/orders/track`.
- The APIs send no CORS headers. In the native app, `CapacitorHttp` is
  enabled in `capacitor.config.ts` so requests go through the native stack
  and bypass CORS. HTTPS only; cleartext traffic is off.
- `www/data-snapshot.json` is a bundled copy of the live catalogue used as
  a fallback (web preview / offline). Refresh it by re-fetching the four
  GET endpoints above and saving them under the same keys.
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

Web preview (the app itself, served from `www/`): https://asantechpvt-eng.github.io/alkareemmobileapp/
APK download: https://github.com/asantechpvt-eng/alkareemmobileapp/releases/download/latest/app-debug.apk
