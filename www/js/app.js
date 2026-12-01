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
function catPhotoHtml(catId, name) {
  const rep = catRepProduct(catId);
  const url = rep ? imgUrl(rep) : null;
  const off = catMaxOff(catId);
  const badge = off > 0 ? `<span class="cat-off">Up to ${off}% OFF</span>` : "";
  if (!url) return `<div class="cat-photo"><div class="cat-fallback">${esc((name || "?").trim().charAt(0))}</div>${badge}</div>`;
  return `<div class="cat-photo"><img src="${esc(url)}" alt="${esc(name)}" loading="lazy" onerror="this.outerHTML='<div class=&quot;cat-fallback&quot;>${esc((name || "?").trim().charAt(0))}</div>'" />${badge}</div>`;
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
}
function addToCart(id, qty) {
  setQty(id, (state.cart[id] || 0) + qty);
  const p = productById(id);
  toast(p ? p.name + " added to cart" : "Added to cart");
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
function recordOrder(order, customer, lines) {
  const rec = {
    number: order.number,
    date: new Date().toISOString(),
    phone: customer.phone,
    total: order.total,
    status: "pending",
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
function saveMonthly() { try { localStorage.setItem(MONTHLY_KEY, JSON.stringify(state.monthly)); } catch { /* ignore */ } }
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
    ? `Saved ${saved} items to Monthly List. Skipped (unavailable): ${skipped.join(", ")}`
    : "Saved to your Monthly List");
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
      ? `Added ${added.length} items. Skipped (unavailable): ${skipped.join(", ")}`
      : "Items added to your cart");
  } else {
    toast("These items are not available right now");
  }
}
const STATUS_LABELS = { pending: "Order Placed", confirmed: "Confirmed", packed: "Packed", delivered: "Delivered", cancelled: "Cancelled" };
const statusLabel = (s) => STATUS_LABELS[s] || "Order Placed";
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
    toast(p ? p.name + " removed from Favorites" : "Removed from Favorites");
  } else {
    state.favorites.push(id);
    if (p && isPriced(p)) {
      const prices = loadFavPrices();
      prices[id] = p.price;
      saveFavPrices(prices);
    }
    toast(p ? p.name + " added to Favorites" : "Added to Favorites");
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
      <span class="gift-ribbon">Gift Pack</span>
    </div>
    <div class="gift-body">
      <h3>${esc(pack.name)}</h3>
      <p class="gift-sub">${esc(pack.sub)}</p>
      ${itemsHtml}
      <div class="gift-price-row">
        <span class="gift-price">${rs(pack.price)}</span>
        ${pack.savings > 0 ? `<span class="gift-was">${rs(pack.price + pack.savings)}</span><span class="gift-save">Save ${rs(pack.savings)}</span>` : ""}
      </div>
      <button class="btn btn-gold btn-block" data-add-pack="${esc(pack.id)}">Add Pack to Cart</button>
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
    : `<p class="empty-sub">Gift packs are not available right now.</p>`;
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
  if (typeof p.wasPrice === "number" && p.wasPrice > p.price) {
    const off = Math.round(((p.wasPrice - p.price) / p.wasPrice) * 100);
    html += `<span class="p-was">${rs(p.wasPrice)}</span><span class="p-off">${off}% OFF</span>`;
  }
  return `<div class="p-price-row">${html}</div>`;
}

function stockHtml(p) {
  if (!isAvailable(p)) return `<span class="p-stock out">Out of Stock</span>`;
  if (typeof p.stock === "number" && p.stock <= 5) return `<span class="p-stock">Only ${p.stock} left</span>`;
  return "";
}

function actionHtml(p) {
  if (!isPriced(p)) return "";
  if (!isAvailable(p)) return `<button class="add-btn" disabled>Out of Stock</button>`;
  const qty = state.cart[p.id] || 0;
  if (qty > 0) {
    return `<div class="stepper">
      <button data-dec="${esc(p.id)}" aria-label="Decrease">−</button>
      <span class="qty">${qty}</span>
      <button data-inc="${esc(p.id)}" aria-label="Increase">+</button>
    </div>`;
  }
  return `<button class="add-btn" data-add="${esc(p.id)}">ADD +</button>`;
}

const heartSvg = `<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 14c1.5-1.5 3-3.2 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.8 0-3.4 1-4.5 2.5C10.9 4 9.3 3 7.5 3A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4 3 5.5l7 7Z"/></svg>`;
function favBtnHtml(p) {
  return `<button class="fav-btn ${isFavorite(p.id) ? "active" : ""}" data-fav="${esc(p.id)}" aria-label="Favorite">${heartSvg}</button>`;
}

