/* Al-Kareem Cash & Carry — store app logic.
   Live data from the website APIs (same products, prices, orders, one admin).
   Native app: CapacitorHttp bypasses CORS. Web preview: falls back to the
   bundled data-snapshot.json when the live fetch is blocked. */

"use strict";

const API_BASE = "https://alkareemcashandcarry.vercel.app";
const CART_KEY = "alkareem_cart_v1";
const CUSTOMER_KEY = "alkareem_customer_v1";
const LAST_ORDER_KEY = "alkareem_last_order_v1";
const ONBOARD_KEY = "alkareem_onboarded_v1";
const ACCOUNT_KEY = "alkareem_account_v1";
const ORDERS_KEY = "alkareem_orders_v1";
const MONTHLY_KEY = "alkareem_monthly_v1";
const ACCOUNT_PROMPT_KEY = "alkareem_account_prompt_v1";
const POINTS_KEY = "alkareem_points_v1";
const FAVORITES_KEY = "alkareem_favorites_v1";
const FAV_PRICES_KEY = "alkareem_fav_prices_v1";
const PRICE_ALERTS_KEY = "alkareem_price_alerts_v1";
const REVIEWS_KEY = "alkareem_reviews_v1";
const LANG_KEY = "alkareem_lang_v1";
const THEME_KEY = "alkareem_theme_v1";
const NOTIFICATIONS_KEY = "alkareem_notifications_v1";
const SEEN_OFFERS_KEY = "alkareem_seen_offers_v1";
const MONTHLY_SETTINGS_KEY = "alkareem_monthly_settings_v1";
/* ONLINE PAYMENT NUMBERS (owner to fill later): leave empty until the store
   shares its JazzCash / Easypaisa account numbers. While empty, the app
   tells the customer the store will share the number on call/WhatsApp.
   No account number is invented here. */
const JAZZCASH_NUMBER = "";
const EASYPAISA_NUMBER = "";
const PAYMENT_METHODS = ["cod", "jazzcash", "easypaisa", "khata"];
/* Store hours for delivery slots: 7am–11pm, 2-hour windows. */
const STORE_OPEN_HOUR = 7;
const STORE_CLOSE_HOUR = 23;
const SLOT_HOURS = 2;
/* FREE DELIVERY THRESHOLD (placeholder — owner will change later):
   orders at or above this subtotal get FREE delivery. */
const FREE_DELIVERY_ABOVE = 3000;
/* Curated gift packs — real product slugs from the live catalogue.
   Pack price is always the exact sum of item prices at runtime. */
const GIFT_PACKS = [
  { id: "dry-fruits-gift", name: "Dry Fruits Gift Pack", sub: "Premium dry fruits, ready to gift.", slugs: ["almonds-badam", "cashews-kaju", "pistachios-pista", "raisins-kishmish"] },
  { id: "tea-sweets", name: "Tea & Sweets Pack", sub: "Tapal Danedar with our special mithai.", slugs: ["tapal-danedar-430gm", "special-sweet-mithai"] },
  { id: "ramzan-pack", name: "Ramzan Pack", sub: "Dates, rice, ghee and sugar for the holy month.", slugs: ["dates-khajoor", "kainat-basmati-rice", "dalda-vtf-banaspati", "ashraf-sugar"] },
  { id: "family-grocery", name: "Family Grocery Pack", sub: "Monthly essentials for the whole family.", slugs: ["fauji-chakki-fresh-atta", "kainat-basmati-rice", "kashmir-banaspati-gold", "ashraf-sugar", "tapal-danedar-430gm"] },
];
/* Loyalty maths (simple, shown clearly in the app):
   earn 1 point per Rs 100 of order total; redeem 100 points = Rs 50 off. */
const POINTS_EARN_PER_RS = 100;
const POINTS_REDEEM_BLOCK = 100;
const POINTS_REDEEM_VALUE = 50;
/* Seasonal home section: set false to hide outside Ramzan/Eid. */
const SEASONAL_SECTION_ENABLED = true;
const SEASONAL_CATEGORIES = ["dry-fruits", "sweets", "rice", "ghee-oil"];
const WHATSAPP_FALLBACK = "923008852041";
const FETCH_TIMEOUT_MS = 12000;

const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/* ---------------- Language (EN / UR) ----------------
   All UI chrome strings live here. Product names use the API urduName when
   Urdu is selected; prices/numbers always stay Western digits. */
