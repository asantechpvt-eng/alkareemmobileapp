# Al-Kareem Cash & Carry — Mobile App

Android + iPhone store app for Al-Kareem Cash & Carry, Hasilpur.
One Capacitor codebase for both platforms. Since v1.1.0 the app is a proper
local storefront bundled in `www/` (home, categories, shop, product detail,
cart, checkout, order tracking) that reads live data from the website APIs
at https://alkareemcashandcarry.vercel.app — same products, prices and
orders, one admin. It is no longer a website shell.

- App ID: `com.alkareem.cashcarry`
- App name: Al-Kareem Cash & Carry
- Version: 1.7.4 (Android versionCode 12)

## v1.7.4 — mobile 390px screenshot fixes (Dec 6, 2026)

From 390×844 screenshots (home/shop/product/cart), each issue
verified against current code before fixing:

- **Shop header search clipped**: root cause was the sort
  `<select>` — as a flex item it could not shrink below its
  min-content width, so the shop-tools row overflowed the
  viewport by ~100px at 360/390/420px (measured: document
  scrollWidth 488 at 390px), widening the whole page. Fixed with
  `min-width: 0` + `flex: 0 1 38%` on the select and
  `flex: 1 1 0; min-width: 0` on the search wrap, plus
  `overflow-x: clip` on html/body as a safety net.
- **Save pill full-width on cards**: `.p-body` is a flex column,
  so the pill stretched. Added `align-self: flex-start` — small
  Tajir-style pill, matching the detail page.
- **WhatsApp float overlap**: on phones it is now 48px and always
  sits above the Basket bar + toast zone (124px), scroll content
  clears its top (188px bottom padding), and it hides while
  scrolling down (returns on scroll-up / after scroll stops).
- **Cart tab pointer**: not reproduced — hit tests at the tab
  centre pass in every settled state and a real click navigates;
  the earlier timeout matches the account-prompt/onboarding
  modal being up. Hardened anyway: tab bar z-index 46 (above
  cart bar + WhatsApp float, below modals), toast is
  `pointer-events: none` always.
- **Detail price colour**: green → black (`var(--ink)`, adapts in
  dark mode), Tajir-style; strikethrough + save pill unchanged.
- **Cards exactly Tajir-style** (owner: "card b"): removed the
  share icon and the OFFER/BESTSELLER pill from product cards —
  heart top-left only, orange pack-size badge, padded white
  packshot, black price, small save pill, ADD/stepper. Share
  remains on the product detail page.

## v1.7.3 — mobile-parity polish (Dec 6, 2026)

Owner checked on his phone: "mobile view m same ni h". Code-level
mobile audit at 360/390/420px (the cloud browser cannot render a
true 390px viewport) — desktop-column compares already passed, so
these fixes are phone-width-specific:

- **Header**: compact Tajir-style on ≤560px — slim brand row (26px
  mark), search pill directly below, delivery strip thinned to one
  line. Header drops from ~140px to ~107px; `syncHeaderHeight()`
  measures the real header so screen padding stays correct.
- **Banner**: at 390px the packshot tiles shrank (50/58/50px) so
  text gets ~55% of the width — headline stays big and bold, no
  overlap; extra step-down at ≤380px.
- **Category grid**: larger collages (92px, tighter padding/gaps),
  smaller labels, equal heights.
- **Product cards**: tighter body padding at rail (152px, ~2.3
  cards peek at 390px) and grid (~177px) widths; stepper/buttons
  sized to fit without cramping.
- **Basket/tab bars**: slimmer basket pill, tab labels fit at
  360px, WhatsApp float smaller and clear of card buttons.
- **Detail page**: price row, stepper + Update Cart fit 390px.
- RTL: search pill padding mirrored. All features/data unchanged.

## v1.7.2 — re-compare fixes (Dec 6, 2026)

- Basket bar total bug fixed: with a persisted cart the floating bar
  showed "1 item · Rs 0" on load (prices resolve through the product
  list, which loads after the first paint). The bar now repaints after
  data load and never paints Rs 0 for a non-empty cart.
- Tapal banner slide now shows 3 tilted packshot tiles like the other
  slides (tea has one product in the data, so the other two tiles are
  real chai companions: sugar + mithai).
- Basket bar / toast / WhatsApp float clearance increased so floating
  elements never cover card content; toast sits directly above the bar.
- Every product picture padded on plain white (10% padding, contain).
- Save pill: small auto-width label with slightly larger text.

## v1.7.1 — Tajir green + compare fixes (owner order Dec 6, 2026)

Visual comparison vs Tajir closed the remaining gaps. **Primary color is
now Tajir green** (`#1fa84a` family) everywhere Alkareem red was primary —
header band, search icon, category labels, stepper arrows, floating
Basket bar, active dots/tabs, buttons — on a white page background.
Alkareem name, AK logo mark, products, prices and all features unchanged;
gold survives only in the logo mark.