function productCard(p) {
  const off = discountPct(p);
  return `<article class="p-card">
    <div class="p-img-wrap" data-open="${esc(p.id)}">
      ${imgHtml(p)}
      ${p.badge ? `<span class="p-badge">${esc(p.badge)}</span>` : ""}
      ${off > 0 ? `<span class="p-off-pill">${off}% OFF</span>` : ""}
      ${favBtnHtml(p)}
    </div>
    <div class="p-body" data-open="${esc(p.id)}">
      <span class="p-name">${esc(p.name)}</span>
      ${p.urduName ? `<span class="p-urdu" dir="rtl" lang="ur">${esc(p.urduName)}</span>` : ""}
      ${(() => { const a = avgStars(p.id); return a ? `<span class="p-stars">${starsHtml(a.avg)} ${a.avg.toFixed(1)} (${a.count})</span>` : ""; })()}
      <span class="p-unit">${esc(p.unit || "")}</span>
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
const BANNER_DEFS = [
  { cat: "rice", headline: "Rice Deals", sub: "Premium Basmati & Steam Rice" },
  { cat: "tea", headline: "Tapal Danedar", sub: "Pakistan's Favourite Chai" },
  { cat: "dry-fruits", headline: "Premium Dry Fruits", sub: "Almonds, Cashews & More" },
];
function bannerSlides() {
  const slides = [];
  for (const def of BANNER_DEFS) {
    const rep = catRepProduct(def.cat);
    if (!rep) continue;
    slides.push({ ...def, photo: imgUrl(rep), off: catMaxOff(def.cat) });
  }
  if (slides.length < 2) {
    // Fallback: top discounted products as slides.
    const deals = state.products.filter((p) => discountPct(p) > 0 && imgUrl(p))
      .sort((a, b) => discountPct(b) - discountPct(a)).slice(0, 3);
    for (const p of deals) {
      if (slides.some((s) => s.cat === p.category)) continue;
      slides.push({ cat: p.category, headline: p.name, sub: categoryName(p.category), photo: imgUrl(p), off: discountPct(p) });
    }
  }
  return slides.slice(0, 3);
}
function renderBanner() {
  const slides = bannerSlides();
  const wrap = $("bannerCarousel");
  if (!slides.length) {
    wrap.innerHTML = `<div class="banner-slide"><div class="banner-shade"></div>
      <div class="banner-content"><h3>Fresh Groceries, Best Prices</h3><p>Cash on Delivery · Hasilpur</p>
      <button class="banner-cta" data-nav="shop">Shop Now</button></div></div>`;
    $("bannerDots").innerHTML = "";
    return;
  }
  wrap.innerHTML = slides.map((s) => `
    <div class="banner-slide">
      <img class="banner-photo" src="${esc(s.photo)}" alt="${esc(s.headline)}" onerror="this.remove()" />
      <div class="banner-shade"></div>
      <div class="banner-content">
        ${s.off > 0 ? `<span class="banner-off">Up to ${s.off}% OFF</span>` : ""}
        <h3>${esc(s.headline)}</h3>
        <p>${esc(s.sub)}</p>
        <button class="banner-cta" data-category="${esc(s.cat)}">Shop Now</button>
      </div>
    </div>`).join("");
  $("bannerDots").innerHTML = slides.map((_, i) =>
    `<button data-dot="${i}" class="${i === 0 ? "active" : ""}" aria-label="Banner ${i + 1}"></button>`).join("");
  state.bannerIndex = 0;
  startBannerAuto();
}
function bannerGo(i) {
  const wrap = $("bannerCarousel");
  const slides = wrap.querySelectorAll(".banner-slide");
  if (!slides.length) return;
  state.bannerIndex = ((i % slides.length) + slides.length) % slides.length;
  wrap.scrollTo({ left: state.bannerIndex * wrap.clientWidth, behavior: "smooth" });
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
  $("homeCategories").innerHTML = state.categories.map((c) => `
    <button class="cat-chip" data-category="${esc(c.id)}">
      ${catPhotoHtml(c.id, c.name)}
      <span class="cat-label">${esc(c.name)}</span>
    </button>`).join("") || `<p class="empty-sub">No categories yet.</p>`;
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
        <span class="offer-shop">Shop Now →</span>
      </span>
    </button>`;
  }).join("") || `<p class="empty-sub">No offers right now.</p>`;
}

function renderHomeDeals() {
  const deals = state.products
    .filter((p) => discountPct(p) > 0 && isAvailable(p))
    .sort((a, b) => discountPct(b) - discountPct(a))
    .slice(0, 8);
  $("homeDeals").innerHTML = deals.map(productCard).join("") || `<p class="empty-sub">No deals right now.</p>`;
}

function renderHomeBest() {
  let best = state.products.filter((p) => p.badge === "Bestseller" && isPriced(p));
  if (best.length < 4) {
    const extra = state.products.filter((p) => p.badge && p.badge !== "Bestseller" && isPriced(p) && !best.includes(p));
    best = [...best, ...extra];
  }
  $("homeBest").innerHTML = best.slice(0, 8).map(productCard).join("") || `<p class="empty-sub">No best sellers yet.</p>`;
}

