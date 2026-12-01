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
const WHATSAPP_FALLBACK = "923008852041";
const FETCH_TIMEOUT_MS = 12000;

/* ---------------- State ---------------- */
const state = {
  products: [],
  categories: [],
  offers: [],
  settings: null,
  cart: loadCart(),           // { productId: qty }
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

function productCard(p) {
  const off = discountPct(p);
  return `<article class="p-card">
    <div class="p-img-wrap" data-open="${esc(p.id)}">
      ${imgHtml(p)}
      ${p.badge ? `<span class="p-badge">${esc(p.badge)}</span>` : ""}
      ${off > 0 ? `<span class="p-off-pill">${off}% OFF</span>` : ""}
    </div>
    <div class="p-body" data-open="${esc(p.id)}">
      <span class="p-name">${esc(p.name)}</span>
      ${p.urduName ? `<span class="p-urdu" dir="rtl" lang="ur">${esc(p.urduName)}</span>` : ""}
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
function renderDetail() {
  const p = productById(state.detailId);
  if (!p) { $("productDetail").innerHTML = `<p class="empty-sub">Product not found.</p>`; return; }
  const priced = isPriced(p);
  const available = isAvailable(p);
  const inCart = state.cart[p.id] || 0;
  $("productDetail").innerHTML = `
    <div class="detail-img">${imgHtml(p)}${p.badge ? `<span class="p-badge">${esc(p.badge)}</span>` : ""}</div>
    <div class="detail-body">
      <h2>${esc(p.name)}</h2>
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
function renderCheckout() {
  const t = cartTotals();
  $("coItemsCount").textContent = cartCount();
  $("coTotal").textContent = rs(t.total);
  const s = state.settings || {};
  const branches = [s.branch1, s.branch2].filter(Boolean);
  $("coBranch").innerHTML = branches.map((b) => `<option value="${esc(b)}">${esc(b)}</option>`).join("");
  try {
    const saved = JSON.parse(localStorage.getItem(CUSTOMER_KEY) || "null");
    if (saved) {
      if (!$("coName").value) $("coName").value = saved.name || "";
      if (!$("coPhone").value) $("coPhone").value = saved.phone || "";
      if (!$("coAddress").value) $("coAddress").value = saved.address || "";
      if (saved.city) $("coCity").value = saved.city;
    }
  } catch { /* ignore */ }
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
  };
  try {
    const { status, data } = await fetchJson(API_BASE + "/api/orders", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (status === 201 && data && data.ok && data.order) {
      localStorage.setItem(CUSTOMER_KEY, JSON.stringify({ name: customer.name, phone: customer.phone, address: customer.address, city: customer.city }));
      localStorage.setItem(LAST_ORDER_KEY, JSON.stringify({ number: data.order.number, phone: customer.phone }));
      state.lastOrder = { number: data.order.number, phone: customer.phone };
      state.cart = {};
      saveCart();
      updateCartBadges();
      $("successOrderNumber").textContent = data.order.number;
      $("successTotal").textContent = "Total: " + rs(data.order.total) + " · Cash on Delivery";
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
}

/* ---------------- Navigation ---------------- */
const TAB_SCREENS = ["home", "categories", "cart", "track", "more"];
function navTo(screen, opts = {}) {
  if (opts.reset || TAB_SCREENS.includes(screen)) state.stack = [];
  else if (state.screen !== screen) state.stack.push(state.screen);
  state.screen = screen;
  document.querySelectorAll(".screen").forEach((el) => el.classList.toggle("active", el.id === "screen-" + screen));
  document.querySelectorAll(".tab").forEach((el) => el.classList.toggle("active", el.dataset.nav === screen));
  window.scrollTo(0, 0);
  if (screen === "cart") renderCart();
  if (screen === "checkout") renderCheckout();
  if (screen === "shop") renderShop();
  if (screen === "product") renderDetail();
}
function goBack() {
  const prev = state.stack.pop() || "home";
  state.screen = prev;
  document.querySelectorAll(".screen").forEach((el) => el.classList.toggle("active", el.id === "screen-" + prev));
  document.querySelectorAll(".tab").forEach((el) => el.classList.toggle("active", el.dataset.nav === prev));
  window.scrollTo(0, 0);
  refreshProductAreas();
}
function openProduct(id) {
  state.detailId = id;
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
}

/* ---------------- Init ---------------- */
async function init() {
  bindEvents();
  updateCartBadges();
  syncHeaderHeight();
  await loadData();
  renderBanner();
  renderHomeCategories();
  renderHomeDeals();
  renderHomeOffers();
  renderHomeBest();
  renderHomeBrands();
  renderHomeProducts();
  renderHomeCatRows();
  renderCategories();
  renderShop();
  renderMore();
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