const STRINGS = {
  en: {
    splashTagline: "Quality Products, Best Prices — Hasilpur",
    skip: "Skip", next: "Next", getStarted: "Get Started", save: "Save",
    promptTitle: "Add your number for faster checkout",
    promptSub: "Saved on this phone only — no account, no OTP. Your name, number and address fill in automatically next time.",
    fullName: "Full name", yourName: "Your name", mobileNumber: "Mobile number",
    searchPlaceholder: "Search \"Tapal\"…",
    deliveryStrip: "Delivery in Hasilpur · Cash on Delivery · 7am–11pm",
    loyaltyStrip: "Loyalty Points: {points} · Earn 1 point per Rs 100 · 100 points = Rs 50 off",
    orderAgain: "Order Again", seeAll: "See All →",
    shopByCategory: "Shop by Category", dealsOfDay: "Deals of the Day",
    giftPacks: "Gift Packs", ramzanEid: "Ramzan & Eid Specials", seasonSpecial: "Season Special",
    todaysOffers: "Today's Offers", bestSellers: "Best Sellers", shopByBrand: "Shop by Brand",
    popularProducts: "Popular Products",
    cashOnDelivery: "Cash on Delivery", easyOrdering: "Easy Ordering", homeDelivery: "Home Delivery in Hasilpur",
    shopNow: "Shop Now", shopNowArrow: "Shop Now →", upToOff: "Up to {pct}% OFF", offPct: "{pct}% OFF",
    noCategories: "No categories yet.", noDeals: "No deals right now.", noOffers: "No offers right now.",
    noBestSellers: "No best sellers yet.", noBrands: "No brands yet.", noProducts: "No products yet.",
    bannerFallbackTitle: "Fresh Groceries, Best Prices", bannerFallbackSub: "Cash on Delivery · Hasilpur",
    priceDropAlert: "Price Drop Alert",
    priceDropped: "Price dropped: {name} now {newPrice} (was {oldPrice})",
    categories: "Categories",
    featured: "Featured", priceLowHigh: "Price: Low to High", priceHighLow: "Price: High to Low", nameAZ: "Name: A to Z",
    all: "All", brandPrefix: "Brand: {brand} ✕",
    noProductsFound: "No products found", tryDifferent: "Try a different search or category.",
    back: "Back", add: "ADD +", outOfStock: "Out of Stock", onlyLeft: "Only {n} left",
    reviews: "Reviews", noReviews: "No reviews yet — be the first.", writeReview: "Write a Review",
    reviewPlaceholder: "How was this product? (optional)", submitReview: "Submit Review",
    reviewCount: "{n} reviews", reviewCountOne: "1 review",
    addToCart: "Add to Cart", updateCart: "Update Cart", askWhatsapp: "Ask on WhatsApp",
    productNotFound: "Product not found.", share: "Share",
    yourCart: "Your Cart", cartEmpty: "Your cart is empty",
    cartEmptySub: "Add products from the store to get started.", startShopping: "Start Shopping",
    subtotal: "Subtotal", youSave: "You save", total: "Total", remove: "Remove",
    freeDeliveryMore: "Add {amount} more for FREE delivery", freeDeliveryHave: "You have FREE delivery on this order",
    proceedCheckout: "Proceed to Checkout", saveMonthly: "Save to Monthly List",
    cartCodNote: "Cash on Delivery. Delivery charges confirmed on WhatsApp.",
    checkout: "Checkout", deliveryOrPickup: "Delivery or Pickup", delivery: "Delivery", pickup: "Pickup",
    deliveryAddress: "Delivery address", addressPlaceholder: "House, street, area", city: "City",
    pickupBranch: "Pickup branch", orderNotes: "Order notes (optional)", notesPlaceholder: "Any note for the store",
    payment: "Payment", items: "Items", loyaltyPointsLabel: "Loyalty points: {points} (worth {worth} off)",
    usePoints: "Use points", usingPoints: "Using {n} points", loyaltyDiscount: "Loyalty discount ({n} points)",
    earnNote: "Earn 1 point per Rs 100 on every order. 100 points = Rs 50 off.",
    deliveryNoteFree: "Delivery in Hasilpur — FREE delivery on this order.",
    deliveryNoteCharges: "Delivery in Hasilpur — delivery charges confirmed on call.",
    placeOrder: "Place Order", placingOrder: "Placing order…", orderWhatsapp: "Order on WhatsApp",
    errName: "Please enter your name.", errPhone: "Enter a valid 11-digit mobile number starting with 03.",
    errAddress: "Delivery address is required.", errCity: "City is required.", errBranch: "Choose a pickup branch.",
    deliveryTime: "Delivery time", today: "Today", tomorrow: "Tomorrow", noSlotsToday: "No slots left today — choose Tomorrow.",
    coupon: "Coupon code", couponPlaceholder: "Enter coupon code", apply: "Apply", applied: "Applied",
    couponDiscountLabel: "Coupon discount ({code})", couponApplied: "Coupon applied", couponRemoved: "Coupon removed",
    couponInvalid: "This coupon is not valid.", couponChecking: "Checking…",
    couponCartChanged: "Coupon removed — cart changed",
    payCod: "Cash on Delivery", payJazzcash: "JazzCash", payEasypaisa: "Easypaisa", payKhata: "Pay Later (Khata)",
    payPendingNote: "Payment pending — the store will share the payment number on call/WhatsApp to confirm.",
    paySendTo: "Send payment to: {number}", payKhataNote: "Added to your Khata. Khata is confirmed by the store.",
    orderPlaced: "Order Placed", thankYou: "Thank you. The store will confirm your order shortly.",
    orderNumber: "Order number", trackOrderBtn: "Track Order", continueShopping: "Continue Shopping",
    rateItems: "Rate your items", earnedPoints: "You earned {n} loyalty points",
    successTotal: "Total: {total}", deliverySlotLabel: "Delivery: {slot}",
    trackOrder: "Track Order", orderNumberPh: "AK-20261202-001", track: "Track", checking: "Checking…",
    trackNeedBoth: "Please enter the order number and mobile number.",
    orderNotFound: "Order not found. Please check the order number and mobile number.",
    serverError: "Could not reach the store server. Please check your connection and try again.",
    placed: "Placed {date}", itemsCount: "{n} items", itemsCountOne: "1 item", premiumQuality: "Premium Quality",
    stPending: "Order Placed", stConfirmed: "Confirmed", stPacked: "Packed", stDelivered: "Delivered", stCancelled: "Cancelled",
    more: "More", myAccount: "My Account", addNumberFaster: "Add your number for faster checkout",
    branch1: "Branch 1", branch2: "Branch 2", phone: "Phone", deliveryLabel: "Delivery", deliveryArea: "Delivery Area",
    deliveryChargesWa: "Delivery charges confirmed on WhatsApp",
    deliveryAreaValue: "Delivery in Hasilpur — delivery charges confirmed on call.",
    myFavorites: "My Favorites", giftPacksLink: "Gift Packs", shopAllProducts: "Shop All Products",
    chatWhatsapp: "Chat on WhatsApp", welcomeTour: "Welcome Tour",
    language: "Language", english: "English", urdu: "اردو",
    theme: "Theme", light: "Light", dark: "Dark", system: "System",
    myKhata: "My Khata", offersCoupons: "Offers & Coupons", notifications: "Notifications",
    appVersion: "App version {v}",
    guest: "Guest", noNumberSaved: "No number saved yet", saveProfile: "Save Profile",
    savedOnPhone: "Saved on this phone only. No account or OTP needed.",
    pointsBalance: "{n} points", pointsWorth: "Worth {amount} off",
    earnPointsNote: "Earn 1 point per Rs 100 on every order. Use 100 points for Rs 50 off at checkout.",
    myAddresses: "My Addresses", addAddress: "+ Add Address", defaultPill: "Default",
    edit: "Edit", setDefault: "Set as Default", delete: "Delete",
    noAddresses: "No saved addresses yet. Add one for faster checkout.",
    noFavorites: "No favorites yet. Tap the heart on any product to save it here.",
    myMonthlyList: "My Monthly List",
    monthlyEmpty: "Your monthly list is empty. Save your cart or a past order here for one-tap ordering.",
    addAllToCart: "Add All to Cart", clearList: "Clear List", noLongerAvailable: "No longer available",
    monthlyDay: "Monthly order day", monthlyDayNote: "We will remind you on this day every month.",
    placeMonthlyOrder: "Place Monthly Order",
    monthlyReadyTitle: "Your monthly list is ready — order now",
    monthlyReadySub: "Your monthly rashan list is due. One tap adds everything.",
    orderNow: "Order Now", saveToMonthlyList: "Save to Monthly List",
    myOrders: "My Orders", noOrders: "No orders yet. Your placed orders will appear here.",
    myReviews: "My Reviews", noMyReviews: "No reviews yet. Rate products from their page or after an order.",
    addAddressTitle: "Add Address", editAddressTitle: "Edit Address", label: "Label", labelPh: "Home, Shop…",
    address: "Address", setDefaultAddr: "Set as default address", saveAddress: "Save Address",
    errAddressReq: "Address is required.", errCityReq: "City is required.",
    giftIntro: "Ready-made packs of our best products — one tap adds everything to your cart.",
    addPackToCart: "Add Pack to Cart", giftRibbon: "Gift Pack", giftSave: "Save {amount}",
    giftUnavailable: "Gift packs are not available right now.",
    notificationsTitle: "Notifications", noNotifications: "No notifications yet.", markAllRead: "Mark all read",
    notifOrderStatus: "Order {number} is now {status}",
    notifNewOffer: "New offer: {title}", notifPriceDrop: "Price dropped: {name} now {price}",
    khataTitle: "My Khata", khataBalance: "Total outstanding", khataNote: "Khata is confirmed by the store.",
    khataEmpty: "No Khata entries yet. Orders placed with Pay Later (Khata) will appear here.",
    khataDebit: "Order {number}",
    couponsTitle: "Offers & Coupons",
    couponsIntro: "Today's offers from the store. Have a coupon code? Apply it at checkout to get your discount.",
    useAtCheckout: "Use at checkout", noCoupons: "No offers right now. Check back soon.",
    home: "Home", cart: "Cart", trackTab: "Track",
    basket: "Basket >>", newItems: "New Items", myList: "My List", buyAgain: "Buy Again", offers: "Offers",
    toastAddedToCart: "{name} added to cart", toastAdded: "Added to cart",
    toastRemovedFav: "{name} removed from Favorites", toastRemovedFavPlain: "Removed from Favorites",
    toastAddedFav: "{name} added to Favorites", toastAddedFavPlain: "Added to Favorites",
    toastDefaultUpdated: "Default address updated", toastAddressDeleted: "Address deleted",
    toastAddressSaved: "Address saved", toastProfileSaved: "Profile saved",
    toastSavedFaster: "Saved. Checkout will be faster now.",
    toastCartEmpty: "Your cart is empty", toastItemsAdded: "Items added to your cart",
    toastItemsSkipped: "Added {n} items. Skipped (unavailable): {names}",
    toastItemsUnavailable: "These items are not available right now",
    toastSavedMonthly: "Saved to your Monthly List",
    toastSavedMonthlySkipped: "Saved {n} items to Monthly List. Skipped (unavailable): {names}",
    toastMonthlyCleared: "Monthly list cleared",
    toastRateStars: "Please tap the stars to rate this product",
    toastThanksReview: "Thank you for your review", toastThanksRating: "Thanks for rating",
    toastReviewDeleted: "Review deleted", toastPackAdded: "{name} added to cart",
    toastOrderFailed: "Order could not be placed. Please try again.",
    toastOrderServerFail: "Could not reach the store server. You can place this order on WhatsApp instead — your cart details will be sent with the message.",
    toastSnapshot: "Showing saved store data. Live prices update when connected.",
    voiceUnsupported: "Voice search is not supported on this device.",
    voiceListening: "Listening… speak now", voiceNoResult: "Could not hear that. Please try again.",
    shareText: "{name} — {price} at Al-Kareem Cash & Carry, Hasilpur. Order here: {link}",
    shareTextNoPrice: "{name} at Al-Kareem Cash & Carry, Hasilpur. Order here: {link}",
    onboard1Title: "Welcome to Al-Kareem Cash & Carry",
    onboard1Sub: "Hasilpur's own grocery store, now on your phone.",
    onboard2Title: "Shop {n}+ Products",
    onboard2Sub: "Rice, tea, ghee, dry fruits, spices and more — best prices every day.",
    onboard3Title: "Cash on Delivery",
    onboard3Sub: "Order from home, pay cash when your groceries arrive. Delivery in Hasilpur, 7am–11pm.",
    onboard4Title: "Track Your Order",
    onboard4Sub: "See your order status live — placed, confirmed, packed, delivered.",
    goToScreen: "Go to screen {n}", bannerAria: "Banner {n}",
    whatsappQuestion: "Assalam o Alaikum, I have a question about my order.",
    whatsappHelp: "Assalam o Alaikum, I am shopping on the Al-Kareem Cash & Carry app and need help.",
    whatsappAsk: "Assalam o Alaikum, I want to ask about: {name} ({unit})",
    whatsappOrderHead: "New order — {store}", whatsappCustomer: "Customer: {name} ({phone})",
    whatsappDelivery: "Delivery", whatsappPickup: "Pickup", whatsappTotal: "Total: {total}",
    decrease: "Decrease", increase: "Increase", favorite: "Favorite",
  },
  ur: {
    splashTagline: "معیاری مصنوعات، بہترین قیمتیں — حاصل پور",
    skip: "چھوڑیں", next: "اگلا", getStarted: "شروع کریں", save: "محفوظ کریں",
    promptTitle: "تیز چیک آؤٹ کے لیے اپنا نمبر شامل کریں",
    promptSub: "صرف اس فون پر محفوظ — کوئی اکاؤنٹ نہیں، کوئی OTP نہیں۔ اگلی بار آپ کا نام، نمبر اور پتہ خود بھر جائے گا۔",
    fullName: "پورا نام", yourName: "آپ کا نام", mobileNumber: "موبائل نمبر",
    searchPlaceholder: "تلاش کریں \"Tapal\"…",
    deliveryStrip: "حاصل پور میں ڈیلیوری · کیش آن ڈیلیوری · صبح 7 تا رات 11",
    loyaltyStrip: "لائلٹی پوائنٹس: {points} · ہر 100 روپے پر 1 پوائنٹ · 100 پوائنٹس = 50 روپے رعایت",
    orderAgain: "دوبارہ آرڈر کریں", seeAll: "سب دیکھیں ←",
    shopByCategory: "زمرے کے مطابق خریدیں", dealsOfDay: "آج کی ڈیلز",
    giftPacks: "گفٹ پیکس", ramzanEid: "رمضان و عید اسپیشل", seasonSpecial: "سیزن اسپیشل",
    todaysOffers: "آج کی آفرز", bestSellers: "بہترین فروخت", shopByBrand: "برانڈ کے مطابق خریدیں",
    popularProducts: "مقبول مصنوعات",
    cashOnDelivery: "کیش آن ڈیلیوری", easyOrdering: "آسان آرڈر", homeDelivery: "حاصل پور میں ہوم ڈیلیوری",
    shopNow: "ابھی خریدیں", shopNowArrow: "ابھی خریدیں ←", upToOff: "{pct}% تک رعایت", offPct: "{pct}% رعایت",
    noCategories: "ابھی کوئی زمرہ نہیں۔", noDeals: "ابھی کوئی ڈیل نہیں۔", noOffers: "ابھی کوئی آفر نہیں۔",
    noBestSellers: "ابھی کوئی بہترین فروخت نہیں۔", noBrands: "ابھی کوئی برانڈ نہیں۔", noProducts: "ابھی کوئی مصنوعات نہیں۔",
    bannerFallbackTitle: "تازہ گروسری، بہترین قیمتیں", bannerFallbackSub: "کیش آن ڈیلیوری · حاصل پور",
    priceDropAlert: "قیمت میں کمی کا الرٹ",
    priceDropped: "قیمت کم ہوئی: {name} اب {newPrice} (پہلے {oldPrice})",
    categories: "زمرے",
    featured: "نمایاں", priceLowHigh: "قیمت: کم سے زیادہ", priceHighLow: "قیمت: زیادہ سے کم", nameAZ: "نام: A سے Z",
    all: "سب", brandPrefix: "برانڈ: {brand} ✕",
    noProductsFound: "کوئی مصنوعات نہیں ملیں", tryDifferent: "کوئی اور تلاش یا زمرہ آزمائیں۔",
    back: "واپس", add: "شامل کریں +", outOfStock: "اسٹاک ختم", onlyLeft: "صرف {n} باقی",
    reviews: "جائزے", noReviews: "ابھی کوئی جائزہ نہیں — پہلے بنیں۔", writeReview: "جائزہ لکھیں",
    reviewPlaceholder: "یہ مصنوعات کیسی رہی؟ (اختیاری)", submitReview: "جائزہ بھیجیں",
    reviewCount: "{n} جائزے", reviewCountOne: "1 جائزہ",
    addToCart: "کارٹ میں ڈالیں", updateCart: "کارٹ اپڈیٹ کریں", askWhatsapp: "واٹس ایپ پر پوچھیں",
    productNotFound: "مصنوعات نہیں ملی۔", share: "شیئر کریں",
    yourCart: "آپ کا کارٹ", cartEmpty: "آپ کا کارٹ خالی ہے",
    cartEmptySub: "شروع کرنے کے لیے اسٹور سے مصنوعات شامل کریں۔", startShopping: "خریداری شروع کریں",
    subtotal: "ذیلی کل", youSave: "آپ کی بچت", total: "کل", remove: "ہٹائیں",
    freeDeliveryMore: "مفت ڈیلیوری کے لیے مزید {amount} شامل کریں", freeDeliveryHave: "اس آرڈر پر آپ کی ڈیلیوری مفت ہے",
    proceedCheckout: "چیک آؤٹ کی طرف بڑھیں", saveMonthly: "ماہانہ فہرست میں محفوظ کریں",
    cartCodNote: "کیش آن ڈیلیوری۔ ڈیلیوری چارجز واٹس ایپ پر کنفرم ہوں گے۔",
    checkout: "چیک آؤٹ", deliveryOrPickup: "ڈیلیوری یا پک اپ", delivery: "ڈیلیوری", pickup: "پک اپ",
    deliveryAddress: "ڈیلیوری کا پتہ", addressPlaceholder: "مکان، گلی، علاقہ", city: "شہر",
    pickupBranch: "پک اپ برانچ", orderNotes: "آرڈر نوٹس (اختیاری)", notesPlaceholder: "اسٹور کے لیے کوئی نوٹ",
    payment: "ادائیگی", items: "آئٹمز", loyaltyPointsLabel: "لائلٹی پوائنٹس: {points} (قیمت {worth} رعایت)",
    usePoints: "پوائنٹس استعمال کریں", usingPoints: "{n} پوائنٹس استعمال ہو رہے ہیں", loyaltyDiscount: "لائلٹی رعایت ({n} پوائنٹس)",
    earnNote: "ہر آرڈر پر ہر 100 روپے پر 1 پوائنٹ کمائیں۔ 100 پوائنٹس = 50 روپے رعایت۔",
    deliveryNoteFree: "حاصل پور میں ڈیلیوری — اس آرڈر پر ڈیلیوری مفت ہے۔",
    deliveryNoteCharges: "حاصل پور میں ڈیلیوری — ڈیلیوری چارجز کال پر کنفرم ہوں گے۔",
    placeOrder: "آرڈر کریں", placingOrder: "آرڈر ہو رہا ہے…", orderWhatsapp: "واٹس ایپ پر آرڈر کریں",
    errName: "براہ کرم اپنا نام لکھیں۔", errPhone: "03 سے شروع ہونے والا درست 11 ہندسوں کا موبائل نمبر لکھیں۔",
    errAddress: "ڈیلیوری کا پتہ ضروری ہے۔", errCity: "شہر ضروری ہے۔", errBranch: "پک اپ برانچ منتخب کریں۔",
    deliveryTime: "ڈیلیوری کا وقت", today: "آج", tomorrow: "کل", noSlotsToday: "آج کے اوقات ختم — کل منتخب کریں۔",
    coupon: "کوپن کوڈ", couponPlaceholder: "کوپن کوڈ لکھیں", apply: "لاگو کریں", applied: "لاگو ہو گیا",
    couponDiscountLabel: "کوپن رعایت ({code})", couponApplied: "کوپن لاگو ہو گیا", couponRemoved: "کوپن ہٹا دیا گیا",
    couponInvalid: "یہ کوپن درست نہیں ہے۔", couponChecking: "چیک ہو رہا ہے…",
    couponCartChanged: "کوپن ہٹا دیا گیا — کارٹ بدل گیا",
    payCod: "کیش آن ڈیلیوری", payJazzcash: "جاز کیش", payEasypaisa: "ایزی پیسہ", payKhata: "بعد میں ادائیگی (کھاتہ)",
    payPendingNote: "ادائیگی زیر التوا — اسٹور کنفرم کرنے کے لیے کال/واٹس ایپ پر ادائیگی کا نمبر بھیجے گا۔",
    paySendTo: "ادائیگی اس نمبر پر بھیجیں: {number}", payKhataNote: "آپ کے کھاتے میں شامل ہو گیا۔ کھاتہ اسٹور سے کنفرم ہوتا ہے۔",
    orderPlaced: "آرڈر ہو گیا", thankYou: "شکریہ۔ اسٹور جلد آپ کا آرڈر کنفرم کرے گا۔",
    orderNumber: "آرڈر نمبر", trackOrderBtn: "آرڈر ٹریک کریں", continueShopping: "خریداری جاری رکھیں",
    rateItems: "اپنی اشیاء کو ریٹ کریں", earnedPoints: "آپ نے {n} لائلٹی پوائنٹس کمائے",
    successTotal: "کل: {total}", deliverySlotLabel: "ڈیلیوری: {slot}",
    trackOrder: "آرڈر ٹریک کریں", orderNumberPh: "AK-20261202-001", track: "ٹریک کریں", checking: "چیک ہو رہا ہے…",
    trackNeedBoth: "براہ کرم آرڈر نمبر اور موبائل نمبر لکھیں۔",
    orderNotFound: "آرڈر نہیں ملا۔ براہ کرم آرڈر نمبر اور موبائل نمبر چیک کریں۔",
    serverError: "اسٹور سرور سے رابطہ نہیں ہوا۔ براہ کرم کنکشن چیک کر کے دوبارہ کوشش کریں۔",
    placed: "{date} کو آرڈر ہوا", itemsCount: "{n} آئٹمز", itemsCountOne: "1 آئٹم", premiumQuality: "اعلیٰ معیار",
    stPending: "آرڈر ہو گیا", stConfirmed: "کنفرم ہو گیا", stPacked: "پیک ہو گیا", stDelivered: "ڈیلیور ہو گیا", stCancelled: "منسوخ ہو گیا",
    more: "مزید", myAccount: "میرا اکاؤنٹ", addNumberFaster: "تیز چیک آؤٹ کے لیے اپنا نمبر شامل کریں",
    branch1: "برانچ 1", branch2: "برانچ 2", phone: "فون", deliveryLabel: "ڈیلیوری", deliveryArea: "ڈیلیوری علاقہ",
    deliveryChargesWa: "ڈیلیوری چارجز واٹس ایپ پر کنفرم ہوں گے",
    deliveryAreaValue: "حاصل پور میں ڈیلیوری — ڈیلیوری چارجز کال پر کنفرم ہوں گے۔",
    myFavorites: "میری پسندیدہ", giftPacksLink: "گفٹ پیکس", shopAllProducts: "تمام مصنوعات خریدیں",
    chatWhatsapp: "واٹس ایپ پر چیٹ کریں", welcomeTour: "خوش آمدید ٹور",
    language: "زبان", english: "English", urdu: "اردو",
    theme: "تھیم", light: "روشن", dark: "تاریک", system: "سسٹم",
    myKhata: "میرا کھاتہ", offersCoupons: "آفرز و کوپن", notifications: "اطلاعات",
    appVersion: "ایپ ورژن {v}",
    guest: "مہمان", noNumberSaved: "ابھی کوئی نمبر محفوظ نہیں", saveProfile: "پروفائل محفوظ کریں",
    savedOnPhone: "صرف اس فون پر محفوظ۔ اکاؤنٹ یا OTP کی ضرورت نہیں۔",
    pointsBalance: "{n} پوائنٹس", pointsWorth: "قیمت {amount} رعایت",
    earnPointsNote: "ہر آرڈر پر ہر 100 روپے پر 1 پوائنٹ کمائیں۔ چیک آؤٹ پر 100 پوائنٹس سے 50 روپے رعایت پائیں۔",
    myAddresses: "میرے پتے", addAddress: "+ پتہ شامل کریں", defaultPill: "ڈیفالٹ",
    edit: "ترمیم", setDefault: "ڈیفالٹ بنائیں", delete: "حذف کریں",
    noAddresses: "ابھی کوئی پتہ محفوظ نہیں۔ تیز چیک آؤٹ کے لیے ایک شامل کریں۔",
    noFavorites: "ابھی کوئی پسندیدہ نہیں۔ کسی بھی مصنوعات پر دل دبا کر یہاں محفوظ کریں۔",
    myMonthlyList: "میری ماہانہ فہرست",
    monthlyEmpty: "آپ کی ماہانہ فہرست خالی ہے۔ ایک ٹیپ آرڈر کے لیے اپنا کارٹ یا پچھلا آرڈر یہاں محفوظ کریں۔",
    addAllToCart: "سب کارٹ میں ڈالیں", clearList: "فہرست صاف کریں", noLongerAvailable: "اب دستیاب نہیں",
    monthlyDay: "ماہانہ آرڈر کا دن", monthlyDayNote: "ہم ہر مہینے اس دن آپ کو یاد دلائیں گے۔",
    placeMonthlyOrder: "ماہانہ آرڈر کریں",
    monthlyReadyTitle: "آپ کی ماہانہ فہرست تیار ہے — ابھی آرڈر کریں",
    monthlyReadySub: "آپ کی ماہانہ راشن فہرست کا وقت آ گیا ہے۔ ایک ٹیپ میں سب شامل ہو جائے گا۔",
    orderNow: "ابھی آرڈر کریں", saveToMonthlyList: "ماہانہ فہرست میں محفوظ کریں",
    myOrders: "میرے آرڈرز", noOrders: "ابھی کوئی آرڈر نہیں۔ آپ کے آرڈرز یہاں نظر آئیں گے۔",
    myReviews: "میرے جائزے", noMyReviews: "ابھی کوئی جائزہ نہیں۔ مصنوعات کے صفحے سے یا آرڈر کے بعد ریٹ کریں۔",
    addAddressTitle: "پتہ شامل کریں", editAddressTitle: "پتہ ترمیم کریں", label: "لیبل", labelPh: "گھر، دکان…",
    address: "پتہ", setDefaultAddr: "ڈیفالٹ پتہ بنائیں", saveAddress: "پتہ محفوظ کریں",
    errAddressReq: "پتہ ضروری ہے۔", errCityReq: "شہر ضروری ہے۔",
    giftIntro: "ہماری بہترین مصنوعات کے تیار پیکس — ایک ٹیپ میں سب کارٹ میں شامل ہو جائے گا۔",
    addPackToCart: "پیک کارٹ میں ڈالیں", giftRibbon: "گفٹ پیک", giftSave: "{amount} بچائیں",
    giftUnavailable: "گفٹ پیکس ابھی دستیاب نہیں ہیں۔",
    notificationsTitle: "اطلاعات", noNotifications: "ابھی کوئی اطلاع نہیں۔", markAllRead: "سب پڑھا ہوا نشان لگائیں",
    notifOrderStatus: "آرڈر {number} اب {status} ہے",
    notifNewOffer: "نئی آفر: {title}", notifPriceDrop: "قیمت کم ہوئی: {name} اب {price}",
    khataTitle: "میرا کھاتہ", khataBalance: "کل واجب الادا", khataNote: "کھاتہ اسٹور سے کنفرم ہوتا ہے۔",
    khataEmpty: "ابھی کھاتے میں کوئی اندراج نہیں۔ بعد میں ادائیگی (کھاتہ) والے آرڈرز یہاں نظر آئیں گے۔",
    khataDebit: "آرڈر {number}",
    couponsTitle: "آفرز و کوپن",
    couponsIntro: "اسٹور کی آج کی آفرز۔ کوپن کوڈ ہے؟ رعایت کے لیے چیک آؤٹ پر لاگو کریں۔",
    useAtCheckout: "چیک آؤٹ پر استعمال کریں", noCoupons: "ابھی کوئی آفر نہیں۔ جلد دوبارہ دیکھیں۔",
    home: "ہوم", cart: "کارٹ", trackTab: "ٹریک",
    basket: "ٹوکری >>", newItems: "نئی اشیاء", myList: "میری فہرست", buyAgain: "دوبارہ خریدیں", offers: "آفرز",
    toastAddedToCart: "{name} کارٹ میں شامل ہو گیا", toastAdded: "کارٹ میں شامل ہو گیا",
    toastRemovedFav: "{name} پسندیدہ سے ہٹا دیا گیا", toastRemovedFavPlain: "پسندیدہ سے ہٹا دیا گیا",
    toastAddedFav: "{name} پسندیدہ میں شامل ہو گیا", toastAddedFavPlain: "پسندیدہ میں شامل ہو گیا",
    toastDefaultUpdated: "ڈیفالٹ پتہ اپڈیٹ ہو گیا", toastAddressDeleted: "پتہ حذف ہو گیا",
    toastAddressSaved: "پتہ محفوظ ہو گیا", toastProfileSaved: "پروفائل محفوظ ہو گئی",
    toastSavedFaster: "محفوظ ہو گیا۔ اب چیک آؤٹ تیز ہوگا۔",
    toastCartEmpty: "آپ کا کارٹ خالی ہے", toastItemsAdded: "اشیاء کارٹ میں شامل ہو گئیں",
    toastItemsSkipped: "{n} اشیاء شامل ہوئیں۔ چھوٹی گئیں (دستیاب نہیں): {names}",
    toastItemsUnavailable: "یہ اشیاء ابھی دستیاب نہیں ہیں",
    toastSavedMonthly: "آپ کی ماہانہ فہرست میں محفوظ ہو گیا",
    toastSavedMonthlySkipped: "{n} اشیاء ماہانہ فہرست میں محفوظ ہوئیں۔ چھوٹی گئیں (دستیاب نہیں): {names}",
    toastMonthlyCleared: "ماہانہ فہرست صاف ہو گئی",
    toastRateStars: "براہ کرم ستارے دبا کر ریٹ کریں",
    toastThanksReview: "آپ کے جائزے کا شکریہ", toastThanksRating: "ریٹنگ کا شکریہ",
    toastReviewDeleted: "جائزہ حذف ہو گیا", toastPackAdded: "{name} کارٹ میں شامل ہو گیا",
    toastOrderFailed: "آرڈر نہیں ہو سکا۔ براہ کرم دوبارہ کوشش کریں۔",
    toastOrderServerFail: "اسٹور سرور سے رابطہ نہیں ہوا۔ آپ یہ آرڈر واٹس ایپ پر بھی کر سکتے ہیں — آپ کے کارٹ کی تفصیل پیغام کے ساتھ جائے گی۔",
    toastSnapshot: "محفوظ شدہ اسٹور ڈیٹا دکھایا جا رہا ہے۔ کنیکٹ ہونے پر لائیو قیمتیں اپڈیٹ ہوں گی۔",
    voiceUnsupported: "اس ڈیوائس پر آواز سے تلاش سپورٹ نہیں ہے۔",
    voiceListening: "سن رہے ہیں… اب بولیں", voiceNoResult: "سنائی نہیں دیا۔ براہ کرم دوبارہ کوشش کریں۔",
    shareText: "{name} — {price} الکریم کیش اینڈ کیری، حاصل پور پر۔ یہاں آرڈر کریں: {link}",
    shareTextNoPrice: "{name} الکریم کیش اینڈ کیری، حاصل پور پر۔ یہاں آرڈر کریں: {link}",
    onboard1Title: "الکریم کیش اینڈ کیری میں خوش آمدید",
    onboard1Sub: "حاصل پور کی اپنی گروسری دکان، اب آپ کے فون پر۔",
    onboard2Title: "{n}+ مصنوعات خریدیں",
    onboard2Sub: "چاول، چائے، گھی، خشک میوہ جات، مصالحے اور بہت کچھ — ہر روز بہترین قیمتیں۔",
    onboard3Title: "کیش آن ڈیلیوری",
    onboard3Sub: "گھر بیٹھے آرڈر کریں، گروسری پہنچنے پر نقد ادائیگی کریں۔ حاصل پور میں ڈیلیوری، صبح 7 تا رات 11۔",
    onboard4Title: "اپنا آرڈر ٹریک کریں",
    onboard4Sub: "اپنے آرڈر کی حالت لائیو دیکھیں — آرڈر ہوا، کنفرم، پیک، ڈیلیور۔",
    goToScreen: "اسکرین {n} پر جائیں", bannerAria: "بینر {n}",
    whatsappQuestion: "السلام علیکم، میرے آرڈر کے بارے میں ایک سوال ہے۔",
    whatsappHelp: "السلام علیکم، میں الکریم کیش اینڈ کیری ایپ پر خریداری کر رہا ہوں اور مدد چاہیے۔",
    whatsappAsk: "السلام علیکم، میں اس کے بارے میں پوچھنا چاہتا ہوں: {name} ({unit})",
    whatsappOrderHead: "نیا آرڈر — {store}", whatsappCustomer: "کسٹمر: {name} ({phone})",
    whatsappDelivery: "ڈیلیوری", whatsappPickup: "پک اپ", whatsappTotal: "کل: {total}",
    decrease: "کم کریں", increase: "زیادہ کریں", favorite: "پسندیدہ",
  },
};
function t(key, vars) {
  let s = (STRINGS[state.lang] && STRINGS[state.lang][key]) || STRINGS.en[key] || key;
  if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll("{" + k + "}", String(v));
  return s;
}
function loadLang() {
  try { return localStorage.getItem(LANG_KEY) === "ur" ? "ur" : "en"; } catch { return "en"; }
}
function loadTheme() {
  try {
    const v = localStorage.getItem(THEME_KEY);
    return v === "dark" || v === "system" ? v : "light";
  } catch { return "light"; }
}
function displayName(p) {
  if (!p) return "";
  return state.lang === "ur" && p.urduName ? p.urduName : (p.name || "");
}