function renderHomeBrands() {
  const counts = {};
  for (const p of state.products) if (p.brand) counts[p.brand] = (counts[p.brand] || 0) + 1;
  const brands = Object.keys(counts).sort((a, b) => counts[b] - counts[a] || a.localeCompare(b));
  $("homeBrands").innerHTML = brands.map((b) => `
    <button class="brand-tile" data-brand="${esc(b)}">
      <span class="brand-ico">${esc(b.trim().charAt(0))}</span>
      <span>${esc(b)}</span>
    </button>`).join("") || `<p class="empty-sub">No brands yet.</p>`;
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
        <button class="link-btn" data-category="${esc(c.id)}">See All →</button>
      </div>
      <div class="h-scroll">${items.map(productCard).join("")}</div>`;
  }).join("");
}

function renderHomeProducts() {
  const featured = state.products.filter((p) => isPriced(p) && isAvailable(p)).slice(0, 8);
  const list = featured.length ? featured : state.products.slice(0, 8);
  $("homeProducts").innerHTML = list.map(productCard).join("") || `<p class="empty-sub">No products yet.</p>`;
}

function orderCardHtml(o, compact) {
  const itemCount = (o.items || []).reduce((a, i) => a + (i.qty || 0), 0);
  const names = (o.items || []).map((i) => `${i.name} × ${i.qty}`).join(", ");
  return `<div class="order-card ${compact ? "reorder-card" : ""}" data-track-order="${esc(o.number)}">
    <div class="oc-top">
      <span class="oc-num">${esc(o.number)}</span>
      <span class="status-pill ${esc(o.status || "pending")}">${esc(statusLabel(o.status))}</span>
    </div>
    <div class="oc-meta">${esc(fmtDate(o.date))} · ${itemCount} items · ${rs(o.total)}</div>
    ${compact ? "" : `<div class="oc-items">${esc(names)}</div>`}
    <div class="oc-actions">
      <button class="btn btn-gold" data-reorder="${esc(o.number)}">Order Again</button>
      ${compact ? "" : `<button class="btn btn-ghost" data-save-order-list="${esc(o.number)}">Save to Monthly List</button>`}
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
    `<p>Price dropped: <strong>${esc(a.name)}</strong> now ${rs(a.newPrice)} (was ${rs(a.oldPrice)})</p>`).join("");
  el.innerHTML = `<div class="drop-alert">
    <strong>Price Drop Alert</strong>
    ${lines}
    <button class="drop-close" data-dismiss-drops aria-label="Dismiss">×</button>
  </div>`;
}
function renderLoyaltyStrip() {
  $("loyaltyStripText").textContent =
    `Loyalty Points: ${state.points} · Earn 1 point per Rs 100 · 100 points = Rs 50 off`;
}

/* ---------------- Categories ---------------- */
function renderCategories() {
  $("allCategories").innerHTML = state.categories.map((c) => `
    <button class="cat-tile" data-category="${esc(c.id)}">
      ${catPhotoHtml(c.id, c.name)}
      <strong>${esc(c.name)}</strong>
    </button>`).join("") || `<p class="empty-sub">No categories yet.</p>`;
}