- **Banners**: bright full-bleed Tajir-style composites — saturated
  background per slide, big bold headline, real product packshots grouped
  in white tiles (contain, never cropped — the Tapal slide no longer
  crops/duplicates). Every slide carries a pill: real max category
  discount from `wasPrice`, or "Premium Quality" when none exists.
- **Pictures**: every product picture padded on plain white
  (contain + white background) — cards, detail, cart, offers, gift packs,
  category collages, banners, onboarding. Nothing edge-to-edge.
- **Category cards**: uniform 2×2 mini-packshot grid (padded cells when a
  category has fewer photos), smaller labels so two-line names like
  "Ghee & Cooking Oil" fit without cramping; equal card heights.
- **Page background**: white (was light grey); cards keep soft shadow +
  subtle border so they read on white. Dark mode: green accents on dark.
- **Basket bar**: scroll content now clears the floating bar by a full
  bar-height + margin; toast sits above it.
- **Grammar**: cart bar says "1 item" (singular), both languages.
- **Save pill**: small auto-width yellow label under the price
  (was full card width).

## v1.7.0 — Tajir design language (owner order Dec 2, 2026)

Same app, same features/data — the design now follows the Tajir app
(Tajir = Pakistani B2B kiryana app), with Alkareem deep red `#6d0f0f` +
gold `#c9a227` in the places Tajir uses green:

- **Header**: solid red band with a full-width white pill search bar
  (red magnifier, `Search "Tapal"…` placeholder), bell in the band.
- **Home categories**: 3-column grid of white rounded cards — label on
  top, grouped mini packshots (up to 4 real products) padded on white
  below. First row is Tajir-style utility cards: New Items (yellow
  star), My List (white heart on pink/red), Buy Again (blue circular
  arrows), Offers (yellow bolt on dark).
- **Product cards**: portrait white cards; heart top-left; small
  vertical orange pack-size badge (unit, e.g. `430gm`) top-right;
  picture padded on plain white (contain, never full-bleed); price in
  black Latin numerals with a yellow "Save Rs X" pill under it — only
  when a real `wasPrice` discount exists.
- **Quantity stepper**: white rounded bar, red down/up arrows, quantity
  in a light-grey centre box (cards, product detail, cart, monthly list).
- **Floating cart bar**: red pill above the tab bar while the cart has
  items — cart icon + item count + total, "Basket >>" (Urdu: ٹوکری >>).
- **My Orders**: date + chevron header, green check circle for
  delivered orders, price in the meta line.
- **Pictures**: all product pictures padded on plain white (cards,
  detail, cart, offers, gift packs, category collages); banners stay
  full-bleed composites. Dark mode keeps picture areas white.
- No data changes: exact API prices, the 2 unpriced products still show
  no price and no Add, no invented discounts.

## v1.6.0 features

- **Notifications (in-app center)**: bell icon with unread badge; order
  status changes, new offers, and price-drop alerts are collected on the
  device. NOTE: real push notifications need Firebase (the owner's Google
  project) — not faked here; in-app only until then.
- **Urdu language**: full EN/UR toggle (More screen) with Noto Nastaliq
  Urdu font and RTL layout; product names use the API `urduName`. Prices
  stay Western digits.
- **Delivery time slots**: Today/Tomorrow, 2-hour windows within store
  hours (7am–11pm). Sent as `deliverySlot` + in the order notes; shown on
  the success screen, My Orders, and Track.
- **Offers & Coupons screen**: live offers from `/api/offers`; coupon codes
  are validated at checkout via `/api/coupons/validate` and applied by the
  server (`couponCode`). No coupon codes are invented in the app.
- **Voice search**: mic button (Home + Shop) via the Web Speech API
  (`ur-PK`, English fallback). Where the device/WebView does not support
  it, the app says so honestly.
- **Payment methods**: Cash on Delivery / JazzCash / Easypaisa / Pay Later
  (Khata). There is no payment gateway. OWNER TO FILL: set
  `JAZZCASH_NUMBER` / `EASYPAISA_NUMBER` at the top of `www/js/app.js` when
  the store shares its account numbers — until then the app tells the
  customer the store will share the number on call/WhatsApp. The website
  API currently accepts only `payment: "cod"|"whatsapp"`, so the chosen
  method rides in `paymentMethod` + the order notes until the website
  accepts the new values.
- **Monthly rashan auto-order**: pick a monthly order day (1–28); a Home
  reminder appears when due; "Place Monthly Order" fills the cart and goes
  straight to checkout.
- **My Khata**: Pay Later (Khata) orders listed as debit entries with the
  total outstanding. Device-local; khata is confirmed by the store (the
  customer cannot mark entries paid).
- **Dark mode**: Light / Dark / System theme (More screen), brand red/gold
  kept.
- **WhatsApp share**: share button on product cards and detail —
  `navigator.share` where available, otherwise a WhatsApp link.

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