/* ---------------- State ---------------- */
const state = {
  products: [],
  categories: [],
  offers: [],
  settings: null,
  cart: loadCart(),           // { productId: qty }
  account: loadAccount(),     // { name, phone, addresses: [{id,label,address,city,isDefault}] }
  orders: loadOrders(),       // [{ number, date, phone, total, status, items: [{id,name,qty,price}] }]
  monthly: loadMonthly(),     // [{ id, name, qty }]
  points: loadPoints(),       // loyalty balance (number)
  favorites: loadFavorites(), // [productId]
  priceAlerts: loadPriceAlerts(), // [{ id, name, oldPrice, newPrice }]
  reviews: loadReviews(),     // [{ id, productId, stars, comment, date }]
  reviewStars: 0,             // product detail review form selection
  usePoints: false,           // checkout: redeem points toggle
  lang: loadLang(),           // "en" | "ur"
  theme: loadTheme(),         // "light" | "dark" | "system"
  notifications: loadNotifications(), // [{ id, type, title, body, date, read }]
  monthlySettings: loadMonthlySettings(), // { day: 1..28, lastOrderedMonth: "YYYY-MM" }
  coupon: null,               // checkout: { code, discount } after /api/coupons/validate
  paymentMethod: "cod",       // checkout: cod | jazzcash | easypaisa | khata
  slotDay: "today",           // checkout delivery slot day
  slotValue: "",              // checkout delivery slot label
  monthlyCheckout: false,     // true when checkout started from Place Monthly Order
  editingAddressId: null,
  screen: "home",
  stack: [],
  shopCategory: "all",
  shopBrand: "",
  shopQuery: "",
  shopSort: "featured",
  bannerIndex: 0,
  bannerTimer: null,
  detailId: null,
  detailQty: 1,
  fulfilment: "delivery",
  usingSnapshot: false,
  lastOrder: null,
};

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const rs = (n) => "Rs " + Number(n || 0).toLocaleString("en-PK");
const isPriced = (p) => typeof p.price === "number" && p.price > 0;
const isAvailable = (p) => p.inStock !== false && (typeof p.stock !== "number" || p.stock > 0);
const maxQty = (p) => Math.max(1, Math.min(50, typeof p.stock === "number" && p.stock > 0 ? p.stock : 50));
const imgUrl = (p) => {
  const src = p.image || (Array.isArray(p.images) && p.images[0]) || null;
  if (!src) return null;
  return src.startsWith("http") ? src : API_BASE + src;
};
/* Strip the banned phrase from API descriptions before display. */
const cleanDesc = (s) => String(s || "").replace(/\s*Price on WhatsApp\.?/gi, "").trim();
const productById = (id) => state.products.find((p) => p.id === id);
const categoryName = (id) => (state.categories.find((c) => c.id === id) || {}).name || id;
/* Real discount % from wasPrice/price — never invented. */
const discountPct = (p) =>
  isPriced(p) && typeof p.wasPrice === "number" && p.wasPrice > p.price
    ? Math.round(((p.wasPrice - p.price) / p.wasPrice) * 100)
    : 0;
const catProducts = (catId) => state.products.filter((p) => p.category === catId);
const catMaxOff = (catId) => catProducts(catId).reduce((m, p) => Math.max(m, discountPct(p)), 0);
/* Representative photo for a category: best discounted product first, then badged, then any with a photo. */
function catRepProduct(catId) {
  const list = catProducts(catId).filter((p) => imgUrl(p));
  if (!list.length) return null;
  return [...list].sort((a, b) =>
    discountPct(b) - discountPct(a) || (b.badge ? 1 : 0) - (a.badge ? 1 : 0))[0];
}
/* Short pack label for the orange unit badge: "1.5L + FREE Fanta small" → "1.5L". */
const shortUnit = (u) => String(u || "").split("+")[0].trim();
/* Tajir-style category picture: small grouped packshots (up to 4 real
   products of the category) padded on plain white. */
function catCollageHtml(catId, name) {
  const imgs = catProducts(catId).map((p) => imgUrl(p)).filter(Boolean).slice(0, 4);
  const off = catMaxOff(catId);
  const badge = off > 0 ? `<span class="cat-off">${esc(t("upToOff", { pct: off }))}</span>` : "";
  if (!imgs.length) {
    return `<span class="cat-collage single"><span class="cat-fallback">${esc((name || "?").trim().charAt(0))}</span>${badge}</span>`;
  }
  if (imgs.length === 1) {
    return `<span class="cat-collage single"><img src="${esc(imgs[0])}" alt="${esc(name)}" loading="lazy" onerror="this.remove()" />${badge}</span>`;
  }
  /* Uniform 2×2 mini-grid: categories with 2–3 photos get empty white
     cells so every card's picture area looks the same. */
  const cells = imgs.map((url) =>
    `<img src="${esc(url)}" alt="${esc(name)}" loading="lazy" onerror="this.remove()" />`).join("")
    + `<span></span>`.repeat(4 - imgs.length);
  return `<span class="cat-collage">${cells}${badge}</span>`;
}
/* Tajir-style category card: label on top, packshot collage below. */
function catCardHtml(c) {
  return `<button class="cat-card" data-category="${esc(c.id)}">
    <span class="cat-card-label">${esc(c.name)}</span>
    ${catCollageHtml(c.id, c.name)}
  </button>`;
}
const utilStarSvg = `<svg viewBox="0 0 24 24" width="44" height="44" fill="#f9a825"><path d="M12 2.5 14.9 8.6 21.5 9.5 16.7 14.1 17.9 20.7 12 17.5 6.1 20.7 7.3 14.1 2.5 9.5 9.1 8.6Z"/></svg>`;
const utilHeartSvg = `<svg viewBox="0 0 24 24" width="40" height="40" fill="#ffffff"><path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3.4 1-4.5 2.5C10.9 4 9.3 3 7.5 3A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z"/></svg>`;
const utilAgainSvg = `<svg viewBox="0 0 24 24" width="40" height="40" fill="none" stroke="#1e6fd9" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>`;
const utilBoltSvg = `<svg viewBox="0 0 24 24" width="40" height="40" fill="#ffd54f"><path d="M13 2 3 14h7l-1 8 10-12h-7l1-8z"/></svg>`;
/* Utility cards, Tajir style — first row of the home category grid. */
function utilCardsHtml() {
  return `
    <button class="cat-card util" data-nav="shop">
      <span class="cat-card-label">${esc(t("newItems"))}</span>
      <span class="util-ico">${utilStarSvg}</span>
    </button>
    <button class="cat-card util util-list" data-nav="account">
      <span class="cat-card-label">${esc(t("myList"))}</span>
      <span class="util-ico">${utilHeartSvg}</span>
    </button>
    <button class="cat-card util" data-nav="account">
      <span class="cat-card-label">${esc(t("buyAgain"))}</span>
      <span class="util-ico">${utilAgainSvg}</span>
    </button>
    <button class="cat-card util util-offers" data-nav="coupons">
      <span class="cat-card-label">${esc(t("offers"))}</span>
      <span class="util-ico">${utilBoltSvg}</span>
    </button>`;
}

/* ---------------- Data loading ---------------- */
async function fetchJson(url, options) {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), FETCH_TIMEOUT_MS);
  try {
    const res = await fetch(url, { ...options, signal: ctrl.signal });
    const data = await res.json().catch(() => null);
    return { status: res.status, data };
  } finally {
    clearTimeout(timer);
  }
}

async function loadData() {
  try {
    const [products, categories, offers, settings] = await Promise.all([
      fetchJson(API_BASE + "/api/products"),
      fetchJson(API_BASE + "/api/categories"),
      fetchJson(API_BASE + "/api/offers"),
      fetchJson(API_BASE + "/api/settings"),
    ]);
    if (!products.data || !Array.isArray(products.data.products)) throw new Error("bad products");
    state.products = products.data.products;
    state.categories = (categories.data && categories.data.categories) || [];
    state.offers = (offers.data && offers.data.offers) || [];
    state.settings = (settings.data && settings.data.settings) || null;
  } catch (err) {
    // Live fetch blocked (web-preview CORS / offline): use bundled snapshot.
    const snap = await fetchJson("data-snapshot.json");
    const d = snap.data || {};
    state.products = (d.products && d.products.products) || [];
    state.categories = (d.categories && d.categories.categories) || [];
    state.offers = (d.offers && d.offers.offers) || [];
    state.settings = (d.settings && d.settings.settings) || null;
    state.usingSnapshot = true;
  }
  // Category counts: trust API count, else compute from products.
  state.categories = state.categories.map((c) => ({
    ...c,
    count: typeof c.count === "number" ? c.count : state.products.filter((p) => p.category === c.id).length,
  }));
}

/* ---------------- Cart ---------------- */
function loadCart() {
  try {
    const raw = JSON.parse(localStorage.getItem(CART_KEY) || "{}");
    return raw && typeof raw === "object" ? raw : {};
  } catch { return {}; }
}
function saveCart() { localStorage.setItem(CART_KEY, JSON.stringify(state.cart)); }
function cartCount() { return Object.values(state.cart).reduce((a, q) => a + q, 0); }
function cartLines() {
  return Object.entries(state.cart)
    .map(([id, qty]) => ({ product: productById(id), qty }))
    .filter((l) => l.product && isPriced(l.product));
}
function cartTotals() {
  let subtotal = 0, savings = 0;
  for (const { product, qty } of cartLines()) {
    subtotal += product.price * qty;
    if (typeof product.wasPrice === "number" && product.wasPrice > product.price) {
      savings += (product.wasPrice - product.price) * qty;
    }
  }
  return { subtotal, savings, total: subtotal };
}
function setQty(id, qty) {
  const p = productById(id);
  if (!p) return;
  if (qty <= 0) delete state.cart[id];
  else state.cart[id] = Math.min(qty, maxQty(p));
  saveCart();
  updateCartBadges();
  // A validated coupon was priced on the old subtotal — clear it when the
  // cart changes so the shown discount is never stale. The server also
  // re-checks the coupon at order time.
  if (state.coupon) {
    removeCoupon(true);
    toast(t("couponCartChanged"));
    if (state.screen === "checkout") updateCheckoutTotals();
  }
}
function addToCart(id, qty) {
  setQty(id, (state.cart[id] || 0) + qty);
  const p = productById(id);
  toast(p ? t("toastAddedToCart", { name: displayName(p) }) : t("toastAdded"));
}