/* ---------------- Shop ---------------- */
function renderShopChips() {
  const chips = [{ id: "all", name: "All" }, ...state.categories];
  const brandChip = state.shopBrand
    ? `<button class="chip brand-chip" data-clear-brand>Brand: ${esc(state.shopBrand)} ✕</button>`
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
    ? `<div class="review-avg"><strong>${a.avg.toFixed(1)}</strong>${starsHtml(a.avg)}<span class="p-unit">${a.count} review${a.count === 1 ? "" : "s"}</span></div>`
    : `<p class="empty-sub">No reviews yet — be the first.</p>`;
  const items = list.map((r) => `
    <div class="review-item">
      <div class="ri-top">${starsHtml(r.stars)}<span class="ri-date">${esc(fmtDate(r.date))}</span></div>
      ${r.comment ? `<p>${esc(r.comment)}</p>` : ""}
    </div>`).join("");
  const picker = [1, 2, 3, 4, 5].map((n) =>
    `<button type="button" data-star="${n}" class="${n <= state.reviewStars ? "on" : ""}" aria-label="${n} stars"><svg viewBox="0 0 24 24" width="26" height="26"><path d="M12 2.5 14.9 8.6 21.5 9.5 16.7 14.1 17.9 20.7 12 17.5 6.1 20.7 7.3 14.1 2.5 9.5 9.1 8.6Z"/></svg></button>`).join("");
  return `<div class="detail-reviews">
    <h3>Reviews</h3>
    ${avgBlock}
    ${items}
    <div class="review-form">
      <h4>Write a Review</h4>
      <div class="star-picker">${picker}</div>
      <textarea id="reviewComment" rows="2" maxlength="300" placeholder="How was this product? (optional)"></textarea>
      <button class="btn btn-gold btn-block" data-submit-review="${esc(p.id)}">Submit Review</button>
    </div>
  </div>`;
}
function renderDetail() {
  const p = productById(state.detailId);
  if (!p) { $("productDetail").innerHTML = `<p class="empty-sub">Product not found.</p>`; return; }
  const priced = isPriced(p);
  const available = isAvailable(p);
  const inCart = state.cart[p.id] || 0;
  $("productDetail").innerHTML = `
    <div class="detail-img">${imgHtml(p)}${p.badge ? `<span class="p-badge">${esc(p.badge)}</span>` : ""}</div>
    <div class="detail-body">
      <div class="detail-fav-row">
        <h2>${esc(p.name)}</h2>
        <button class="detail-fav-btn ${isFavorite(p.id) ? "active" : ""}" data-fav="${esc(p.id)}" aria-label="Favorite">${heartSvg}</button>
      </div>
      ${p.urduName ? `<p class="detail-urdu" dir="rtl" lang="ur">${esc(p.urduName)}</p>` : ""}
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
            <button id="detailDec" aria-label="Decrease">−</button>
            <span class="qty" id="detailQty">${state.detailQty}</span>
            <button id="detailInc" aria-label="Increase">+</button>
          </div>
          <button class="btn btn-gold" id="detailAdd">${inCart ? "Update Cart" : "Add to Cart"}</button>
        </div>` : ""}
      ${priced && !available ? `<button class="btn btn-ghost btn-block" disabled>Out of Stock</button>` : ""}
      ${!priced ? `<button class="btn btn-whatsapp btn-block" id="detailWhatsapp">Ask on WhatsApp</button>` : ""}
      ${detailReviewsHtml(p)}
    </div>`;
  const dec = $("detailDec"), inc = $("detailInc"), add = $("detailAdd"), wa = $("detailWhatsapp");
  if (dec) dec.addEventListener("click", () => { state.detailQty = Math.max(1, state.detailQty - 1); $("detailQty").textContent = state.detailQty; });
  if (inc) inc.addEventListener("click", () => { state.detailQty = Math.min(maxQty(p), state.detailQty + 1); $("detailQty").textContent = state.detailQty; });
  if (add) add.addEventListener("click", () => { setQty(p.id, state.detailQty); toast(p.name + " added to cart"); refreshProductAreas(); });
  if (wa) wa.addEventListener("click", () => openWhatsapp(`Assalam o Alaikum, I want to ask about: ${p.name} (${p.unit || ""})`));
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
        <strong>${esc(p.name)}</strong>
        <span class="p-unit">${esc(p.unit || "")} · ${rs(p.price)}</span>
        <span class="cart-line-price">${rs(p.price * qty)}</span>
      </div>
      <div class="cart-line-right">
        <div class="stepper light">
          <button data-dec="${esc(p.id)}" aria-label="Decrease">−</button>
          <span class="qty">${qty}</span>
          <button data-inc="${esc(p.id)}" aria-label="Increase">+</button>
        </div>
        <button class="remove-btn" data-remove="${esc(p.id)}">Remove</button>
      </div>
    </div>`).join("");
  const t = cartTotals();
  $("cartSubtotal").textContent = rs(t.subtotal);
  $("cartTotal").textContent = rs(t.total);
  $("cartSavingsRow").classList.toggle("hidden", t.savings <= 0);
  $("cartSavings").textContent = rs(t.savings);
  const remaining = FREE_DELIVERY_ABOVE - t.total;
  const fdText = $("freeDeliveryText");
  if (remaining <= 0) {
    fdText.textContent = "You have FREE delivery on this order";
    fdText.classList.add("free");
  } else {
    fdText.textContent = `Add ${rs(remaining)} more for FREE delivery`;
    fdText.classList.remove("free");
  }
  const fill = $("freeDeliveryFill");
  fill.style.width = Math.min(100, Math.round((t.total / FREE_DELIVERY_ABOVE) * 100)) + "%";
  fill.classList.toggle("full", remaining <= 0);
}
function updateCartBadges() {
  const n = cartCount();
  for (const id of ["headerCartBadge", "tabCartBadge"]) {
    const el = $(id);
    el.textContent = n;
    el.classList.toggle("hidden", n === 0);
  }
}

/* ---------------- Checkout ---------------- */
function updateCheckoutTotals() {
  const t = cartTotals();
  const { discount, pointsUsed } = loyaltyDiscount(t.total);
  $("coItemsCount").textContent = cartCount();
  $("coSubtotal").textContent = rs(t.total);
  const canRedeem = pointsWorth(state.points) > 0 && t.total > 0;
  $("coLoyaltyRow").classList.toggle("hidden", !canRedeem);
  $("coLoyaltyLabel").textContent = `Loyalty points: ${state.points} (worth ${rs(pointsWorth(state.points))} off)`;
  const btn = $("coUsePointsBtn");
  btn.textContent = state.usePoints && discount > 0 ? `Using ${pointsUsed} points` : "Use points";
  btn.classList.toggle("applied", state.usePoints && discount > 0);
  $("coDiscountRow").classList.toggle("hidden", discount <= 0);
  $("coDiscountLabel").textContent = `Loyalty discount (${pointsUsed} points)`;
  $("coDiscount").textContent = "−" + rs(discount);
  $("coTotal").textContent = rs(Math.max(0, t.total - discount));
  $("coDeliveryNote").textContent = t.total >= FREE_DELIVERY_ABOVE
    ? "Delivery in Hasilpur — FREE delivery on this order."
    : "Delivery in Hasilpur — delivery charges confirmed on call.";
}
function renderCheckout() {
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
  ok = fieldError("errName", name ? "" : "Please enter your name.") && ok;
  ok = fieldError("errPhone", /^03\d{9}$/.test(phone) ? "" : "Enter a valid 11-digit mobile number starting with 03.") && ok;
  if (state.fulfilment === "delivery") {
    ok = fieldError("errAddress", address ? "" : "Delivery address is required.") && ok;
    ok = fieldError("errCity", city ? "" : "City is required.") && ok;
  } else {
    ok = fieldError("errBranch", branch ? "" : "Choose a pickup branch.") && ok;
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
  const t = cartTotals();
  const parts = [
    `New order — ${(state.settings && state.settings.storeName) || "Al-Kareem Cash & Carry"}`,
    customer ? `Customer: ${customer.name} (${customer.phone})` : "",
    state.fulfilment === "delivery"
      ? `Delivery${customer ? ` — ${customer.address}, ${customer.city}` : ""}`
      : `Pickup${customer ? ` — ${customer.branch}` : ""}`,
    ...lines,
    `Total: ${rs(t.total)}`,
  ].filter(Boolean);
  return parts.join("\n");
}
async function placeOrder(evt) {
  evt.preventDefault();
  const customer = validateCheckout();
  if (!customer) return;
  const lines = cartLines();
  if (!lines.length) { toast("Your cart is empty"); return; }
  const btn = $("placeOrderBtn");
  btn.disabled = true;
  btn.textContent = "Placing order…";
  $("checkoutError").classList.add("hidden");
  const cartTotal = cartTotals().total;
  const loyalty = loyaltyDiscount(cartTotal);
  const payload = {
    customerName: customer.name,
    phone: customer.phone,
    address: state.fulfilment === "delivery" ? customer.address : "",
    city: state.fulfilment === "delivery" ? customer.city : "",
    fulfilment: state.fulfilment,
    branch: state.fulfilment === "pickup" ? customer.branch : "",
    payment: "cod",
    notes: $("coNotes").value.trim(),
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
      recordOrder(data.order, customer, lines);
      updateAccountFromOrder(customer);
      // Loyalty: deduct redeemed points only now that the order succeeded,
      // then earn 1 point per Rs 100 of the order total.
      const earned = Math.floor((data.order.total || 0) / POINTS_EARN_PER_RS);
      state.points = Math.max(0, state.points - loyalty.pointsUsed) + earned;
      savePoints();
      state.usePoints = false;
      localStorage.setItem(LAST_ORDER_KEY, JSON.stringify({ number: data.order.number, phone: customer.phone }));
      state.lastOrder = { number: data.order.number, phone: customer.phone };
      state.cart = {};
      saveCart();
      updateCartBadges();
      renderHomeReorder();
      renderLoyaltyStrip();
      $("successOrderNumber").textContent = data.order.number;
      $("successTotal").textContent = "Total: " + rs(data.order.total) + " · Cash on Delivery"
        + (earned > 0 ? ` · You earned ${earned} loyalty points` : "");
      renderSuccessReviews(lines);
      navTo("success", { reset: true });
    } else {
      const msg = (data && data.error) || "Order could not be placed. Please try again.";
      showCheckoutError(msg);
    }
  } catch (err) {
    // Network/CORS failure (web preview): offer the WhatsApp route.
    showCheckoutError("Could not reach the store server. You can place this order on WhatsApp instead — your cart details will be sent with the message.");
  } finally {
    btn.disabled = false;
    btn.textContent = "Place Order";
  }
}
function showCheckoutError(msg) {
  const el = $("checkoutError");
  el.textContent = msg;
  el.classList.remove("hidden");
}