/* ---------------- Account / Orders / Monthly list (device-saved, no OTP) ---------------- */
function loadAccount() {
  try {
    const raw = JSON.parse(localStorage.getItem(ACCOUNT_KEY) || "null");
    if (raw && typeof raw === "object") {
      return { name: raw.name || "", phone: raw.phone || "", addresses: Array.isArray(raw.addresses) ? raw.addresses : [] };
    }
    // Seed from the older checkout-only customer record, if any.
    const legacy = JSON.parse(localStorage.getItem(CUSTOMER_KEY) || "null");
    if (legacy) {
      const addresses = legacy.address
        ? [{ id: newId(), label: "Home", address: legacy.address, city: legacy.city || "Hasilpur", isDefault: true }]
        : [];
      return { name: legacy.name || "", phone: legacy.phone || "", addresses };
    }
  } catch { /* ignore */ }
  return { name: "", phone: "", addresses: [] };
}
function saveAccount() {
  try {
    localStorage.setItem(ACCOUNT_KEY, JSON.stringify(state.account));
    const def = defaultAddress();
    // Mirror to the legacy key so older saved data stays consistent.
    localStorage.setItem(CUSTOMER_KEY, JSON.stringify({
      name: state.account.name || "", phone: state.account.phone || "",
      address: def ? def.address : "", city: def ? def.city : "Hasilpur",
    }));
  } catch { /* ignore */ }
}
function defaultAddress() {
  const list = state.account.addresses || [];
  return list.find((a) => a.isDefault) || list[0] || null;
}
function loadOrders() {
  try {
    const raw = JSON.parse(localStorage.getItem(ORDERS_KEY) || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch { return []; }
}
function saveOrders() { try { localStorage.setItem(ORDERS_KEY, JSON.stringify(state.orders)); } catch { /* ignore */ } }
function recordOrder(order, customer, lines, extra = {}) {
  const rec = {
    number: order.number,
    date: new Date().toISOString(),
    phone: customer.phone,
    total: order.total,
    status: "pending",
    paymentMethod: extra.paymentMethod || "cod",
    deliverySlot: extra.deliverySlot || "",
    items: lines.map(({ product, qty }) => ({ id: product.id, name: product.name, qty, price: product.price })),
  };
  state.orders = [rec, ...state.orders.filter((o) => o.number !== rec.number)].slice(0, 30);
  saveOrders();
}
function updateAccountFromOrder(customer) {
  const acc = state.account;
  acc.name = customer.name;
  acc.phone = customer.phone;
  if (state.fulfilment === "delivery" && customer.address) {
    const exists = acc.addresses.some((a) => a.address === customer.address && a.city === customer.city);
    if (!exists) {
      acc.addresses.push({ id: newId(), label: "Home", address: customer.address, city: customer.city, isDefault: acc.addresses.length === 0 });
    }
  }
  saveAccount();
}
function loadMonthly() {
  try {
    const raw = JSON.parse(localStorage.getItem(MONTHLY_KEY) || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch { return []; }
}
function saveMonthly() {
  try { localStorage.setItem(MONTHLY_KEY, JSON.stringify(state.monthly)); } catch { /* ignore */ }
  renderMonthlyBanner();
}
function saveItemsToMonthly(items) {
  const skipped = [];
  let saved = 0;
  for (const it of items || []) {
    const p = productById(it.id);
    if (!p || !isPriced(p)) { skipped.push(it.name || "Item"); continue; }
    const existing = state.monthly.find((m) => m.id === p.id);
    if (existing) existing.qty = Math.min(existing.qty + (it.qty || 1), maxQty(p));
    else state.monthly.push({ id: p.id, name: p.name, qty: Math.min(it.qty || 1, maxQty(p)) });
    saved++;
  }
  saveMonthly();
  toast(skipped.length
    ? t("toastSavedMonthlySkipped", { n: saved, names: skipped.join(", ") })
    : t("toastSavedMonthly"));
  if (state.screen === "account") renderMonthly();
}
function reorderItems(items) {
  const added = [], skipped = [];
  for (const it of items || []) {
    const p = productById(it.id);
    if (!p || !isPriced(p) || !isAvailable(p)) { skipped.push(it.name || (p && p.name) || "Item"); continue; }
    setQty(p.id, (state.cart[p.id] || 0) + (it.qty || 1));
    added.push(p.name);
  }
  refreshProductAreas();
  if (added.length) {
    navTo("cart");
    toast(skipped.length
      ? t("toastItemsSkipped", { n: added.length, names: skipped.join(", ") })
      : t("toastItemsAdded"));
  } else {
    toast(t("toastItemsUnavailable"));
  }
}
const STATUS_LABEL_KEYS = { pending: "stPending", confirmed: "stConfirmed", packed: "stPacked", delivered: "stDelivered", cancelled: "stCancelled" };
const statusLabel = (s) => t(STATUS_LABEL_KEYS[s] || "stPending");
const fmtDate = (iso) => {
  const d = new Date(iso);
  return isNaN(d) ? "" : d.toLocaleString("en-PK", { day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit" });
};
async function refreshOrderStatuses() {
  let changed = false;
  for (const o of state.orders.slice(0, 10)) {
    if (o.status === "delivered" || o.status === "cancelled") continue;
    try {
      const { status, data } = await fetchJson(`${API_BASE}/api/orders/track?number=${encodeURIComponent(o.number)}&phone=${encodeURIComponent(o.phone || "")}`);
      if (status === 200 && data && data.ok && data.order && data.order.status && data.order.status !== o.status) {
        o.status = data.order.status;
        changed = true;
        addNotification("order", t("notifOrderStatus", { number: o.number, status: statusLabel(o.status) }), "");
      }
    } catch { /* offline / web-preview CORS: keep last known status */ }
  }
  if (changed) {
    saveOrders();
    if (state.screen === "account") renderOrders();
    renderHomeReorder();
  }
}

/* ---------------- Loyalty points (device-saved) ---------------- */
function loadPoints() {
  const n = Number(localStorage.getItem(POINTS_KEY) || 0);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}
function savePoints() { try { localStorage.setItem(POINTS_KEY, String(state.points)); } catch { /* ignore */ } }
const pointsWorth = (pts) => Math.floor(pts / POINTS_REDEEM_BLOCK) * POINTS_REDEEM_VALUE;
/* Discount for the current cart if the customer chooses to redeem.
   Whole Rs-50 blocks of 100 points, never more than the cart total. */
function loyaltyDiscount(total) {
  if (!state.usePoints) return { discount: 0, pointsUsed: 0 };
  const discount = Math.min(pointsWorth(state.points), Math.max(0, total));
  const pointsUsed = discount > 0 ? Math.ceil(discount / POINTS_REDEEM_VALUE) * POINTS_REDEEM_BLOCK : 0;
  return { discount, pointsUsed };
}

/* ---------------- Favorites + price-drop alerts (in-app only) ---------------- */
function loadFavorites() {
  try {
    const raw = JSON.parse(localStorage.getItem(FAVORITES_KEY) || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch { return []; }
}
function saveFavorites() { try { localStorage.setItem(FAVORITES_KEY, JSON.stringify(state.favorites)); } catch { /* ignore */ } }
const isFavorite = (id) => state.favorites.includes(id);
function loadFavPrices() {
  try {
    const raw = JSON.parse(localStorage.getItem(FAV_PRICES_KEY) || "{}");
    return raw && typeof raw === "object" ? raw : {};
  } catch { return {}; }
}
function saveFavPrices(map) { try { localStorage.setItem(FAV_PRICES_KEY, JSON.stringify(map)); } catch { /* ignore */ } }
function loadPriceAlerts() {
  try {
    const raw = JSON.parse(localStorage.getItem(PRICE_ALERTS_KEY) || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch { return []; }
}
function savePriceAlerts() { try { localStorage.setItem(PRICE_ALERTS_KEY, JSON.stringify(state.priceAlerts)); } catch { /* ignore */ } }
function toggleFavorite(id) {
  const p = productById(id);
  if (isFavorite(id)) {
    state.favorites = state.favorites.filter((f) => f !== id);
    const prices = loadFavPrices();
    delete prices[id];
    saveFavPrices(prices);
    state.priceAlerts = state.priceAlerts.filter((a) => a.id !== id);
    savePriceAlerts();
    toast(p ? t("toastRemovedFav", { name: displayName(p) }) : t("toastRemovedFavPlain"));
  } else {
    state.favorites.push(id);
    if (p && isPriced(p)) {
      const prices = loadFavPrices();
      prices[id] = p.price;
      saveFavPrices(prices);
    }
    toast(p ? t("toastAddedFav", { name: displayName(p) }) : t("toastAddedFavPlain"));
  }
  saveFavorites();
  refreshProductAreas();
  renderPriceDropAlerts();
  if (state.screen === "account") renderFavorites();
  renderMoreProfile();
}
/* Compare live/snapshot prices with last-seen prices for favorites.
   A drop creates an in-app alert (banner + badge) until dismissed. */
function detectPriceDrops() {
  const prices = loadFavPrices();
  let pricesChanged = false, alertsChanged = false;
  for (const id of state.favorites) {
    const p = productById(id);
    if (!p || !isPriced(p)) continue;
    const last = prices[id];
    if (typeof last === "number" && p.price < last) {
      if (!state.priceAlerts.some((a) => a.id === id)) {
        state.priceAlerts.push({ id, name: p.name, oldPrice: last, newPrice: p.price });
        alertsChanged = true;
        addNotification("price", t("notifPriceDrop", { name: p.name, price: rs(p.price) }), "");
      }
    }
    if (prices[id] !== p.price) { prices[id] = p.price; pricesChanged = true; }
  }
  if (pricesChanged) saveFavPrices(prices);
  if (alertsChanged) savePriceAlerts();
}
function dismissPriceAlert(id) {
  state.priceAlerts = state.priceAlerts.filter((a) => a.id !== id);
  savePriceAlerts();
  renderPriceDropAlerts();
  renderMoreProfile();
  if (state.screen === "account") renderFavorites();
}

/* ---------------- Reviews (device-local; no reviews API exists) ---------------- */
function loadReviews() {
  try {
    const raw = JSON.parse(localStorage.getItem(REVIEWS_KEY) || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch { return []; }
}
function saveReviews() { try { localStorage.setItem(REVIEWS_KEY, JSON.stringify(state.reviews)); } catch { /* ignore */ } }
const reviewsFor = (productId) => state.reviews.filter((r) => r.productId === productId);
function avgStars(productId) {
  const list = reviewsFor(productId);
  if (!list.length) return null;
  return { avg: list.reduce((a, r) => a + r.stars, 0) / list.length, count: list.length };
}
function addReview(productId, stars, comment) {
  state.reviews.unshift({
    id: newId(), productId, stars: Math.max(1, Math.min(5, stars)),
    comment: String(comment || "").trim().slice(0, 300), date: new Date().toISOString(),
  });
  saveReviews();
}
const starSvg = `<svg viewBox="0 0 24 24" width="14" height="14"><path d="M12 2.5 14.9 8.6 21.5 9.5 16.7 14.1 17.9 20.7 12 17.5 6.1 20.7 7.3 14.1 2.5 9.5 9.1 8.6Z"/></svg>`;
function starsHtml(avg) {
  let out = "";
  for (let i = 1; i <= 5; i++) out += `<span class="${i <= Math.round(avg) ? "on" : ""}">${starSvg}</span>`;
  return `<span class="stars">${out}</span>`;
}

/* ---------------- Notifications (in-app center; real push needs Firebase) ---------------- */
function loadNotifications() {
  try {
    const raw = JSON.parse(localStorage.getItem(NOTIFICATIONS_KEY) || "[]");
    return Array.isArray(raw) ? raw : [];
  } catch { return []; }
}
function saveNotifications() { try { localStorage.setItem(NOTIFICATIONS_KEY, JSON.stringify(state.notifications)); } catch { /* ignore */ } }
function addNotification(type, title, body) {
  state.notifications = [{
    id: newId(), type, title, body, date: new Date().toISOString(), read: false,
  }, ...state.notifications].slice(0, 50);
  saveNotifications();
  updateBellBadge();
}
const unreadNotifications = () => state.notifications.filter((n) => !n.read).length;
function updateBellBadge() {
  const el = $("bellBadge");
  if (!el) return;
  const n = unreadNotifications();
  el.textContent = n;
  el.classList.toggle("hidden", n === 0);
}
function renderNotifications() {
  const el = $("notificationList");
  if (!el) return;
  el.innerHTML = state.notifications.length
    ? state.notifications.map((n) => `
      <div class="notif-item ${n.read ? "" : "unread"}">
        <div class="notif-body">
          <strong>${esc(n.title)}</strong>
          ${n.body ? `<p>${esc(n.body)}</p>` : ""}
          <span class="notif-date">${esc(fmtDate(n.date))}</span>
        </div>
        ${n.read ? "" : `<span class="notif-dot" aria-hidden="true"></span>`}
      </div>`).join("")
    : `<p class="empty-sub">${esc(t("noNotifications"))}</p>`;
}
/* New offers from the API that were not seen before → notification.
   First run seeds silently so existing offers do not spam a fresh install. */
function detectNewOffers() {
  let seen = null;
  try { seen = JSON.parse(localStorage.getItem(SEEN_OFFERS_KEY) || "null"); } catch { seen = null; }
  const ids = state.offers.map((o) => o.id).filter(Boolean);
  if (!Array.isArray(seen)) {
    try { localStorage.setItem(SEEN_OFFERS_KEY, JSON.stringify(ids)); } catch { /* ignore */ }
    return;
  }
  let changed = false;
  for (const o of state.offers) {
    if (o.id && !seen.includes(o.id)) {
      addNotification("offer", t("notifNewOffer", { title: o.title || "" }), o.text || "");
      seen.push(o.id);
      changed = true;
    }
  }
  if (changed) { try { localStorage.setItem(SEEN_OFFERS_KEY, JSON.stringify(seen)); } catch { /* ignore */ } }
}

/* ---------------- Delivery time slots (store hours 7am–11pm) ---------------- */
function fmtHour(h) {
  const suffix = h >= 12 ? "PM" : "AM";
  const hr = h % 12 === 0 ? 12 : h % 12;
  return `${hr}:00 ${suffix}`;
}
function slotLabel(startHour) {
  return `${fmtHour(startHour)} – ${fmtHour(startHour + SLOT_HOURS)}`;
}
/* Pure: 2-hour windows within store hours. For "today" only slots that
   have not started yet; for "tomorrow" all slots. */
function deliverySlotsFor(day, now) {
  const slots = [];
  for (let h = STORE_OPEN_HOUR; h + SLOT_HOURS <= STORE_CLOSE_HOUR; h += SLOT_HOURS) {
    if (day === "today") {
      const start = new Date(now);
      start.setHours(h, 0, 0, 0);
      if (start <= now) continue;
    }
    slots.push({ startHour: h, label: slotLabel(h) });
  }
  return slots;
}
function defaultSlot(now) {
  const today = deliverySlotsFor("today", now);
  if (today.length) return { day: "today", label: today[0].label };
  const tomorrow = deliverySlotsFor("tomorrow", now);
  return { day: "tomorrow", label: tomorrow.length ? tomorrow[0].label : "" };
}
function slotDisplay(day, label) {
  if (!label) return "";
  return `${day === "today" ? t("today") : t("tomorrow")} · ${label}`;
}

/* ---------------- Coupons ---------------- */
/* Pure maths: total after loyalty + coupon discounts, never below 0. */
function discountedTotal(subtotal, loyaltyDisc, couponDisc) {
  return Math.max(0, subtotal - Math.max(0, loyaltyDisc || 0) - Math.max(0, couponDisc || 0));
}
function couponDiscountAmount() {
  return state.coupon ? Math.max(0, state.coupon.discount || 0) : 0;
}
async function applyCoupon() {
  const input = $("couponInput");
  const code = (input ? input.value : "").trim().toUpperCase();
  const msgEl = $("couponMsg");
  if (!code) { if (msgEl) { msgEl.textContent = t("couponInvalid"); msgEl.className = "coupon-msg err"; } return; }
  const subtotal = cartTotals().total;
  const btn = $("couponApplyBtn");
  if (btn) { btn.disabled = true; btn.textContent = t("couponChecking"); }
  try {
    const { status, data } = await fetchJson(API_BASE + "/api/coupons/validate", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code, subtotal }),
    });
    if (status === 200 && data && data.ok) {
      state.coupon = { code: (data.coupon && data.coupon.code) || code, discount: Number(data.discount) || 0 };
      if (msgEl) { msgEl.textContent = t("couponApplied"); msgEl.className = "coupon-msg ok"; }
      toast(t("couponApplied"));
    } else {
      state.coupon = null;
      if (msgEl) { msgEl.textContent = (data && data.error) || t("couponInvalid"); msgEl.className = "coupon-msg err"; }
    }
  } catch (err) {
    state.coupon = null;
    if (msgEl) { msgEl.textContent = t("serverError"); msgEl.className = "coupon-msg err"; }
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = state.coupon ? t("applied") : t("apply"); }
    updateCheckoutTotals();
  }
}
function removeCoupon(silent) {
  if (!state.coupon) return;
  state.coupon = null;
  const input = $("couponInput");
  if (input) input.value = "";
  const msgEl = $("couponMsg");
  if (msgEl) { msgEl.textContent = ""; msgEl.className = "coupon-msg"; }
  if (!silent) toast(t("couponRemoved"));
}

/* ---------------- Voice search (Web Speech API) ---------------- */
function startVoiceSearch() {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { toast(t("voiceUnsupported")); return; }
  const input = $("shopSearch");
  const run = (lang, retried) => {
    const rec = new SR();
    rec.lang = lang;
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    let got = false;
    rec.onresult = (e) => {
      got = true;
      const text = e.results && e.results[0] && e.results[0][0] ? e.results[0][0].transcript : "";
      if (text) {
        state.shopQuery = text;
        if (input) input.value = text;
        renderShop();
      } else {
        toast(t("voiceNoResult"));
      }
    };
    rec.onerror = (e) => {
      if (!retried && e && (e.error === "language-not-supported" || e.error === "language-unavailable")) {
        run("en-US", true);
        return;
      }
      if (!got) toast(t("voiceNoResult"));
    };
    rec.onend = () => {};
    try {
      rec.start();
      toast(t("voiceListening"));
    } catch (err) {
      toast(t("voiceUnsupported"));
    }
  };
  run("ur-PK", false);
}

/* ---------------- Monthly rashan auto-order ---------------- */
function loadMonthlySettings() {
  try {
    const raw = JSON.parse(localStorage.getItem(MONTHLY_SETTINGS_KEY) || "null");
    if (raw && typeof raw === "object") {
      const day = Math.max(1, Math.min(28, Number(raw.day) || 1));
      return { day, lastOrderedMonth: raw.lastOrderedMonth || "" };
    }
  } catch { /* ignore */ }
  return { day: 1, lastOrderedMonth: "" };
}
function saveMonthlySettings() { try { localStorage.setItem(MONTHLY_SETTINGS_KEY, JSON.stringify(state.monthlySettings)); } catch { /* ignore */ } }
const monthKey = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
/* Pure: due when today is on/after the chosen day and this month's
   monthly order has not been placed yet. */
function monthlyDue(now, settings, listLength) {
  if (!listLength) return false;
  if (now.getDate() < settings.day) return false;
  return settings.lastOrderedMonth !== monthKey(now);
}
function renderMonthlyBanner() {
  const el = $("monthlyBanner");
  if (!el) return;
  const due = monthlyDue(new Date(), state.monthlySettings, state.monthly.length);
  el.classList.toggle("hidden", !due);
}
function placeMonthlyOrder() {
  if (!state.monthly.length) { toast(t("monthlyEmpty")); return; }
  const added = [], skipped = [];
  for (const it of state.monthly) {
    const p = productById(it.id);
    if (!p || !isPriced(p) || !isAvailable(p)) { skipped.push(it.name || (p && p.name) || "Item"); continue; }
    setQty(p.id, (state.cart[p.id] || 0) + (it.qty || 1));
    added.push(p.name);
  }
  refreshProductAreas();
  if (!added.length) { toast(t("toastItemsUnavailable")); return; }
  state.monthlyCheckout = true;
  navTo("checkout");
  if (skipped.length) toast(t("toastItemsSkipped", { n: added.length, names: skipped.join(", ") }));
}

/* ---------------- Khata (customer-side ledger, device-local) ---------------- */
function khataEntries(orders) {
  return (orders || []).filter((o) => o.paymentMethod === "khata");
}
function khataBalance(orders) {
  return khataEntries(orders).reduce((a, o) => a + (Number(o.total) || 0), 0);
}
function renderKhata() {
  const el = $("khataList");
  if (!el) return;
  $("khataBalance").textContent = rs(khataBalance(state.orders));
  const entries = khataEntries(state.orders);
  el.innerHTML = entries.length
    ? entries.map((o) => `
      <div class="khata-entry">
        <div>
          <strong>${esc(t("khataDebit", { number: o.number }))}</strong>
          <span class="khata-date">${esc(fmtDate(o.date))} · ${esc(statusLabel(o.status))}</span>
        </div>
        <strong class="khata-amount">${rs(o.total)}</strong>
      </div>`).join("")
    : `<p class="empty-sub">${esc(t("khataEmpty"))}</p>`;
}

/* ---------------- Theme (Light / Dark / System) ---------------- */
function applyTheme() {
  let dark = state.theme === "dark";
  if (state.theme === "system") {
    dark = !!(window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches);
  }
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute("content", dark ? "#17100c" : "#6d0f0f");
  document.querySelectorAll("#themeSeg .seg-btn").forEach((b) =>
    b.classList.toggle("active", b.dataset.theme === state.theme));
}
function setTheme(mode) {
  state.theme = mode;
  try { localStorage.setItem(THEME_KEY, mode); } catch { /* ignore */ }
  applyTheme();
}

/* ---------------- Language apply ---------------- */
function applyStaticStrings() {
  document.querySelectorAll("[data-i18n]").forEach((el) => {
    el.textContent = t(el.dataset.i18n);
  });
  document.querySelectorAll("[data-i18n-ph]").forEach((el) => {
    el.setAttribute("placeholder", t(el.dataset.i18nPh));
  });
  document.querySelectorAll("#langSeg .seg-btn").forEach((b) =>
    b.classList.toggle("active", b.dataset.lang === state.lang));
  const av = $("appVersion");
  if (av) av.textContent = t("appVersion", { v: "1.7.4" });
}
function setLanguage(lang) {
  state.lang = lang === "ur" ? "ur" : "en";
  try { localStorage.setItem(LANG_KEY, state.lang); } catch { /* ignore */ }
  document.documentElement.lang = state.lang;
  document.documentElement.dir = state.lang === "ur" ? "rtl" : "ltr";
  applyStaticStrings();
  renderAll();
  syncHeaderHeight();
}
function renderAll() {
  renderBanner();
  renderPriceDropAlerts();
  renderLoyaltyStrip();
  renderHomeReorder();
  renderMonthlyBanner();
  renderHomeCategories();
  renderHomeDeals();
  renderHomeGiftPacks();
  renderSeasonal();
  renderHomeOffers();
  renderHomeBest();
  renderHomeBrands();
  renderHomeProducts();
  renderHomeCatRows();
  renderCategories();
  renderShop();
  renderMore();
  renderNotifications();
  renderCoupons();
  renderKhata();
  if (state.screen === "cart") renderCart();
  if (state.screen === "checkout") renderCheckout();
  if (state.screen === "product" && state.detailId) renderDetail();
  if (state.screen === "account") renderAccount();
  if (state.screen === "giftpacks") renderGiftPacks();
  updateBellBadge();
  updateCartBadges();
}

/* ---------------- Coupons screen ---------------- */
function renderCoupons() {
  const el = $("couponList");
  if (!el) return;
  el.innerHTML = state.offers.length
    ? state.offers.map((o) => {
        const catId = offerCategory(o);
        const rep = catRepProduct(catId);
        const url = rep ? imgUrl(rep) : null;
        const photo = url
          ? `<img src="${esc(url)}" alt="${esc(o.title)}" loading="lazy" onerror="this.outerHTML='<div class=&quot;cat-fallback&quot;>${esc((o.title || "?").trim().charAt(0))}</div>'" />`
          : `<div class="cat-fallback">${esc((o.title || "?").trim().charAt(0))}</div>`;
        return `<div class="coupon-card">
          <span class="offer-photo">${photo}</span>
          <span class="offer-body">
            ${o.tag ? `<span class="offer-tag">${esc(o.tag)}</span>` : ""}
            <strong>${esc(o.title)}</strong>
            <p>${esc(o.text)}</p>
            <span class="offer-shop">${esc(t("useAtCheckout"))}</span>
          </span>
        </div>`;
      }).join("")
    : `<p class="empty-sub">${esc(t("noCoupons"))}</p>`;
}

/* ---------------- Share product ---------------- */
function shareProduct(p) {
  if (!p) return;
  const link = API_BASE;
  const text = isPriced(p)
    ? t("shareText", { name: p.name, price: rs(p.price), link })
    : t("shareTextNoPrice", { name: p.name, link });
  if (navigator.share) {
    navigator.share({ title: "Al-Kareem Cash & Carry", text }).catch(() => { /* user cancelled */ });
  } else {
    window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
  }
}

/* ---------------- Gift packs ---------------- */
function resolveGiftPacks() {
  const packs = [];
  for (const def of GIFT_PACKS) {
    const items = def.slugs.map((slug) => state.products.find((p) => p.slug === slug)).filter(Boolean);
    if (items.length !== def.slugs.length) continue;
    if (!items.every((p) => isPriced(p) && isAvailable(p))) continue;
    const price = items.reduce((a, p) => a + p.price, 0);
    const was = items.reduce((a, p) => a + (typeof p.wasPrice === "number" && p.wasPrice > p.price ? p.wasPrice : p.price), 0);
    packs.push({ ...def, items, price, savings: was - price, photo: imgUrl(items[0]) });
  }
  return packs;
}
function giftCardHtml(pack, full) {
  const itemsHtml = full
    ? `<ul class="gift-items">${pack.items.map((p) => `<li><span>${esc(p.name)}</span><span>${rs(p.price)}</span></li>`).join("")}</ul>`
    : "";
  return `<div class="gift-card">
    <div class="gift-photo">
      ${pack.photo ? `<img src="${esc(pack.photo)}" alt="${esc(pack.name)}" loading="lazy" onerror="this.remove()" />` : ""}
      <span class="gift-ribbon">${esc(t("giftRibbon"))}</span>
    </div>
    <div class="gift-body">
      <h3>${esc(pack.name)}</h3>
      <p class="gift-sub">${esc(pack.sub)}</p>
      ${itemsHtml}
      <div class="gift-price-row">
        <span class="gift-price">${rs(pack.price)}</span>
        ${pack.savings > 0 ? `<span class="gift-was">${rs(pack.price + pack.savings)}</span><span class="gift-save">${esc(t("giftSave", { amount: rs(pack.savings) }))}</span>` : ""}
      </div>
      <button class="btn btn-gold btn-block" data-add-pack="${esc(pack.id)}">${esc(t("addPackToCart"))}</button>
    </div>
  </div>`;
}
function renderHomeGiftPacks() {
  const packs = resolveGiftPacks();
  const wrap = $("giftPacksWrap");
  if (!packs.length) { wrap.classList.add("hidden"); return; }
  wrap.classList.remove("hidden");
  $("homeGiftPacks").innerHTML = packs.map((p) => giftCardHtml(p, false)).join("");
}
function renderGiftPacks() {
  const packs = resolveGiftPacks();
  $("giftPackList").innerHTML = packs.length
    ? packs.map((p) => giftCardHtml(p, true)).join("")
    : `<p class="empty-sub">${esc(t("giftUnavailable"))}</p>`;
}

/* ---------------- Rendering helpers ---------------- */
function imgHtml(p, cls) {
  const url = imgUrl(p);
  if (!url) return `<div class="p-img-fallback ${cls || ""}">${esc((p.name || "?").trim().charAt(0))}</div>`;
  return `<img src="${esc(url)}" alt="${esc(p.name)}" loading="lazy" onerror="this.outerHTML='<div class=&quot;p-img-fallback&quot;>${esc((p.name || "?").trim().charAt(0))}</div>'" />`;
}

function priceHtml(p) {
  if (!isPriced(p)) return "";
  let html = `<span class="p-price">${rs(p.price)}</span>`;
  let pill = "";
  if (typeof p.wasPrice === "number" && p.wasPrice > p.price) {
    html += `<span class="p-was">${rs(p.wasPrice)}</span>`;
    /* Small yellow "Save Rs X" pill under the price — real maths only. */
    pill = `<span class="save-pill">${esc(t("giftSave", { amount: rs(p.wasPrice - p.price) }))}</span>`;
  }
  return `<div class="p-price-row">${html}</div>${pill}`;
}

function stockHtml(p) {
  if (!isAvailable(p)) return `<span class="p-stock out">${esc(t("outOfStock"))}</span>`;
  if (typeof p.stock === "number" && p.stock <= 5) return `<span class="p-stock">${esc(t("onlyLeft", { n: p.stock }))}</span>`;
  return "";
}

/* Tajir-style quantity stepper: down/up arrows, qty in the centre box. */
const decSvg = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m6 9 6 6 6-6"/></svg>`;
const incSvg = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="m18 15-6-6-6 6"/></svg>`;

function actionHtml(p) {
  if (!isPriced(p)) return "";
  if (!isAvailable(p)) return `<button class="add-btn" disabled>${esc(t("outOfStock"))}</button>`;
  const qty = state.cart[p.id] || 0;
  if (qty > 0) {
    return `<div class="stepper">
      <button data-dec="${esc(p.id)}" aria-label="${esc(t("decrease"))}">${decSvg}</button>
      <span class="qty">${qty}</span>
      <button data-inc="${esc(p.id)}" aria-label="${esc(t("increase"))}">${incSvg}</button>
    </div>`;
  }
  return `<button class="add-btn" data-add="${esc(p.id)}">${esc(t("add"))}</button>`;
}

const heartSvg = `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3.4 1-4.5 2.5C10.9 4 9.3 3 7.5 3A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z"/></svg>`;
const shareSvg = `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4"/></svg>`;
function favBtnHtml(p) {
  return `<button class="fav-btn ${isFavorite(p.id) ? "active" : ""}" data-fav="${esc(p.id)}" aria-label="${esc(t("favorite"))}">${heartSvg}</button>`;
}
function productCard(p) {
  const unit = shortUnit(p.unit);
  /* Tajir card exactly: heart top-left ONLY, orange pack-size badge
     top-right, padded white packshot, black price, small save pill.
     No share icon and no OFFER/BESTSELLER pill on cards (owner
     Dec 6) — share lives on the product detail page only. */
  return `<article class="p-card">
    <div class="p-img-wrap" data-open="${esc(p.id)}">
      ${imgHtml(p)}
      ${unit ? `<span class="unit-badge">${esc(unit)}</span>` : ""}
      ${favBtnHtml(p)}
    </div>
    <div class="p-body" data-open="${esc(p.id)}">
      <span class="p-name">${esc(displayName(p))}</span>
      ${state.lang !== "ur" && p.urduName ? `<span class="p-urdu" dir="rtl" lang="ur">${esc(p.urduName)}</span>` : ""}
      ${(() => { const a = avgStars(p.id); return a ? `<span class="p-stars">${starsHtml(a.avg)} ${a.avg.toFixed(1)} (${a.count})</span>` : ""; })()}
      ${stockHtml(p)}
      ${priceHtml(p)}
    </div>
    <div class="p-actions">${actionHtml(p)}</div>
  </article>`;
}

function refreshProductAreas() {
  renderHomeProducts();
  renderHomeDeals();
  renderSeasonal();
  renderHomeBest();
  renderHomeCatRows();
  renderShop();
  if (state.screen === "product" && state.detailId) renderDetail();
  if (state.screen === "cart") renderCart();
}

/* ---------------- Home ---------------- */
/* Tajir-style banner slides: saturated full-bleed background per slide,
   bold headline, and real product packshots grouped in white tiles.
   The pill shows the real max discount of the category, or a plain
   "Premium Quality" label when the category has no discount — % is
   always computed from real wasPrice data, never invented. */
const BANNER_DEFS = [
  { cat: "rice", headline: "Rice Deals", sub: "Premium Basmati & Steam Rice", bg: "linear-gradient(120deg,#0e7a34,#1fa84a 60%,#35c463)" },
  /* Tea has a single product in the data, so the slide's other two
     packshot tiles are real chai companions (sugar + mithai) matched
     by name — every slide keeps the same 3-tile composition. */
  { cat: "tea", headline: "Tapal Danedar", sub: "Pakistan's Favourite Chai", bg: "linear-gradient(120deg,#8e1414,#c62828 60%,#e04444)", fill: ["Sugar", "Mithai"] },
  { cat: "dry-fruits", headline: "Premium Dry Fruits", sub: "Almonds, Cashews & More", bg: "linear-gradient(120deg,#7a4a00,#b7791f 60%,#d9a441)" },
];
const BANNER_BG_DEFAULT = "linear-gradient(120deg,#0e7a34,#1fa84a 60%,#35c463)";
/* Up to 3 real packshots of a category for the banner composite —
   best-discounted first, then badged, then any with a photo. */
function bannerPhotos(catId, lead, fillNames) {
  const list = catProducts(catId).filter((p) => imgUrl(p))
    .sort((a, b) => discountPct(b) - discountPct(a) || (b.badge ? 1 : 0) - (a.badge ? 1 : 0));
  const ordered = lead ? [lead, ...list.filter((p) => p.id !== lead.id)] : [...list];
  /* Categories with fewer than 3 photos (tea has one product) fill the
     remaining tiles with named real companion products so every slide
     shows the same balanced 3-tile composition. */
  for (const frag of fillNames || []) {
    if (ordered.length >= 3) break;
    const hit = state.products.find((p) =>
      imgUrl(p) && !ordered.some((o) => o.id === p.id) &&
      String(p.name || "").toLowerCase().includes(String(frag).toLowerCase()));
    if (hit) ordered.push(hit);
  }
  return ordered.slice(0, 3).map((p) => imgUrl(p));
}
function bannerSlides() {
  const slides = [];
  for (const def of BANNER_DEFS) {
    const rep = catRepProduct(def.cat);
    if (!rep) continue;
    slides.push({ ...def, photos: bannerPhotos(def.cat, rep, def.fill), off: catMaxOff(def.cat) });
  }
  if (slides.length < 2) {
    // Fallback: top discounted products as slides.
    const deals = state.products.filter((p) => discountPct(p) > 0 && imgUrl(p))
      .sort((a, b) => discountPct(b) - discountPct(a)).slice(0, 3);
    for (const p of deals) {
      if (slides.some((s) => s.cat === p.category)) continue;
      slides.push({ cat: p.category, headline: p.name, sub: categoryName(p.category), bg: BANNER_BG_DEFAULT, photos: bannerPhotos(p.category, p), off: discountPct(p) });
    }
  }
  return slides.slice(0, 3);
}
function bannerPillHtml(off) {
  return `<span class="banner-off">${esc(off > 0 ? t("upToOff", { pct: off }) : t("premiumQuality"))}</span>`;
}
function renderBanner() {
  const slides = bannerSlides();
  const wrap = $("bannerCarousel");
  if (!slides.length) {
    wrap.innerHTML = `<div class="banner-slide">
      <div class="banner-content"><h3>${esc(t("bannerFallbackTitle"))}</h3><p>${esc(t("bannerFallbackSub"))}</p>
      <button class="banner-cta" data-nav="shop">${esc(t("shopNow"))}</button></div></div>`;
    $("bannerDots").innerHTML = "";
    return;
  }
  wrap.innerHTML = slides.map((s) => `
    <div class="banner-slide" style="background:${esc(s.bg || BANNER_BG_DEFAULT)}">
      <div class="banner-content">
        ${bannerPillHtml(s.off)}
        <h3>${esc(s.headline)}</h3>
        <p>${esc(s.sub)}</p>
        <button class="banner-cta" data-category="${esc(s.cat)}">${esc(t("shopNow"))}</button>
      </div>
      <div class="banner-packs">${(s.photos || []).map((url) =>
        `<span class="banner-pack"><img src="${esc(url)}" alt="${esc(s.headline)}" loading="lazy" onerror="this.parentElement.remove()" /></span>`).join("")}</div>
    </div>`).join("");
  $("bannerDots").innerHTML = slides.map((_, i) =>
    `<button data-dot="${i}" class="${i === 0 ? "active" : ""}" aria-label="${esc(t("bannerAria", { n: i + 1 }))}"></button>`).join("");
  state.bannerIndex = 0;
  startBannerAuto();
}
/* In RTL, Chrome reports scrollLeft as negative — flip the sign so the
   carousels page the right way in Urdu too. */
const scrollSign = () => (document.documentElement.dir === "rtl" ? -1 : 1);
function bannerGo(i) {
  const wrap = $("bannerCarousel");
  const slides = wrap.querySelectorAll(".banner-slide");
  if (!slides.length) return;
  state.bannerIndex = ((i % slides.length) + slides.length) % slides.length;
  wrap.scrollTo({ left: scrollSign() * state.bannerIndex * wrap.clientWidth, behavior: "smooth" });
  syncBannerDots();
}
function syncBannerDots() {
  document.querySelectorAll("#bannerDots button").forEach((d, i) =>
    d.classList.toggle("active", i === state.bannerIndex));
}
function startBannerAuto() {
  clearInterval(state.bannerTimer);
  state.bannerTimer = setInterval(() => {
    if (state.screen !== "home") return;
    bannerGo(state.bannerIndex + 1);
  }, 4500);
}

function renderHomeCategories() {
  $("homeCategories").innerHTML = state.categories.length
    ? utilCardsHtml() + state.categories.map(catCardHtml).join("")
    : `<p class="empty-sub">${esc(t("noCategories"))}</p>`;
}

function offerCategory(o) {
  const t = `${o.title || ""} ${o.text || ""}`.toLowerCase();
  if (t.includes("rice")) return "rice";
  if (t.includes("tapal") || t.includes("chai") || t.includes("tea")) return "tea";
  if (t.includes("coca") || t.includes("fanta") || t.includes("juice")) return "beverages";
  if (t.includes("bottle")) return "drinkware";
  if (t.includes("mithai") || t.includes("sweet")) return "sweets";
  const first = state.categories[0];
  return first ? first.id : "all";
}
function renderHomeOffers() {
  $("homeOffers").innerHTML = state.offers.map((o) => {
    const catId = offerCategory(o);
    const rep = catRepProduct(catId);
    const url = rep ? imgUrl(rep) : null;
    const photo = url
      ? `<img src="${esc(url)}" alt="${esc(o.title)}" loading="lazy" onerror="this.outerHTML='<div class=&quot;cat-fallback&quot;>${esc((o.title || "?").trim().charAt(0))}</div>'" />`
      : `<div class="cat-fallback">${esc((o.title || "?").trim().charAt(0))}</div>`;
    return `<button class="offer-card" data-category="${esc(catId)}">
      <span class="offer-photo">${photo}</span>
      <span class="offer-body">
        ${o.tag ? `<span class="offer-tag">${esc(o.tag)}</span>` : ""}
        <strong>${esc(o.title)}</strong>
        <p>${esc(o.text)}</p>
        <span class="offer-shop">${esc(t("shopNowArrow"))}</span>
      </span>
    </button>`;
  }).join("") || `<p class="empty-sub">${esc(t("noOffers"))}</p>`;
}

function renderHomeDeals() {
  const deals = state.products
    .filter((p) => discountPct(p) > 0 && isAvailable(p))
    .sort((a, b) => discountPct(b) - discountPct(a))
    .slice(0, 8);
  $("homeDeals").innerHTML = deals.map(productCard).join("") || `<p class="empty-sub">${esc(t("noDeals"))}</p>`;
}

function renderHomeBest() {
  let best = state.products.filter((p) => p.badge === "Bestseller" && isPriced(p));
  if (best.length < 4) {
    const extra = state.products.filter((p) => p.badge && p.badge !== "Bestseller" && isPriced(p) && !best.includes(p));
    best = [...best, ...extra];
  }
  $("homeBest").innerHTML = best.slice(0, 8).map(productCard).join("") || `<p class="empty-sub">${esc(t("noBestSellers"))}</p>`;
}

function renderHomeBrands() {
  const counts = {};
  for (const p of state.products) if (p.brand) counts[p.brand] = (counts[p.brand] || 0) + 1;
  const brands = Object.keys(counts).sort((a, b) => counts[b] - counts[a] || a.localeCompare(b));
  $("homeBrands").innerHTML = brands.map((b) => `
    <button class="brand-tile" data-brand="${esc(b)}">
      <span class="brand-ico">${esc(b.trim().charAt(0))}</span>
      <span>${esc(b)}</span>
    </button>`).join("") || `<p class="empty-sub">${esc(t("noBrands"))}</p>`;
}

function renderHomeCatRows() {
  const preferred = ["rice", "dry-fruits", "spices", "ghee-oil"];
  let cats = preferred.map((id) => state.categories.find((c) => c.id === id)).filter(Boolean);
  if (cats.length < 4) {
    const rest = [...state.categories]
      .filter((c) => !cats.includes(c))
      .sort((a, b) => (b.count || 0) - (a.count || 0));
    cats = [...cats, ...rest].slice(0, 4);
  }
  $("homeCatRows").innerHTML = cats.map((c) => {
    const items = catProducts(c.id).slice(0, 8);
    if (!items.length) return "";
    return `<div class="section-head">
        <h2>${esc(c.name)}</h2>
        <button class="link-btn" data-category="${esc(c.id)}">${esc(t("seeAll"))}</button>
      </div>
      <div class="h-scroll">${items.map(productCard).join("")}</div>`;
  }).join("");
}

function renderHomeProducts() {
  const featured = state.products.filter((p) => isPriced(p) && isAvailable(p)).slice(0, 8);
  const list = featured.length ? featured : state.products.slice(0, 8);
  $("homeProducts").innerHTML = list.map(productCard).join("") || `<p class="empty-sub">${esc(t("noProducts"))}</p>`;
}

const fmtDateOnly = (iso) => {
  const d = new Date(iso);
  return isNaN(d) ? "" : d.toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "numeric" });
};
const checkSvg = `<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>`;
const chevronSvg = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6"/></svg>`;

function orderCardHtml(o, compact) {
  const itemCount = (o.items || []).reduce((a, i) => a + (i.qty || 0), 0);
  const names = (o.items || []).map((i) => `${i.name} × ${i.qty}`).join(", ");
  const delivered = o.status === "delivered";
  return `<div class="order-card ${compact ? "reorder-card" : ""}" data-track-order="${esc(o.number)}">
    <div class="oc-head">
      <span class="oc-date">${esc(fmtDateOnly(o.date))}</span>
      <span class="oc-chevron">${chevronSvg}</span>
    </div>
    <div class="oc-top">
      <span class="oc-num">${esc(o.number)}</span>
      <span class="status-pill ${esc(o.status || "pending")}">${delivered ? `<span class="oc-check">${checkSvg}</span>` : ""}${esc(statusLabel(o.status))}</span>
    </div>
    <div class="oc-meta">${esc(itemCount === 1 ? t("itemsCountOne") : t("itemsCount", { n: itemCount }))} · <strong class="oc-price">${rs(o.total)}</strong></div>
    ${!compact && o.deliverySlot ? `<div class="oc-meta">${esc(t("deliverySlotLabel", { slot: o.deliverySlot }))}</div>` : ""}
    ${compact ? "" : `<div class="oc-items">${esc(names)}</div>`}
    <div class="oc-actions">
      <button class="btn btn-gold" data-reorder="${esc(o.number)}">${esc(t("orderAgain"))}</button>
      ${compact ? "" : `<button class="btn btn-ghost" data-save-order-list="${esc(o.number)}">${esc(t("saveToMonthlyList"))}</button>`}
    </div>
  </div>`;
}
function renderHomeReorder() {
  const wrap = $("homeReorderWrap");
  if (!state.orders.length) { wrap.classList.add("hidden"); return; }
  wrap.classList.remove("hidden");
  $("homeReorder").innerHTML = state.orders.slice(0, 5).map((o) => orderCardHtml(o, true)).join("");
}
function renderSeasonal() {
  const wrap = $("seasonalWrap");
  if (!SEASONAL_SECTION_ENABLED) { wrap.classList.add("hidden"); return; }
  const items = state.products
    .filter((p) => SEASONAL_CATEGORIES.includes(p.category) && isPriced(p) && isAvailable(p))
    .sort((a, b) => discountPct(b) - discountPct(a) || (b.badge ? 1 : 0) - (a.badge ? 1 : 0))
    .slice(0, 10);
  if (!items.length) { wrap.classList.add("hidden"); return; }
  wrap.classList.remove("hidden");
  $("homeSeasonal").innerHTML = items.map(productCard).join("");
}
function renderPriceDropAlerts() {
  const el = $("priceDropAlerts");
  if (!state.priceAlerts.length) { el.innerHTML = ""; return; }
  const lines = state.priceAlerts.map((a) =>
    `<p>${esc(t("priceDropped", { name: a.name, newPrice: rs(a.newPrice), oldPrice: rs(a.oldPrice) }))}</p>`).join("");
  el.innerHTML = `<div class="drop-alert">
    <strong>${esc(t("priceDropAlert"))}</strong>
    ${lines}
    <button class="drop-close" data-dismiss-drops aria-label="Dismiss">×</button>
  </div>`;
}
function renderLoyaltyStrip() {
  $("loyaltyStripText").textContent = t("loyaltyStrip", { points: state.points });
}

/* ---------------- Categories ---------------- */
function renderCategories() {
  $("allCategories").innerHTML = state.categories.map(catCardHtml).join("")
    || `<p class="empty-sub">${esc(t("noCategories"))}</p>`;
}

/* ---------------- Shop ---------------- */
function renderShopChips() {
  const chips = [{ id: "all", name: t("all") }, ...state.categories];
  const brandChip = state.shopBrand
    ? `<button class="chip brand-chip" data-clear-brand>${esc(t("brandPrefix", { brand: state.shopBrand }))}</button>`
    : "";
  $("shopChips").innerHTML = brandChip + chips.map((c) => `
    <button class="chip ${state.shopCategory === c.id ? "active" : ""}" data-shop-cat="${esc(c.id)}">${esc(c.name)}</button>`).join("");
}
function filteredProducts() {
  let list = [...state.products];
  if (state.shopCategory !== "all") list = list.filter((p) => p.category === state.shopCategory);
  if (state.shopBrand) list = list.filter((p) => p.brand === state.shopBrand);
  const q = state.shopQuery.trim().toLowerCase();
  if (q) {
    list = list.filter((p) =>
      (p.name || "").toLowerCase().includes(q) ||
      (p.brand || "").toLowerCase().includes(q) ||
      (p.urduName || "").includes(state.shopQuery.trim()));
  }
  const priceOf = (p) => (isPriced(p) ? p.price : Number.POSITIVE_INFINITY);
  if (state.shopSort === "price-asc") list.sort((a, b) => priceOf(a) - priceOf(b));
  else if (state.shopSort === "price-desc") list.sort((a, b) => (isPriced(b) ? b.price : -1) - (isPriced(a) ? a.price : -1));
  else if (state.shopSort === "name") list.sort((a, b) => (a.name || "").localeCompare(b.name || ""));
  return list;
}
function renderShop() {
  renderShopChips();
  const list = filteredProducts();
  $("shopProducts").innerHTML = list.map(productCard).join("");
  $("shopEmpty").classList.toggle("hidden", list.length > 0);
}

/* ---------------- Product detail ---------------- */
function detailReviewsHtml(p) {
  const list = reviewsFor(p.id);
  const a = avgStars(p.id);
  const avgBlock = a
    ? `<div class="review-avg"><strong>${a.avg.toFixed(1)}</strong>${starsHtml(a.avg)}<span class="p-unit">${esc(a.count === 1 ? t("reviewCountOne") : t("reviewCount", { n: a.count }))}</span></div>`
    : `<p class="empty-sub">${esc(t("noReviews"))}</p>`;
  const items = list.map((r) => `
    <div class="review-item">
      <div class="ri-top">${starsHtml(r.stars)}<span class="ri-date">${esc(fmtDate(r.date))}</span></div>
      ${r.comment ? `<p>${esc(r.comment)}</p>` : ""}
    </div>`).join("");
  const picker = [1, 2, 3, 4, 5].map((n) =>
    `<button type="button" data-star="${n}" class="${n <= state.reviewStars ? "on" : ""}" aria-label="${n} stars"><svg viewBox="0 0 24 24" width="26" height="26"><path d="M12 2.5 14.9 8.6 21.5 9.5 16.7 14.1 17.9 20.7 12 17.5 6.1 20.7 7.3 14.1 2.5 9.5 9.1 8.6Z"/></svg></button>`).join("");
  return `<div class="detail-reviews">
    <h3>${esc(t("reviews"))}</h3>
    ${avgBlock}
    ${items}
    <div class="review-form">
      <h4>${esc(t("writeReview"))}</h4>
      <div class="star-picker">${picker}</div>
      <textarea id="reviewComment" rows="2" maxlength="300" placeholder="${esc(t("reviewPlaceholder"))}"></textarea>
      <button class="btn btn-gold btn-block" data-submit-review="${esc(p.id)}">${esc(t("submitReview"))}</button>
    </div>
  </div>`;
}
function renderDetail() {
  const p = productById(state.detailId);
  if (!p) { $("productDetail").innerHTML = `<p class="empty-sub">${esc(t("productNotFound"))}</p>`; return; }
  const priced = isPriced(p);
  const available = isAvailable(p);
  const inCart = state.cart[p.id] || 0;
  $("productDetail").innerHTML = `
    <div class="detail-img">${imgHtml(p)}${p.badge ? `<span class="p-badge">${esc(p.badge)}</span>` : ""}</div>
    <div class="detail-body">
      <div class="detail-fav-row">
        <h2>${esc(displayName(p))}</h2>
        <span class="detail-icon-btns">
          <button class="detail-share-btn" data-share="${esc(p.id)}" aria-label="${esc(t("share"))}">${shareSvg}</button>
          <button class="detail-fav-btn ${isFavorite(p.id) ? "active" : ""}" data-fav="${esc(p.id)}" aria-label="${esc(t("favorite"))}">${heartSvg}</button>
        </span>
      </div>
      ${state.lang !== "ur" && p.urduName ? `<p class="detail-urdu" dir="rtl" lang="ur">${esc(p.urduName)}</p>` : ""}
      <div class="detail-meta">
        ${p.brand ? `<span class="meta-chip">${esc(p.brand)}</span>` : ""}
        <span class="meta-chip">${esc(categoryName(p.category))}</span>
        ${p.unit ? `<span class="meta-chip">${esc(p.unit)}</span>` : ""}
      </div>
      ${priced ? `<div class="detail-price">${priceHtml(p)}</div>` : ""}
      ${stockHtml(p)}
      ${cleanDesc(p.desc) ? `<p class="detail-desc">${esc(cleanDesc(p.desc))}</p>` : ""}
      ${priced && available ? `
        <div class="detail-actions">
          <div class="stepper light">
            <button id="detailDec" aria-label="${esc(t("decrease"))}">${decSvg}</button>
            <span class="qty" id="detailQty">${state.detailQty}</span>
            <button id="detailInc" aria-label="${esc(t("increase"))}">${incSvg}</button>
          </div>
          <button class="btn btn-gold" id="detailAdd">${esc(inCart ? t("updateCart") : t("addToCart"))}</button>
        </div>` : ""}
      ${priced && !available ? `<button class="btn btn-ghost btn-block" disabled>${esc(t("outOfStock"))}</button>` : ""}
      ${!priced ? `<button class="btn btn-whatsapp btn-block" id="detailWhatsapp">${esc(t("askWhatsapp"))}</button>` : ""}
      ${detailReviewsHtml(p)}
    </div>`;
  const dec = $("detailDec"), inc = $("detailInc"), add = $("detailAdd"), wa = $("detailWhatsapp");
  if (dec) dec.addEventListener("click", () => { state.detailQty = Math.max(1, state.detailQty - 1); $("detailQty").textContent = state.detailQty; });
  if (inc) inc.addEventListener("click", () => { state.detailQty = Math.min(maxQty(p), state.detailQty + 1); $("detailQty").textContent = state.detailQty; });
  if (add) add.addEventListener("click", () => { setQty(p.id, state.detailQty); toast(t("toastAddedToCart", { name: displayName(p) })); refreshProductAreas(); });
  if (wa) wa.addEventListener("click", () => openWhatsapp(t("whatsappAsk", { name: p.name, unit: p.unit || "" })));
}

/* ---------------- Cart ---------------- */
function renderCart() {
  const lines = cartLines();
  $("cartEmpty").classList.toggle("hidden", lines.length > 0);
  $("cartSummary").classList.toggle("hidden", lines.length === 0);
  $("cartItems").innerHTML = lines.map(({ product: p, qty }) => `
    <div class="cart-line">
      ${imgHtml(p)}
      <div class="cart-line-info">
        <strong>${esc(displayName(p))}</strong>
        <span class="p-unit">${esc(p.unit || "")} · ${rs(p.price)}</span>
        <span class="cart-line-price">${rs(p.price * qty)}</span>
      </div>
      <div class="cart-line-right">
        <div class="stepper light">
          <button data-dec="${esc(p.id)}" aria-label="${esc(t("decrease"))}">${decSvg}</button>
          <span class="qty">${qty}</span>
          <button data-inc="${esc(p.id)}" aria-label="${esc(t("increase"))}">${incSvg}</button>
        </div>
        <button class="remove-btn" data-remove="${esc(p.id)}">${esc(t("remove"))}</button>
      </div>
    </div>`).join("");
  const ct = cartTotals();
  $("cartSubtotal").textContent = rs(ct.subtotal);
  $("cartTotal").textContent = rs(ct.total);
  $("cartSavingsRow").classList.toggle("hidden", ct.savings <= 0);
  $("cartSavings").textContent = rs(ct.savings);
  const remaining = FREE_DELIVERY_ABOVE - ct.total;
  const fdText = $("freeDeliveryText");
  if (remaining <= 0) {
    fdText.textContent = t("freeDeliveryHave");
    fdText.classList.add("free");
  } else {
    fdText.textContent = t("freeDeliveryMore", { amount: rs(remaining) });
    fdText.classList.remove("free");
  }
  const fill = $("freeDeliveryFill");
  fill.style.width = Math.min(100, Math.round((ct.total / FREE_DELIVERY_ABOVE) * 100)) + "%";
  fill.classList.toggle("full", remaining <= 0);
}
function updateCartBadges() {
  const n = cartCount();
  for (const id of ["headerCartBadge", "tabCartBadge"]) {
    const el = $(id);
    el.textContent = n;
    el.classList.toggle("hidden", n === 0);
  }
  updateCartBar();
}
/* Floating cart bar (Tajir style): pill above the tab bar while the cart
   has items — count + total on one side, "Basket >>" on the other.
   Hidden on the cart / checkout / success screens where it is redundant. */
function updateCartBar() {
  const bar = $("cartBar");
  if (!bar) return;
  const n = cartCount();
  const show = n > 0 && !["cart", "checkout", "success"].includes(state.screen);
  bar.classList.toggle("hidden", !show);
  document.body.classList.toggle("has-cart-bar", show);
  if (show) {
    $("cartBarCount").textContent = n === 1 ? t("itemsCountOne") : t("itemsCount", { n });
    /* Never paint "Rs 0" for a non-empty cart before products load —
       prices resolve through productById, so wait for the data. */
    if (state.products.length) $("cartBarTotal").textContent = rs(cartTotals().total);
  }
}

/* ---------------- Checkout ---------------- */
function updateCheckoutTotals() {
  const ct = cartTotals();
  const { discount, pointsUsed } = loyaltyDiscount(ct.total);
  const couponDisc = couponDiscountAmount();
  $("coItemsCount").textContent = cartCount();
  $("coSubtotal").textContent = rs(ct.total);
  const canRedeem = pointsWorth(state.points) > 0 && ct.total > 0;
  $("coLoyaltyRow").classList.toggle("hidden", !canRedeem);
  $("coLoyaltyLabel").textContent = t("loyaltyPointsLabel", { points: state.points, worth: rs(pointsWorth(state.points)) });
  const btn = $("coUsePointsBtn");
  btn.textContent = state.usePoints && discount > 0 ? t("usingPoints", { n: pointsUsed }) : t("usePoints");
  btn.classList.toggle("applied", state.usePoints && discount > 0);
  $("coDiscountRow").classList.toggle("hidden", discount <= 0);
  $("coDiscountLabel").textContent = t("loyaltyDiscount", { n: pointsUsed });
  $("coDiscount").textContent = "−" + rs(discount);
  const couponRow = $("coCouponRow");
  if (couponRow) {
    couponRow.classList.toggle("hidden", couponDisc <= 0);
    $("coCouponLabel").textContent = t("couponDiscountLabel", { code: state.coupon ? state.coupon.code : "" });
    $("coCouponDiscount").textContent = "−" + rs(couponDisc);
  }
  const removeBtn = $("couponRemoveBtn");
  if (removeBtn) removeBtn.classList.toggle("hidden", !state.coupon);
  $("coTotal").textContent = rs(discountedTotal(ct.total, discount, couponDisc));
  $("coDeliveryNote").textContent = ct.total >= FREE_DELIVERY_ABOVE
    ? t("deliveryNoteFree")
    : t("deliveryNoteCharges");
}
function renderSlots() {
  const wrap = $("slotFields");
  if (!wrap) return;
  wrap.classList.toggle("hidden", state.fulfilment !== "delivery");
  if (state.fulfilment !== "delivery") return;
  const now = new Date();
  const slots = deliverySlotsFor(state.slotDay, now);
  if (!slots.some((s) => s.label === state.slotValue)) {
    state.slotValue = slots.length ? slots[0].label : "";
  }
  document.querySelectorAll("#slotDaySeg .seg-btn").forEach((b) =>
    b.classList.toggle("active", b.dataset.slotDay === state.slotDay));
  $("slotChips").innerHTML = slots.length
    ? slots.map((s) => `<button type="button" class="slot-chip ${s.label === state.slotValue ? "active" : ""}" data-slot="${esc(s.label)}">${esc(s.label)}</button>`).join("")
    : `<p class="empty-sub">${esc(t("noSlotsToday"))}</p>`;
}
function paymentMethodLabel(method) {
  return { cod: t("payCod"), jazzcash: t("payJazzcash"), easypaisa: t("payEasypaisa"), khata: t("payKhata") }[method] || t("payCod");
}
function renderPaymentOptions() {
  const wrap = $("paymentOptions");
  if (!wrap) return;
  wrap.innerHTML = PAYMENT_METHODS.map((m) => `
    <button type="button" class="pay-option ${state.paymentMethod === m ? "active" : ""}" data-payment="${m}">
      <span class="pay-radio" aria-hidden="true"></span>
      <span>${esc(paymentMethodLabel(m))}</span>
    </button>`).join("");
  const note = $("paymentNote");
  if (note) {
    if (state.paymentMethod === "jazzcash" || state.paymentMethod === "easypaisa") {
      const num = state.paymentMethod === "jazzcash" ? JAZZCASH_NUMBER : EASYPAISA_NUMBER;
      note.textContent = num ? t("paySendTo", { number: num }) : t("payPendingNote");
      note.classList.remove("hidden");
    } else if (state.paymentMethod === "khata") {
      note.textContent = t("payKhataNote");
      note.classList.remove("hidden");
    } else {
      note.textContent = "";
      note.classList.add("hidden");
    }
  }
}
function renderCheckout() {
  const defSlot = defaultSlot(new Date());
  if (!state.slotValue) { state.slotDay = defSlot.day; state.slotValue = defSlot.label; }
  renderSlots();
  renderPaymentOptions();
  updateCheckoutTotals();
  const s = state.settings || {};
  const branches = [s.branch1, s.branch2].filter(Boolean);
  $("coBranch").innerHTML = branches.map((b) => `<option value="${esc(b)}">${esc(b)}</option>`).join("");
  // Prefill from the saved account (name, phone, default address).
  const acc = state.account;
  if (!$("coName").value) $("coName").value = acc.name || "";
  if (!$("coPhone").value) $("coPhone").value = acc.phone || "";
  const def = defaultAddress();
  if (def) {
    if (!$("coAddress").value) $("coAddress").value = def.address || "";
    if (def.city) $("coCity").value = def.city;
  }
  setFulfilment(state.fulfilment);
}
function setFulfilment(mode) {
  state.fulfilment = mode;
  document.querySelectorAll("#fulfilmentSeg .seg-btn").forEach((b) => b.classList.toggle("active", b.dataset.fulfilment === mode));
  $("deliveryFields").classList.toggle("hidden", mode !== "delivery");
  $("pickupFields").classList.toggle("hidden", mode !== "pickup");
  renderSlots();
}
function fieldError(id, msg) {
  const el = $(id);
  el.textContent = msg || "";
  el.classList.toggle("show", !!msg);
  return !msg;
}
function validateCheckout() {
  const name = $("coName").value.trim();
  const phone = $("coPhone").value.replace(/[\s-]/g, "");
  const address = $("coAddress").value.trim();
  const city = $("coCity").value.trim();
  const branch = $("coBranch").value;
  let ok = true;
  ok = fieldError("errName", name ? "" : t("errName")) && ok;
  ok = fieldError("errPhone", /^03\d{9}$/.test(phone) ? "" : t("errPhone")) && ok;
  if (state.fulfilment === "delivery") {
    ok = fieldError("errAddress", address ? "" : t("errAddress")) && ok;
    ok = fieldError("errCity", city ? "" : t("errCity")) && ok;
  } else {
    ok = fieldError("errBranch", branch ? "" : t("errBranch")) && ok;
  }
  return ok ? { name, phone, address, city, branch } : null;
}
function whatsappNumber() {
  return (state.settings && state.settings.whatsapp) || WHATSAPP_FALLBACK;
}
function openWhatsapp(message) {
  window.open(`https://wa.me/${whatsappNumber()}?text=${encodeURIComponent(message)}`, "_blank");
}
function whatsappOrderMessage(customer) {
  const lines = cartLines().map(({ product: p, qty }) => `• ${p.name} x${qty} — ${rs(p.price * qty)}`);
  const ct = cartTotals();
  const parts = [
    t("whatsappOrderHead", { store: (state.settings && state.settings.storeName) || "Al-Kareem Cash & Carry" }),
    customer ? t("whatsappCustomer", { name: customer.name, phone: customer.phone }) : "",
    state.fulfilment === "delivery"
      ? `${t("whatsappDelivery")}${customer ? ` — ${customer.address}, ${customer.city}` : ""}`
      : `${t("whatsappPickup")}${customer ? ` — ${customer.branch}` : ""}`,
    state.fulfilment === "delivery" && state.slotValue ? t("deliverySlotLabel", { slot: slotDisplay(state.slotDay, state.slotValue) }) : "",
    ...lines,
    t("whatsappTotal", { total: rs(ct.total) }),
    `${t("payment")}: ${paymentMethodLabel(state.paymentMethod)}`,
  ].filter(Boolean);
  return parts.join("\n");
}
async function placeOrder(evt) {
  evt.preventDefault();
  const customer = validateCheckout();
  if (!customer) return;
  const lines = cartLines();
  if (!lines.length) { toast(t("toastCartEmpty")); return; }
  const btn = $("placeOrderBtn");
  btn.disabled = true;
  btn.textContent = t("placingOrder");
  $("checkoutError").classList.add("hidden");
  const cartTotal = cartTotals().total;
  const loyalty = loyaltyDiscount(cartTotal);
  const slotText = state.fulfilment === "delivery" ? slotDisplay(state.slotDay, state.slotValue) : "";
  // The website API only accepts payment "cod"/"whatsapp" today, so the
  // chosen method rides in paymentMethod + the notes line (which the store
  // sees on the order) until the website accepts the new values.
  const noteParts = [$("coNotes").value.trim()];
  if (state.paymentMethod !== "cod") noteParts.push(`Payment: ${paymentMethodLabel(state.paymentMethod)}`);
  if (slotText) noteParts.push(`Delivery time: ${slotText}`);
  const payload = {
    customerName: customer.name,
    phone: customer.phone,
    address: state.fulfilment === "delivery" ? customer.address : "",
    city: state.fulfilment === "delivery" ? customer.city : "",
    fulfilment: state.fulfilment,
    branch: state.fulfilment === "pickup" ? customer.branch : "",
    payment: "cod",
    paymentMethod: state.paymentMethod,
    deliverySlot: slotText,
    couponCode: state.coupon ? state.coupon.code : "",
    notes: noteParts.filter(Boolean).join(" | "),
    items: lines.map(({ product, qty }) => ({ productId: product.id, qty })),
    loyaltyPointsUsed: loyalty.pointsUsed,
    loyaltyDiscount: loyalty.discount,
  };
  try {
    const { status, data } = await fetchJson(API_BASE + "/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (status === 201 && data && data.ok && data.order) {
      recordOrder(data.order, customer, lines, { paymentMethod: state.paymentMethod, deliverySlot: slotText });
      updateAccountFromOrder(customer);
      // Monthly auto-order: remember this month as done so the reminder hides.
      if (state.monthlyCheckout) {
        state.monthlySettings.lastOrderedMonth = monthKey(new Date());
        saveMonthlySettings();
        state.monthlyCheckout = false;
        renderMonthlyBanner();
      }
      // Loyalty: deduct redeemed points only now that the order succeeded,
      // then earn 1 point per Rs 100 of the order total.
      const earned = Math.floor((data.order.total || 0) / POINTS_EARN_PER_RS);
      state.points = Math.max(0, state.points - loyalty.pointsUsed) + earned;
      savePoints();
      state.usePoints = false;
      state.coupon = null;
      localStorage.setItem(LAST_ORDER_KEY, JSON.stringify({ number: data.order.number, phone: customer.phone }));
      state.lastOrder = { number: data.order.number, phone: customer.phone };
      state.cart = {};
      saveCart();
      updateCartBadges();
      renderHomeReorder();
      renderLoyaltyStrip();
      renderKhata();
      $("successOrderNumber").textContent = data.order.number;
      const payLine = state.paymentMethod === "cod"
        ? t("payCod")
        : paymentMethodLabel(state.paymentMethod) + (state.paymentMethod === "khata" ? "" : " — " + t("payPendingNote"));
      $("successTotal").textContent = t("successTotal", { total: rs(data.order.total) }) + " · " + payLine
        + (slotText ? " · " + t("deliverySlotLabel", { slot: slotText }) : "")
        + (earned > 0 ? " · " + t("earnedPoints", { n: earned }) : "");
      renderSuccessReviews(lines);
      navTo("success", { reset: true });
    } else {
      const msg = (data && data.error) || t("toastOrderFailed");
      showCheckoutError(msg);
    }
  } catch (err) {
    // Network/CORS failure (web preview): offer the WhatsApp route.
    showCheckoutError(t("toastOrderServerFail"));
  } finally {
    btn.disabled = false;
    btn.textContent = t("placeOrder");
  }
}
function showCheckoutError(msg) {
  const el = $("checkoutError");
  el.textContent = msg;
  el.classList.remove("hidden");
}

/* ---------------- Track ---------------- */
const STATUS_STEPS = [
  { key: "pending", labelKey: "stPending" },
  { key: "confirmed", labelKey: "stConfirmed" },
  { key: "packed", labelKey: "stPacked" },
  { key: "delivered", labelKey: "stDelivered" },
];
async function trackOrder(evt) {
  evt.preventDefault();
  const number = $("trackNumber").value.trim();
  const phone = $("trackPhone").value.replace(/[\s-]/g, "");
  const errEl = $("trackError");
  errEl.classList.add("hidden");
  $("trackResult").innerHTML = "";
  if (!number || !phone) {
    errEl.textContent = t("trackNeedBoth");
    errEl.classList.remove("hidden");
    return;
  }
  const btn = $("trackBtn");
  btn.disabled = true;
  btn.textContent = t("checking");
  try {
    const { status, data } = await fetchJson(`${API_BASE}/api/orders/track?number=${encodeURIComponent(number)}&phone=${encodeURIComponent(phone)}`);
    if (status === 200 && data && data.ok && data.order) {
      renderTrackResult(data.order);
    } else {
      errEl.textContent = t("orderNotFound");
      errEl.classList.remove("hidden");
    }
  } catch (err) {
    errEl.textContent = t("serverError");
    errEl.classList.remove("hidden");
  } finally {
    btn.disabled = false;
    btn.textContent = t("track");
  }
}
function renderTrackResult(order) {
  const cancelled = order.status === "cancelled";
  const idx = STATUS_STEPS.findIndex((s) => s.key === order.status);
  const steps = cancelled
    ? `<li class="cancelled"><span class="dot"></span>${esc(t("stCancelled"))}</li>`
    : STATUS_STEPS.map((s, i) => {
        const cls = i < idx ? "done" : i === idx ? "current" : "";
        return `<li class="${cls}"><span class="dot"></span>${esc(t(s.labelKey))}</li>`;
      }).join("");
  const items = (order.items || []).map((i) => `
    <div class="sum-row"><span>${esc(i.name)} × ${i.qty}</span><span>${i.price !== null && i.price !== undefined ? rs(i.lineTotal) : ""}</span></div>`).join("");
  const placed = order.createdAt ? new Date(order.createdAt).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" }) : "";
  const local = state.orders.find((o) => o.number === order.number);
  const payText = local && local.paymentMethod ? paymentMethodLabel(local.paymentMethod) : t("payCod");
  const slotText = local && local.deliverySlot ? " · " + t("deliverySlotLabel", { slot: local.deliverySlot }) : "";
  $("trackResult").innerHTML = `
    <div class="track-card">
      <h3>${esc(t("orderNumber"))} ${esc(order.number)}</h3>
      <p class="track-meta">${placed ? esc(t("placed", { date: placed })) + " · " : ""}${order.fulfilment === "pickup" ? esc(t("pickup")) : esc(t("delivery"))} · ${esc(payText)}${esc(slotText)}</p>
      <ul class="timeline">${steps}</ul>
      <div class="track-items">
        ${items}
        <div class="sum-row total"><span>${esc(t("total"))}</span><strong>${rs(order.total)}</strong></div>
      </div>
    </div>`;
}

/* ---------------- More ---------------- */
function renderMore() {
  const s = state.settings;
  if (!s) return;
  $("moreStoreName").textContent = s.storeName || "Al-Kareem Cash & Carry";
  $("moreHours").textContent = s.hours || "";
  $("moreBranch1").textContent = s.branch1 || "";
  $("moreBranch2").textContent = s.branch2 || "";
  $("morePhones").textContent = (s.phones || []).join(" · ");
  $("moreDeliveryNote").textContent = s.deliveryNote || "";
  if (s.announcement) {
    const el = $("announcement");
    el.textContent = s.announcement;
    el.classList.remove("hidden");
    syncHeaderHeight();
  }
  renderMoreProfile();
}
function renderMoreProfile() {
  const acc = state.account;
  const initial = (acc.name || "G").trim().charAt(0).toUpperCase() || "G";
  $("moreAvatar").textContent = initial;
  $("moreProfileName").textContent = acc.name || t("myAccount");
  $("moreProfileSub").textContent = acc.phone || t("addNumberFaster");
  const badge = $("moreFavBadge");
  badge.textContent = state.priceAlerts.length;
  badge.classList.toggle("hidden", state.priceAlerts.length === 0);
}

/* ---------------- My Account ---------------- */
function renderAccount() {
  const acc = state.account;
  const initial = (acc.name || "G").trim().charAt(0).toUpperCase() || "G";
  $("accountAvatar").textContent = initial;
  $("accountDisplayName").textContent = acc.name || t("guest");
  $("accountDisplayPhone").textContent = acc.phone || t("noNumberSaved");
  if (document.activeElement !== $("accName")) $("accName").value = acc.name || "";
  if (document.activeElement !== $("accPhone")) $("accPhone").value = acc.phone || "";
  $("pointsBalance").textContent = t("pointsBalance", { n: state.points });
  $("pointsWorth").textContent = t("pointsWorth", { amount: rs(pointsWorth(state.points)) });
  renderAddresses();
  renderFavorites();
  renderMonthly();
  renderOrders();
  renderMyReviews();
  refreshOrderStatuses();
}
function renderAddresses() {
  const list = state.account.addresses || [];
  $("addressList").innerHTML = list.length ? list.map((a) => `
    <div class="address-card">
      <div class="addr-top">
        <strong>${esc(a.label || t("address"))}</strong>
        ${a.isDefault ? `<span class="default-pill">${esc(t("defaultPill"))}</span>` : ""}
      </div>
      <p>${esc(a.address)}, ${esc(a.city)}</p>
      <div class="address-actions">
        <button class="act-edit" data-addr-edit="${esc(a.id)}">${esc(t("edit"))}</button>
        ${a.isDefault ? "" : `<button class="act-default" data-addr-default="${esc(a.id)}">${esc(t("setDefault"))}</button>`}
        <button class="act-delete" data-addr-delete="${esc(a.id)}">${esc(t("delete"))}</button>
      </div>
    </div>`).join("")
    : `<p class="empty-sub">${esc(t("noAddresses"))}</p>`;
}
function renderAddressForm() {
  const a = state.editingAddressId
    ? (state.account.addresses || []).find((x) => x.id === state.editingAddressId)
    : null;
  $("addressFormTitle").textContent = a ? t("editAddressTitle") : t("addAddressTitle");
  $("addrLabel").value = a ? (a.label || "") : "";
  $("addrText").value = a ? (a.address || "") : "";
  $("addrCity").value = a ? (a.city || "Hasilpur") : "Hasilpur";
  $("addrDefault").checked = a ? !!a.isDefault : (state.account.addresses || []).length === 0;
  fieldError("addrErrText", "");
  fieldError("addrErrCity", "");
}
function renderFavorites() {
  const badge = $("favBadge");
  badge.textContent = state.priceAlerts.length;
  badge.classList.toggle("hidden", state.priceAlerts.length === 0);
  const favs = state.favorites.map(productById).filter(Boolean);
  $("favoritesList").innerHTML = favs.length
    ? `<div class="product-grid">${favs.map(productCard).join("")}</div>`
    : `<p class="empty-sub">${esc(t("noFavorites"))}</p>`;
}
function renderMonthly() {
  const el = $("monthlyList");
  const dayOptions = Array.from({ length: 28 }, (_, i) => i + 1)
    .map((d) => `<option value="${d}" ${d === state.monthlySettings.day ? "selected" : ""}>${d}</option>`).join("");
  const settingsHtml = `<div class="monthly-settings">
      <label class="field">
        <span>${esc(t("monthlyDay"))}</span>
        <select id="monthlyDaySelect">${dayOptions}</select>
        <small class="field-hint">${esc(t("monthlyDayNote"))}</small>
      </label>
    </div>`;
  if (!state.monthly.length) {
    el.innerHTML = `<p class="empty-sub">${esc(t("monthlyEmpty"))}</p>` + settingsHtml;
    bindMonthlySettings();
    return;
  }
  const lines = state.monthly.map((m) => {
    const p = productById(m.id);
    if (!p) {
      return `<div class="cart-line">
        <div class="p-img-fallback">${esc((m.name || "?").trim().charAt(0))}</div>
        <div class="cart-line-info"><strong>${esc(m.name || "Item")}</strong><span class="p-unit">${esc(t("noLongerAvailable"))}</span></div>
        <div class="cart-line-right"><button class="remove-btn" data-ml-remove="${esc(m.id)}">${esc(t("remove"))}</button></div>
      </div>`;
    }
    return `<div class="cart-line">
      ${imgHtml(p)}
      <div class="cart-line-info">
        <strong>${esc(displayName(p))}</strong>
        <span class="p-unit">${esc(p.unit || "")}${isPriced(p) ? " · " + rs(p.price) : ""}</span>
        ${isPriced(p) ? `<span class="cart-line-price">${rs(p.price * m.qty)}</span>` : ""}
      </div>
      <div class="cart-line-right">
        <div class="stepper light">
          <button data-ml-dec="${esc(p.id)}" aria-label="${esc(t("decrease"))}">${decSvg}</button>
          <span class="qty">${m.qty}</span>
          <button data-ml-inc="${esc(p.id)}" aria-label="${esc(t("increase"))}">${incSvg}</button>
        </div>
        <button class="remove-btn" data-ml-remove="${esc(p.id)}">${esc(t("remove"))}</button>
      </div>
    </div>`;
  }).join("");
  el.innerHTML = lines + settingsHtml + `<div class="monthly-actions">
    <button class="btn btn-gold" id="monthlyPlaceBtn">${esc(t("placeMonthlyOrder"))}</button>
    <button class="btn btn-ghost" id="monthlyAddAllBtn">${esc(t("addAllToCart"))}</button>
    <button class="btn btn-ghost" id="monthlyClearBtn">${esc(t("clearList"))}</button>
  </div>`;
  bindMonthlySettings();
  $("monthlyPlaceBtn").addEventListener("click", placeMonthlyOrder);
  $("monthlyAddAllBtn").addEventListener("click", () => reorderItems(state.monthly));
  $("monthlyClearBtn").addEventListener("click", () => {
    state.monthly = [];
    saveMonthly();
    renderMonthly();
    renderMonthlyBanner();
    toast(t("toastMonthlyCleared"));
  });
}
function bindMonthlySettings() {
  const sel = $("monthlyDaySelect");
  if (!sel) return;
  sel.addEventListener("change", () => {
    state.monthlySettings.day = Math.max(1, Math.min(28, Number(sel.value) || 1));
    saveMonthlySettings();
    renderMonthlyBanner();
  });
}
function renderOrders() {
  $("orderHistory").innerHTML = state.orders.length
    ? state.orders.map((o) => orderCardHtml(o, false)).join("")
    : `<p class="empty-sub">${esc(t("noOrders"))}</p>`;
}
function renderMyReviews() {
  $("myReviews").innerHTML = state.reviews.length
    ? state.reviews.map((r) => {
        const p = productById(r.productId);
        return `<div class="review-item">
          <div class="ri-top">
            <strong>${esc(p ? p.name : "Product")}</strong>
            <span class="ri-date">${esc(fmtDate(r.date))}</span>
          </div>
          <div class="ri-top" style="margin-top:4px">
            ${starsHtml(r.stars)}
            <button class="my-review-del" data-review-delete="${esc(r.id)}">${esc(t("delete"))}</button>
          </div>
          ${r.comment ? `<p>${esc(r.comment)}</p>` : ""}
        </div>`;
      }).join("")
    : `<p class="empty-sub">${esc(t("noMyReviews"))}</p>`;
}
function renderSuccessReviews(lines) {
  const el = $("successReviews");
  if (!lines.length) { el.innerHTML = ""; return; }
  el.innerHTML = `<p class="success-rate-title">${esc(t("rateItems"))}</p>` + lines.map(({ product: p }) => {
    const picker = [1, 2, 3, 4, 5].map((n) =>
      `<button type="button" data-rate-star="${n}" data-rate-item="${esc(p.id)}" aria-label="${n} stars"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M12 2.5 14.9 8.6 21.5 9.5 16.7 14.1 17.9 20.7 12 17.5 6.1 20.7 7.3 14.1 2.5 9.5 9.1 8.6Z"/></svg></button>`).join("");
    return `<div class="rate-row"><span class="rr-name">${esc(displayName(p))}</span><span class="star-picker">${picker}</span></div>`;
  }).join("");
}

/* ---------------- Account prompt (first time) ---------------- */
function maybeShowAccountPrompt() {
  let shown = false;
  try { shown = localStorage.getItem(ACCOUNT_PROMPT_KEY) === "1"; } catch { /* ignore */ }
  if (shown || state.account.phone) return;
  $("promptName").value = state.account.name || "";
  $("promptPhone").value = "";
  fieldError("promptErrPhone", "");
  $("accountPrompt").classList.remove("hidden");
}
function closeAccountPrompt() {
  try { localStorage.setItem(ACCOUNT_PROMPT_KEY, "1"); } catch { /* ignore */ }
  $("accountPrompt").classList.add("hidden");
}

/* ---------------- Navigation ---------------- */
const TAB_SCREENS = ["home", "categories", "cart", "track", "more"];
const tabForScreen = (screen) => (["account", "address", "notifications", "coupons", "khata"].includes(screen) ? "more" : screen);
const WA_FLOAT_SCREENS = ["home", "shop", "product"];
function syncWaFloat() {
  $("waFloatBtn").classList.toggle("hidden", !WA_FLOAT_SCREENS.includes(state.screen));
}
/* WhatsApp float: hide while scrolling down so it never sits over
   card content or description text mid-scroll; show again on
   scroll-up or shortly after scrolling stops. */
let waLastScrollY = 0, waScrollTimer = null;
window.addEventListener("scroll", () => {
  const btn = $("waFloatBtn");
  if (!btn || btn.classList.contains("hidden")) return;
  const y = window.scrollY;
  if (y > waLastScrollY + 6 && y > 140) btn.classList.add("wa-scroll-hidden");
  else if (y < waLastScrollY - 6) btn.classList.remove("wa-scroll-hidden");
  waLastScrollY = y;
  clearTimeout(waScrollTimer);
  waScrollTimer = setTimeout(() => btn.classList.remove("wa-scroll-hidden"), 700);
}, { passive: true });
function navTo(screen, opts = {}) {
  if (opts.reset || TAB_SCREENS.includes(screen)) state.stack = [];
  else if (state.screen !== screen) state.stack.push(state.screen);
  state.screen = screen;
  document.querySelectorAll(".screen").forEach((el) => el.classList.toggle("active", el.id === "screen-" + screen));
  document.querySelectorAll(".tab").forEach((el) => el.classList.toggle("active", el.dataset.nav === tabForScreen(screen)));
  window.scrollTo(0, 0);
  syncWaFloat();
  updateCartBar();
  if (screen === "cart") renderCart();
  if (screen === "checkout") renderCheckout();
  if (screen === "shop") renderShop();
  if (screen === "product") renderDetail();
  if (screen === "account") renderAccount();
  if (screen === "address") renderAddressForm();
  if (screen === "giftpacks") renderGiftPacks();
  if (screen === "notifications") renderNotifications();
  if (screen === "coupons") renderCoupons();
  if (screen === "khata") renderKhata();
}
function goBack() {
  const prev = state.stack.pop() || "home";
  state.screen = prev;
  document.querySelectorAll(".screen").forEach((el) => el.classList.toggle("active", el.id === "screen-" + prev));
  document.querySelectorAll(".tab").forEach((el) => el.classList.toggle("active", el.dataset.nav === tabForScreen(prev)));
  window.scrollTo(0, 0);
  syncWaFloat();
  updateCartBar();
  if (prev === "account") renderAccount();
  refreshProductAreas();
}
function openProduct(id) {
  state.detailId = id;
  state.reviewStars = 0;
  const p = productById(id);
  state.detailQty = Math.max(1, state.cart[id] || 1);
  if (p) state.detailQty = Math.min(state.detailQty, maxQty(p));
  navTo("product");
}
function openCategory(id) {
  state.shopCategory = id;
  state.shopBrand = "";
  state.shopQuery = "";
  $("shopSearch").value = "";
  navTo("shop");
}
function openBrand(brand) {
  state.shopBrand = brand;
  state.shopCategory = "all";
  state.shopQuery = "";
  $("shopSearch").value = "";
  navTo("shop");
}

/* ---------------- Toast ---------------- */
let toastTimer = null;
function toast(msg) {
  const el = $("toast");
  el.textContent = msg;
  el.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add("hidden"), 2200);
}

/* ---------------- Header height sync ---------------- */
function syncHeaderHeight() {
  const h = $("appHeader").offsetHeight;
  document.documentElement.style.setProperty("--header-h", h + "px");
}

/* ---------------- Events ---------------- */
function bindEvents() {
  document.addEventListener("click", (e) => {
    const share = e.target.closest("[data-share]");
    if (share) { shareProduct(productById(share.dataset.share)); return; }
    const fav = e.target.closest("[data-fav]");
    if (fav) { toggleFavorite(fav.dataset.fav); return; }
    const reorder = e.target.closest("[data-reorder]");
    if (reorder) {
      const o = state.orders.find((x) => x.number === reorder.dataset.reorder);
      if (o) reorderItems(o.items);
      return;
    }
    const saveList = e.target.closest("[data-save-order-list]");
    if (saveList) {
      const o = state.orders.find((x) => x.number === saveList.dataset.saveOrderList);
      if (o) saveItemsToMonthly(o.items);
      return;
    }
    const trackOrd = e.target.closest("[data-track-order]");
    if (trackOrd) {
      const o = state.orders.find((x) => x.number === trackOrd.dataset.trackOrder);
      if (o) {
        $("trackNumber").value = o.number;
        $("trackPhone").value = o.phone || state.account.phone || "";
        navTo("track");
        trackOrder({ preventDefault() {} });
      }
      return;
    }
    const addrEdit = e.target.closest("[data-addr-edit]");
    if (addrEdit) { state.editingAddressId = addrEdit.dataset.addrEdit; navTo("address"); return; }
    const addrDefault = e.target.closest("[data-addr-default]");
    if (addrDefault) {
      state.account.addresses.forEach((a) => { a.isDefault = a.id === addrDefault.dataset.addrDefault; });
      saveAccount();
      renderAddresses();
      toast(t("toastDefaultUpdated"));
      return;
    }
    const addrDelete = e.target.closest("[data-addr-delete]");
    if (addrDelete) {
      const wasDefault = (state.account.addresses.find((a) => a.id === addrDelete.dataset.addrDelete) || {}).isDefault;
      state.account.addresses = state.account.addresses.filter((a) => a.id !== addrDelete.dataset.addrDelete);
      if (wasDefault && state.account.addresses.length) state.account.addresses[0].isDefault = true;
      saveAccount();
      renderAddresses();
      toast(t("toastAddressDeleted"));
      return;
    }
    const mlInc = e.target.closest("[data-ml-inc]");
    if (mlInc) {
      const m = state.monthly.find((x) => x.id === mlInc.dataset.mlInc);
      const p = productById(mlInc.dataset.mlInc);
      if (m && p) { m.qty = Math.min(m.qty + 1, maxQty(p)); saveMonthly(); renderMonthly(); }
      return;
    }
    const mlDec = e.target.closest("[data-ml-dec]");
    if (mlDec) {
      const m = state.monthly.find((x) => x.id === mlDec.dataset.mlDec);
      if (m) {
        m.qty -= 1;
        if (m.qty <= 0) state.monthly = state.monthly.filter((x) => x.id !== m.id);
        saveMonthly();
        renderMonthly();
      }
      return;
    }
    const mlRemove = e.target.closest("[data-ml-remove]");
    if (mlRemove) {
      state.monthly = state.monthly.filter((x) => x.id !== mlRemove.dataset.mlRemove);
      saveMonthly();
      renderMonthly();
      return;
    }
    const dismissDrops = e.target.closest("[data-dismiss-drops]");
    if (dismissDrops) {
      state.priceAlerts = [];
      savePriceAlerts();
      renderPriceDropAlerts();
      renderMoreProfile();
      return;
    }
    const addPack = e.target.closest("[data-add-pack]");
    if (addPack) {
      const pack = resolveGiftPacks().find((p) => p.id === addPack.dataset.addPack);
      if (pack) {
        pack.items.forEach((p) => setQty(p.id, (state.cart[p.id] || 0) + 1));
        refreshProductAreas();
        toast(t("toastPackAdded", { name: pack.name }));
        navTo("cart");
      }
      return;
    }
    const star = e.target.closest("[data-star]");
    if (star) {
      state.reviewStars = Number(star.dataset.star);
      document.querySelectorAll(".detail-reviews .star-picker button").forEach((b) =>
        b.classList.toggle("on", Number(b.dataset.star) <= state.reviewStars));
      return;
    }
    const submitReview = e.target.closest("[data-submit-review]");
    if (submitReview) {
      if (!state.reviewStars) { toast(t("toastRateStars")); return; }
      const commentEl = $("reviewComment");
      addReview(submitReview.dataset.submitReview, state.reviewStars, commentEl ? commentEl.value : "");
      state.reviewStars = 0;
      toast(t("toastThanksReview"));
      renderDetail();
      refreshProductAreas();
      return;
    }
    const rateStar = e.target.closest("[data-rate-star]");
    if (rateStar) {
      const pid = rateStar.dataset.rateItem;
      const stars = Number(rateStar.dataset.rateStar);
      addReview(pid, stars, "");
      const row = rateStar.closest(".rate-row");
      if (row) row.querySelectorAll("[data-rate-star]").forEach((b) =>
        b.classList.toggle("on", Number(b.dataset.rateStar) <= stars));
      toast(t("toastThanksRating"));
      return;
    }
    const reviewDelete = e.target.closest("[data-review-delete]");
    if (reviewDelete) {
      state.reviews = state.reviews.filter((r) => r.id !== reviewDelete.dataset.reviewDelete);
      saveReviews();
      renderMyReviews();
      refreshProductAreas();
      toast(t("toastReviewDeleted"));
      return;
    }
    const nav = e.target.closest("[data-nav]");
    if (nav) { navTo(nav.dataset.nav); return; }
    const back = e.target.closest("[data-back]");
    if (back) { goBack(); return; }
    const cat = e.target.closest("[data-category]");
    if (cat) { openCategory(cat.dataset.category); return; }
    const brand = e.target.closest("[data-brand]");
    if (brand) { openBrand(brand.dataset.brand); return; }
    const clearBrand = e.target.closest("[data-clear-brand]");
    if (clearBrand) { state.shopBrand = ""; renderShop(); return; }
    const dot = e.target.closest("[data-dot]");
    if (dot) { bannerGo(Number(dot.dataset.dot)); startBannerAuto(); return; }
    const chip = e.target.closest("[data-shop-cat]");
    if (chip) { state.shopCategory = chip.dataset.shopCat; renderShop(); return; }
    const add = e.target.closest("[data-add]");
    if (add) { addToCart(add.dataset.add, 1); refreshProductAreas(); return; }
    const inc = e.target.closest("[data-inc]");
    if (inc) { setQty(inc.dataset.inc, (state.cart[inc.dataset.inc] || 0) + 1); refreshProductAreas(); return; }
    const dec = e.target.closest("[data-dec]");
    if (dec) { setQty(dec.dataset.dec, (state.cart[dec.dataset.dec] || 0) - 1); refreshProductAreas(); return; }
    const rem = e.target.closest("[data-remove]");
    if (rem) { setQty(rem.dataset.remove, 0); refreshProductAreas(); return; }
    const open = e.target.closest("[data-open]");
    if (open) { openProduct(open.dataset.open); return; }
  });

  $("searchBox").addEventListener("click", () => {
    navTo("shop");
    setTimeout(() => $("shopSearch").focus(), 60);
  });
  $("headerCartBtn").addEventListener("click", () => navTo("cart"));
  $("cartBar").addEventListener("click", () => navTo("cart"));
  $("shopSearch").addEventListener("input", (e) => { state.shopQuery = e.target.value; renderShop(); });
  $("shopSort").addEventListener("change", (e) => { state.shopSort = e.target.value; renderShop(); });
  $("goCheckoutBtn").addEventListener("click", () => navTo("checkout"));
  document.querySelectorAll("#fulfilmentSeg .seg-btn").forEach((b) =>
    b.addEventListener("click", () => setFulfilment(b.dataset.fulfilment)));
  $("checkoutForm").addEventListener("submit", placeOrder);
  $("whatsappOrderBtn").addEventListener("click", () => {
    const customer = validateCheckout();
    openWhatsapp(whatsappOrderMessage(customer));
  });
  $("successTrackBtn").addEventListener("click", () => {
    if (state.lastOrder) {
      $("trackNumber").value = state.lastOrder.number;
      $("trackPhone").value = state.lastOrder.phone;
    }
    navTo("track");
  });
  $("trackForm").addEventListener("submit", trackOrder);
  $("moreWhatsappBtn").addEventListener("click", () => openWhatsapp(t("whatsappQuestion")));
  $("moreTourBtn").addEventListener("click", () => showOnboarding());
  $("waFloatBtn").addEventListener("click", () => openWhatsapp(t("whatsappHelp")));
  $("bellBtn").addEventListener("click", () => navTo("notifications"));
  $("markAllReadBtn").addEventListener("click", () => {
    state.notifications.forEach((n) => { n.read = true; });
    saveNotifications();
    renderNotifications();
    updateBellBadge();
  });
  document.querySelectorAll("#langSeg .seg-btn").forEach((b) =>
    b.addEventListener("click", () => setLanguage(b.dataset.lang)));
  document.querySelectorAll("#themeSeg .seg-btn").forEach((b) =>
    b.addEventListener("click", () => setTheme(b.dataset.theme)));
  if (window.matchMedia) {
    window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => {
      if (state.theme === "system") applyTheme();
    });
  }
  $("micBtn").addEventListener("click", (e) => { e.stopPropagation(); startVoiceSearch(); });
  $("homeMicBtn").addEventListener("click", (e) => {
    e.stopPropagation();
    navTo("shop");
    setTimeout(startVoiceSearch, 80);
  });
  $("couponApplyBtn").addEventListener("click", applyCoupon);
  $("couponRemoveBtn").addEventListener("click", () => { removeCoupon(); updateCheckoutTotals(); });
  $("paymentOptions").addEventListener("click", (e) => {
    const opt = e.target.closest("[data-payment]");
    if (opt) { state.paymentMethod = opt.dataset.payment; renderPaymentOptions(); }
  });
  document.querySelectorAll("#slotDaySeg .seg-btn").forEach((b) =>
    b.addEventListener("click", () => { state.slotDay = b.dataset.slotDay; renderSlots(); }));
  $("slotChips").addEventListener("click", (e) => {
    const chip = e.target.closest("[data-slot]");
    if (chip) { state.slotValue = chip.dataset.slot; renderSlots(); }
  });
  $("monthlyBannerBtn").addEventListener("click", placeMonthlyOrder);
  $("saveMonthlyBtn").addEventListener("click", () =>
    saveItemsToMonthly(cartLines().map(({ product, qty }) => ({ id: product.id, name: product.name, qty }))));
  $("coUsePointsBtn").addEventListener("click", () => {
    state.usePoints = !state.usePoints;
    updateCheckoutTotals();
  });
  $("profileForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const name = $("accName").value.trim();
    const phone = $("accPhone").value.replace(/[\s-]/g, "");
    let ok = true;
    ok = fieldError("accErrName", name ? "" : t("errName")) && ok;
    ok = fieldError("accErrPhone", /^03\d{9}$/.test(phone) ? "" : t("errPhone")) && ok;
    if (!ok) return;
    state.account.name = name;
    state.account.phone = phone;
    saveAccount();
    renderAccount();
    renderMoreProfile();
    toast(t("toastProfileSaved"));
  });
  $("addAddressBtn").addEventListener("click", () => {
    state.editingAddressId = null;
    navTo("address");
  });
  $("addressForm").addEventListener("submit", (e) => {
    e.preventDefault();
    const label = $("addrLabel").value.trim() || "Home";
    const address = $("addrText").value.trim();
    const city = $("addrCity").value.trim();
    let ok = true;
    ok = fieldError("addrErrText", address ? "" : t("errAddressReq")) && ok;
    ok = fieldError("addrErrCity", city ? "" : t("errCityReq")) && ok;
    if (!ok) return;
    const makeDefault = $("addrDefault").checked || state.account.addresses.length === 0;
    if (state.editingAddressId) {
      const a = state.account.addresses.find((x) => x.id === state.editingAddressId);
      if (a) { a.label = label; a.address = address; a.city = city; a.isDefault = makeDefault; }
    } else {
      state.account.addresses.push({ id: newId(), label, address, city, isDefault: makeDefault });
    }
    if (makeDefault) {
      const keepId = state.editingAddressId || state.account.addresses[state.account.addresses.length - 1].id;
      state.account.addresses.forEach((a) => { a.isDefault = a.id === keepId; });
    }
    saveAccount();
    state.editingAddressId = null;
    toast(t("toastAddressSaved"));
    goBack();
  });
  $("promptSaveBtn").addEventListener("click", () => {
    const name = $("promptName").value.trim();
    const phone = $("promptPhone").value.replace(/[\s-]/g, "");
    if (!/^03\d{9}$/.test(phone)) {
      fieldError("promptErrPhone", t("errPhone"));
      return;
    }
    if (name) state.account.name = name;
    state.account.phone = phone;
    saveAccount();
    renderMoreProfile();
    closeAccountPrompt();
    toast(t("toastSavedFaster"));
  });
  $("promptSkipBtn").addEventListener("click", closeAccountPrompt);
  $("onboardSkip").addEventListener("click", finishOnboarding);
  $("onboardNext").addEventListener("click", () => {
    if (onboardIndex >= ONBOARD_SLIDES.length - 1) finishOnboarding();
    else onboardGo(onboardIndex + 1);
  });
  $("onboardDots").addEventListener("click", (e) => {
    const dot = e.target.closest("[data-ob-dot]");
    if (dot) onboardGo(Number(dot.dataset.obDot));
  });
  $("onboardTrack").addEventListener("scroll", () => {
    const track = $("onboardTrack");
    const idx = Math.round(Math.abs(track.scrollLeft) / Math.max(1, track.clientWidth));
    if (idx !== onboardIndex) { onboardIndex = idx; syncOnboard(); }
  }, { passive: true });
  const carousel = $("bannerCarousel");
  carousel.addEventListener("scroll", () => {
    const idx = Math.round(Math.abs(carousel.scrollLeft) / Math.max(1, carousel.clientWidth));
    if (idx !== state.bannerIndex) { state.bannerIndex = idx; syncBannerDots(); }
  }, { passive: true });
  carousel.addEventListener("touchstart", () => clearInterval(state.bannerTimer), { passive: true });
  carousel.addEventListener("touchend", () => startBannerAuto(), { passive: true });
  window.addEventListener("resize", syncHeaderHeight);
}

/* ---------------- Onboarding (first open) ---------------- */
const ONBOARD_SLIDES = [
  { slug: "almonds-badam", mark: true, titleKey: "onboard1Title", subKey: "onboard1Sub" },
  { slug: "tapal-danedar-430gm", titleKey: null, subKey: "onboard2Sub" },
  { slug: "coca-cola-15l-fanta-small-free", titleKey: "onboard3Title", subKey: "onboard3Sub" },
  { slug: "pistachios-pista", titleKey: "onboard4Title", subKey: "onboard4Sub" },
];
let onboardIndex = 0;

function onboardPhoto(slug) {
  const bySlug = state.products.find((p) => p.slug === slug && imgUrl(p));
  if (bySlug) return imgUrl(bySlug);
  const any = state.products.find((p) => imgUrl(p));
  return any ? imgUrl(any) : null;
}

function renderOnboarding() {
  const count = state.products.length;
  $("onboardTrack").innerHTML = ONBOARD_SLIDES.map((s, i) => {
    const title = s.titleKey ? t(s.titleKey) : t("onboard2Title", { n: count });
    const photo = onboardPhoto(s.slug);
    const img = photo
      ? `<img src="${esc(photo)}" alt="" ${i > 0 ? 'loading="lazy"' : ""} onerror="this.remove()" />`
      : "";
    const mark = s.mark ? `<img class="onboard-mark" src="icon.png" alt="Al-Kareem Cash &amp; Carry" />` : "";
    return `<div class="onboard-slide${s.mark ? " has-mark" : ""}">
      <div class="onboard-photo-wrap">${img}${mark}</div>
      <h2>${esc(title)}</h2>
      <p>${esc(t(s.subKey))}</p>
    </div>`;
  }).join("");
  $("onboardDots").innerHTML = ONBOARD_SLIDES.map((_, i) =>
    `<button data-ob-dot="${i}" class="${i === 0 ? "active" : ""}" aria-label="${esc(t("goToScreen", { n: i + 1 }))}"></button>`).join("");
  onboardIndex = 0;
  syncOnboard();
}

function syncOnboard() {
  document.querySelectorAll("#onboardDots button").forEach((d, i) =>
    d.classList.toggle("active", i === onboardIndex));
  $("onboardNext").textContent = onboardIndex >= ONBOARD_SLIDES.length - 1 ? t("getStarted") : t("next");
}

function onboardGo(i) {
  const track = $("onboardTrack");
  track.scrollTo({ left: scrollSign() * i * track.clientWidth, behavior: "smooth" });
}

function showOnboarding() {
  renderOnboarding();
  const el = $("onboarding");
  el.classList.remove("hidden", "gone");
  $("onboardTrack").scrollLeft = 0;
}

function finishOnboarding() {
  try { localStorage.setItem(ONBOARD_KEY, "1"); } catch { /* ignore */ }
  const el = $("onboarding");
  el.classList.add("gone");
  setTimeout(() => el.classList.add("hidden"), 380);
  navTo("home");
  // First-time, skippable: offer to save the number for faster checkout.
  setTimeout(maybeShowAccountPrompt, 450);
}

/* ---------------- Init ---------------- */
async function init() {
  document.documentElement.lang = state.lang;
  document.documentElement.dir = state.lang === "ur" ? "rtl" : "ltr";
  applyTheme();
  applyStaticStrings();
  bindEvents();
  updateCartBadges();
  updateBellBadge();
  syncHeaderHeight();
  await loadData();
  /* Products are loaded now — repaint the cart badges + floating Basket
     bar so a persisted cart shows its real total on first paint (the
     pre-load call above could only count items, prices need products). */
  updateCartBadges();
  detectPriceDrops();
  detectNewOffers();
  renderBanner();
  renderPriceDropAlerts();
  renderLoyaltyStrip();
  renderHomeReorder();
  renderMonthlyBanner();
  renderHomeCategories();
  renderHomeDeals();
  renderHomeGiftPacks();
  renderSeasonal();
  renderHomeOffers();
  renderHomeBest();
  renderHomeBrands();
  renderHomeProducts();
  renderHomeCatRows();
  renderCategories();
  renderShop();
  renderMore();
  renderNotifications();
  renderCoupons();
  renderKhata();
  syncWaFloat();
  syncHeaderHeight();
  // Prefill track from last order.
  try {
    const last = JSON.parse(localStorage.getItem(LAST_ORDER_KEY) || "null");
    if (last) {
      state.lastOrder = last;
      $("trackNumber").value = last.number || "";
      $("trackPhone").value = last.phone || "";
    }
  } catch { /* ignore */ }
  setTimeout(() => $("splash").classList.add("gone"), 500);
  // First open: show the welcome tour after the splash.
  let onboarded = false;
  try { onboarded = localStorage.getItem(ONBOARD_KEY) === "1"; } catch { /* ignore */ }
  if (!onboarded) setTimeout(showOnboarding, 560);
  if (state.usingSnapshot) {
    setTimeout(() => toast(t("toastSnapshot")), 1400);
  }
}

document.addEventListener("DOMContentLoaded", init);