/* ---------------- Track ---------------- */
const STATUS_STEPS = [
  { key: "pending", label: "Order Placed" },
  { key: "confirmed", label: "Confirmed" },
  { key: "packed", label: "Packed" },
  { key: "delivered", label: "Delivered" },
];
async function trackOrder(evt) {
  evt.preventDefault();
  const number = $("trackNumber").value.trim();
  const phone = $("trackPhone").value.replace(/[\s-]/g, "");
  const errEl = $("trackError");
  errEl.classList.add("hidden");
  $("trackResult").innerHTML = "";
  if (!number || !phone) {
    errEl.textContent = "Please enter the order number and mobile number.";
    errEl.classList.remove("hidden");
    return;
  }
  const btn = $("trackBtn");
  btn.disabled = true;
  btn.textContent = "Checking…";
  try {
    const { status, data } = await fetchJson(`${API_BASE}/api/orders/track?number=${encodeURIComponent(number)}&phone=${encodeURIComponent(phone)}`);
    if (status === 200 && data && data.ok && data.order) {
      renderTrackResult(data.order);
    } else {
      errEl.textContent = "Order not found. Please check the order number and mobile number.";
      errEl.classList.remove("hidden");
    }
  } catch (err) {
    errEl.textContent = "Could not reach the store server. Please check your connection and try again.";
    errEl.classList.remove("hidden");
  } finally {
    btn.disabled = false;
    btn.textContent = "Track";
  }
}
function renderTrackResult(order) {
  const cancelled = order.status === "cancelled";
  const idx = STATUS_STEPS.findIndex((s) => s.key === order.status);
  const steps = cancelled
    ? `<li class="cancelled"><span class="dot"></span>Cancelled</li>`
    : STATUS_STEPS.map((s, i) => {
        const cls = i < idx ? "done" : i === idx ? "current" : "";
        return `<li class="${cls}"><span class="dot"></span>${s.label}</li>`;
      }).join("");
  const items = (order.items || []).map((i) => `
    <div class="sum-row"><span>${esc(i.name)} × ${i.qty}</span><span>${i.price !== null && i.price !== undefined ? rs(i.lineTotal) : ""}</span></div>`).join("");
  const placed = order.createdAt ? new Date(order.createdAt).toLocaleString("en-PK", { dateStyle: "medium", timeStyle: "short" }) : "";
  $("trackResult").innerHTML = `
    <div class="track-card">
      <h3>Order ${esc(order.number)}</h3>
      <p class="track-meta">${placed ? "Placed " + esc(placed) + " · " : ""}${order.fulfilment === "pickup" ? "Pickup" : "Delivery"} · Cash on Delivery</p>
      <ul class="timeline">${steps}</ul>
      <div class="track-items">
        ${items}
        <div class="sum-row total"><span>Total</span><strong>${rs(order.total)}</strong></div>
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
  $("moreProfileName").textContent = acc.name || "My Account";
  $("moreProfileSub").textContent = acc.phone || "Add your number for faster checkout";
  const badge = $("moreFavBadge");
  badge.textContent = state.priceAlerts.length;
  badge.classList.toggle("hidden", state.priceAlerts.length === 0);
}

/* ---------------- My Account ---------------- */
function renderAccount() {
  const acc = state.account;
  const initial = (acc.name || "G").trim().charAt(0).toUpperCase() || "G";
  $("accountAvatar").textContent = initial;
  $("accountDisplayName").textContent = acc.name || "Guest";
  $("accountDisplayPhone").textContent = acc.phone || "No number saved yet";
  if (document.activeElement !== $("accName")) $("accName").value = acc.name || "";
  if (document.activeElement !== $("accPhone")) $("accPhone").value = acc.phone || "";
  $("pointsBalance").textContent = `${state.points} points`;
  $("pointsWorth").textContent = `Worth ${rs(pointsWorth(state.points))} off`;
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
        <strong>${esc(a.label || "Address")}</strong>
        ${a.isDefault ? `<span class="default-pill">Default</span>` : ""}
      </div>
      <p>${esc(a.address)}, ${esc(a.city)}</p>
      <div class="address-actions">
        <button class="act-edit" data-addr-edit="${esc(a.id)}">Edit</button>
        ${a.isDefault ? "" : `<button class="act-default" data-addr-default="${esc(a.id)}">Set as Default</button>`}
        <button class="act-delete" data-addr-delete="${esc(a.id)}">Delete</button>
      </div>
    </div>`).join("")
    : `<p class="empty-sub">No saved addresses yet. Add one for faster checkout.</p>`;
}
function renderAddressForm() {
  const a = state.editingAddressId
    ? (state.account.addresses || []).find((x) => x.id === state.editingAddressId)
    : null;
  $("addressFormTitle").textContent = a ? "Edit Address" : "Add Address";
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
    : `<p class="empty-sub">No favorites yet. Tap the heart on any product to save it here.</p>`;
}
function renderMonthly() {
  const el = $("monthlyList");
  if (!state.monthly.length) {
    el.innerHTML = `<p class="empty-sub">Your monthly list is empty. Save your cart or a past order here for one-tap ordering.</p>`;
    return;
  }
  const lines = state.monthly.map((m) => {
    const p = productById(m.id);
    if (!p) {
      return `<div class="cart-line">
        <div class="p-img-fallback">${esc((m.name || "?").trim().charAt(0))}</div>
        <div class="cart-line-info"><strong>${esc(m.name || "Item")}</strong><span class="p-unit">No longer available</span></div>
        <div class="cart-line-right"><button class="remove-btn" data-ml-remove="${esc(m.id)}">Remove</button></div>
      </div>`;
    }
    return `<div class="cart-line">
      ${imgHtml(p)}
      <div class="cart-line-info">
        <strong>${esc(p.name)}</strong>
        <span class="p-unit">${esc(p.unit || "")}${isPriced(p) ? " · " + rs(p.price) : ""}</span>
        ${isPriced(p) ? `<span class="cart-line-price">${rs(p.price * m.qty)}</span>` : ""}
      </div>
      <div class="cart-line-right">
        <div class="stepper light">
          <button data-ml-dec="${esc(p.id)}" aria-label="Decrease">−</button>
          <span class="qty">${m.qty}</span>
          <button data-ml-inc="${esc(p.id)}" aria-label="Increase">+</button>
        </div>
        <button class="remove-btn" data-ml-remove="${esc(p.id)}">Remove</button>
      </div>
    </div>`;
  }).join("");
  el.innerHTML = lines + `<div class="monthly-actions">
    <button class="btn btn-gold" id="monthlyAddAllBtn">Add All to Cart</button>
    <button class="btn btn-ghost" id="monthlyClearBtn">Clear List</button>
  </div>`;
  $("monthlyAddAllBtn").addEventListener("click", () => reorderItems(state.monthly));
  $("monthlyClearBtn").addEventListener("click", () => {
    state.monthly = [];
    saveMonthly();
    renderMonthly();
    toast("Monthly list cleared");
  });
}
function renderOrders() {
  $("orderHistory").innerHTML = state.orders.length
    ? state.orders.map((o) => orderCardHtml(o, false)).join("")
    : `<p class="empty-sub">No orders yet. Your placed orders will appear here.</p>`;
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
            <button class="my-review-del" data-review-delete="${esc(r.id)}">Delete</button>
          </div>
          ${r.comment ? `<p>${esc(r.comment)}</p>` : ""}
        </div>`;
      }).join("")
    : `<p class="empty-sub">No reviews yet. Rate products from their page or after an order.</p>`;
}
function renderSuccessReviews(lines) {
  const el = $("successReviews");
  if (!lines.length) { el.innerHTML = ""; return; }
  el.innerHTML = `<p class="success-rate-title">Rate your items</p>` + lines.map(({ product: p }) => {
    const picker = [1, 2, 3, 4, 5].map((n) =>
      `<button type="button" data-rate-star="${n}" data-rate-item="${esc(p.id)}" aria-label="${n} stars"><svg viewBox="0 0 24 24" width="22" height="22"><path d="M12 2.5 14.9 8.6 21.5 9.5 16.7 14.1 17.9 20.7 12 17.5 6.1 20.7 7.3 14.1 2.5 9.5 9.1 8.6Z"/></svg></button>`).join("");
    return `<div class="rate-row"><span class="rr-name">${esc(p.name)}</span><span class="star-picker">${picker}</span></div>`;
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
const tabForScreen = (screen) => (screen === "account" || screen === "address" ? "more" : screen);
const WA_FLOAT_SCREENS = ["home", "shop", "product"];
function syncWaFloat() {
  $("waFloatBtn").classList.toggle("hidden", !WA_FLOAT_SCREENS.includes(state.screen));
}
function navTo(screen, opts = {}) {
  if (opts.reset || TAB_SCREENS.includes(screen)) state.stack = [];
  else if (state.screen !== screen) state.stack.push(state.screen);
  state.screen = screen;
  document.querySelectorAll(".screen").forEach((el) => el.classList.toggle("active", el.id === "screen-" + screen));
  document.querySelectorAll(".tab").forEach((el) => el.classList.toggle("active", el.dataset.nav === tabForScreen(screen)));
  window.scrollTo(0, 0);
  syncWaFloat();
  if (screen === "cart") renderCart();
  if (screen === "checkout") renderCheckout();
  if (screen === "shop") renderShop();
  if (screen === "product") renderDetail();
  if (screen === "account") renderAccount();
  if (screen === "address") renderAddressForm();
  if (screen === "giftpacks") renderGiftPacks();
}
function goBack() {
  const prev = state.stack.pop() || "home";
  state.screen = prev;
  document.querySelectorAll(".screen").forEach((el) => el.classList.toggle("active", el.id === "screen-" + prev));
  document.querySelectorAll(".tab").forEach((el) => el.classList.toggle("active", el.dataset.nav === tabForScreen(prev)));
  window.scrollTo(0, 0);
  syncWaFloat();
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
      toast("Default address updated");
      return;
    }
    const addrDelete = e.target.closest("[data-addr-delete]");
    if (addrDelete) {
      const wasDefault = (state.account.addresses.find((a) => a.id === addrDelete.dataset.addrDelete) || {}).isDefault;
      state.account.addresses = state.account.addresses.filter((a) => a.id !== addrDelete.dataset.addrDelete);
      if (wasDefault && state.account.addresses.length) state.account.addresses[0].isDefault = true;
      saveAccount();
      renderAddresses();
      toast("Address deleted");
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
        toast(pack.name + " added to cart");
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
      if (!state.reviewStars) { toast("Please tap the stars to rate this product"); return; }
      const commentEl = $("reviewComment");
      addReview(submitReview.dataset.submitReview, state.reviewStars, commentEl ? commentEl.value : "");
      state.reviewStars = 0;
      toast("Thank you for your review");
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
      toast("Thanks for rating");
      return;
    }
    const reviewDelete = e.target.closest("[data-review-delete]");
    if (reviewDelete) {
      state.reviews = state.reviews.filter((r) => r.id !== reviewDelete.dataset.reviewDelete);
      saveReviews();
      renderMyReviews();
      refreshProductAreas();
      toast("Review deleted");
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
  $("moreWhatsappBtn").addEventListener("click", () => openWhatsapp("Assalam o Alaikum, I have a question about my order."));
  $("moreTourBtn").addEventListener("click", () => showOnboarding());
  $("waFloatBtn").addEventListener("click", () =>
    openWhatsapp("Assalam o Alaikum, I am shopping on the Al-Kareem Cash & Carry app and need help."));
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
    ok = fieldError("accErrName", name ? "" : "Please enter your name.") && ok;
    ok = fieldError("accErrPhone", /^03\d{9}$/.test(phone) ? "" : "Enter a valid 11-digit mobile number starting with 03.") && ok;
    if (!ok) return;
    state.account.name = name;
    state.account.phone = phone;
    saveAccount();
    renderAccount();
    renderMoreProfile();
    toast("Profile saved");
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
    ok = fieldError("addrErrText", address ? "" : "Address is required.") && ok;
    ok = fieldError("addrErrCity", city ? "" : "City is required.") && ok;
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
    toast("Address saved");
    goBack();
  });
  $("promptSaveBtn").addEventListener("click", () => {
    const name = $("promptName").value.trim();
    const phone = $("promptPhone").value.replace(/[\s-]/g, "");
    if (!/^03\d{9}$/.test(phone)) {
      fieldError("promptErrPhone", "Enter a valid 11-digit mobile number starting with 03.");
      return;
    }
    if (name) state.account.name = name;
    state.account.phone = phone;
    saveAccount();
    renderMoreProfile();
    closeAccountPrompt();
    toast("Saved. Checkout will be faster now.");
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
    const idx = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
    if (idx !== onboardIndex) { onboardIndex = idx; syncOnboard(); }
  }, { passive: true });
  const carousel = $("bannerCarousel");
  carousel.addEventListener("scroll", () => {
    const idx = Math.round(carousel.scrollLeft / Math.max(1, carousel.clientWidth));
    if (idx !== state.bannerIndex) { state.bannerIndex = idx; syncBannerDots(); }
  }, { passive: true });
  carousel.addEventListener("touchstart", () => clearInterval(state.bannerTimer), { passive: true });
  carousel.addEventListener("touchend", () => startBannerAuto(), { passive: true });
  window.addEventListener("resize", syncHeaderHeight);
}

/* ---------------- Onboarding (first open) ---------------- */
const ONBOARD_SLIDES = [
  { slug: "almonds-badam", mark: true, title: "Welcome to Al-Kareem Cash & Carry", sub: "Hasilpur's own grocery store, now on your phone." },
  { slug: "tapal-danedar-430gm", title: null, sub: "Rice, tea, ghee, dry fruits, spices and more — best prices every day." },
  { slug: "coca-cola-15l-fanta-small-free", title: "Cash on Delivery", sub: "Order from home, pay cash when your groceries arrive. Delivery in Hasilpur, 7am–11pm." },
  { slug: "pistachios-pista", title: "Track Your Order", sub: "See your order status live — placed, confirmed, packed, delivered." },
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
    const title = s.title || `Shop ${count}+ Products`;
    const photo = onboardPhoto(s.slug);
    const img = photo
      ? `<img src="${esc(photo)}" alt="" ${i > 0 ? 'loading="lazy"' : ""} onerror="this.remove()" />`
      : "";
    const mark = s.mark ? `<img class="onboard-mark" src="icon.png" alt="Al-Kareem Cash &amp; Carry" />` : "";
    return `<div class="onboard-slide${s.mark ? " has-mark" : ""}">
      <div class="onboard-photo-wrap">${img}${mark}</div>
      <h2>${esc(title)}</h2>
      <p>${esc(s.sub)}</p>
    </div>`;
  }).join("");
  $("onboardDots").innerHTML = ONBOARD_SLIDES.map((_, i) =>
    `<button data-ob-dot="${i}" class="${i === 0 ? "active" : ""}" aria-label="Go to screen ${i + 1}"></button>`).join("");
  onboardIndex = 0;
  syncOnboard();
}

function syncOnboard() {
  document.querySelectorAll("#onboardDots button").forEach((d, i) =>
    d.classList.toggle("active", i === onboardIndex));
  $("onboardNext").textContent = onboardIndex >= ONBOARD_SLIDES.length - 1 ? "Get Started" : "Next";
}

function onboardGo(i) {
  const track = $("onboardTrack");
  track.scrollTo({ left: i * track.clientWidth, behavior: "smooth" });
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
  bindEvents();
  updateCartBadges();
  syncHeaderHeight();
  await loadData();
  detectPriceDrops();
  renderBanner();
  renderPriceDropAlerts();
  renderLoyaltyStrip();
  renderHomeReorder();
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
    setTimeout(() => toast("Showing saved store data. Live prices update when connected."), 1400);
  }
}

document.addEventListener("DOMContentLoaded", init);
