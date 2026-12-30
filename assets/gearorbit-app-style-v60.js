(function () {
  "use strict";

  const WISH_KEY = "gearorbit_wishlist_v60";
  const CACHE_KEY = "gearorbit_app_catalog_v63";
  const COLLECTION_CACHE_KEY = "gearorbit_app_collection_v63_";
  const CACHE_TTL = 300000;
  const productFilter = window.GEARORBIT_PRODUCT_FILTER;

  const WATCH_COLLECTIONS = [
    { key: "all", label: "All watches" },
    { key: "smarttech", label: "SmartTech Collection" },
    { key: "women", label: "Women's Watches" },
    { key: "luxe", label: "Luxe Collection" },
    { key: "sport", label: "Sport & Active" },
    { key: "couple", label: "Couple & Gift Sets" },
    { key: "men", label: "Men's Watches" },
    { key: "classic", label: "Classic Timepieces" }
  ];

  const TECH_SUBCOLLECTIONS = [
    { key: "all", label: "All Gadgets" },
    { key: "trackers", label: "Trackers" },
    { key: "projectors", label: "Projectors" },
    { key: "audio", label: "Audio" },
    { key: "cameras", label: "Cameras & Gimbals" }
  ];

  const appState = {
    mode: (window.location.search.indexOf("view=techhub") !== -1) ? "techhub" : "watches",
    activeWatchCol: "all",
    activeTechSub: "all",
    budget: "all",
    sort: "featured",
    search: "",
    heroIdx: 0,
    catalog: [],
    loaded: false,
    collections: {},
    collectionErrors: {},
    collectionRequests: {},
    wishlist: loadWishlist()
  };

  function loadWishlist() {
    try {
      const raw = localStorage.getItem(WISH_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr.map(String) : [];
    } catch (e) {
      return [];
    }
  }

  function saveWishlist() {
    try { localStorage.setItem(WISH_KEY, JSON.stringify(appState.wishlist)); } catch (e) {}
    updateWishlistBadge();
  }

  function toggleWishlist(prodId) {
    const idStr = String(prodId);
    const idx = appState.wishlist.indexOf(idStr);
    if (idx === -1) appState.wishlist.push(idStr);
    else appState.wishlist.splice(idx, 1);
    saveWishlist();
    renderAppGrid();
    renderWishlistModal();
    syncProductWishlistButtons();
  }

  function syncProductWishlistButtons() {
    const currentId = window.SHOPIFY_CONTEXT && window.SHOPIFY_CONTEXT.productId;
    document.querySelectorAll("#go-product-wishlist, [data-related-wish]").forEach(button => {
      const id = button.getAttribute("data-related-wish") || currentId;
      const saved = id && appState.wishlist.includes(String(id));
      button.textContent = saved ? "♥" : "♡";
      button.classList.toggle("is-saved", !!saved);
      button.setAttribute("aria-pressed", String(!!saved));
      button.setAttribute("aria-label", saved ? "Remove from wishlist" : "Save to wishlist");
    });
  }

  function updateWishlistBadge() {
    const b = document.getElementById("go-wishlist-badge");
    if (!b) return;
    if (appState.wishlist.length > 0) {
      b.textContent = String(appState.wishlist.length);
      b.classList.remove("hidden");
    } else {
      b.classList.add("hidden");
    }
  }

  function isTechHubProduct(p) {
    if (productFilter.isWatch(p)) return false;
    const tags = Array.isArray(p.tags) ? p.tags.join(" ") : (p.tags || "");
    const text = [p.title, p.product_type, tags, p.handle].join(" ").replace(/[-_]/g, " ");
    return /\b(tech\s*hub|gadgets?|trackers?|finders?|airtag|gps|projectors?|gimbals?|headphones?|earbuds?|speakers?|cameras?|tripods?|chargers?|power\s*banks?|toys?|feeders?|lasers?)\b/i.test(text);
  }

  function classifyTechSub(p) {
    const tags = Array.isArray(p.tags) ? p.tags.join(" ") : (p.tags || "");
    const t = [p.title, p.product_type, tags, p.handle].join(" ").replace(/[-_]/g, " ");
    if (/\b(?:gps|trackers?|finders?|airtag|anti\s*lost|locators?)\b/i.test(t)) return "trackers";
    if (/\bprojectors?\b/i.test(t)) return "projectors";
    if (/\b(?:gimbals?|cameras?|webcams?|action\s*cams?|dash\s*cams?)\b/i.test(t)) return "cameras";
    if (/\b(?:audio|headphones?|earbuds?|earphones?|speakers?|microphones?|mics?|soundbars?|bluetooth\s*speakers?)\b/i.test(t)) return "audio";
    return "";
  }

  const COLLECTION_ALIASES = {
    smarttech: ["smarttech collection", "smarttech", "smart watches", "smartwatches"],
    women: ["women's watches", "womens watches", "women s watches", "women watches", "ladies watches"],
    luxe: ["luxe collection", "luxe", "luxury watches"],
    sport: ["sport & active", "sport active", "sports active", "sport and active"],
    couple: ["couple & gift sets", "couple gift sets", "couple and gift sets", "gift sets"],
    men: ["men's watches", "mens watches", "men s watches", "men watches"],
    classic: ["classic timepieces", "heritage collection"],
    techhub: ["gearorbit tech hub", "tech hub", "techhub", "gadgets", "electronics", "tech gadgets"],
    mobile: ["mobile accessories"],
    gps: ["gps & trackers", "gps trackers", "gps and trackers"],
    audio: ["projectors & audio", "projectors audio", "projectors and audio"],
    gadgets: ["smart gadgets & cameras", "smart gadgets cameras", "smart gadgets and cameras", "smart gadgets"]
  };

  function collectionName(value) {
    return String(value || "").toLowerCase().replace(/[-_]/g, " ").replace(/\s+/g, " ").trim();
  }

  function resolveCollection(key) {
    const ctx = window.GEARORBIT_SHOPIFY_CONTEXT || window.SHOPIFY_CONTEXT || {};
    const cols = Array.isArray(ctx.storeCollections) ? ctx.storeCollections : [];
    const aliases = (COLLECTION_ALIASES[key] || []).map(collectionName);
    return cols.find(c => c.handle && aliases.includes(collectionName(c.title))) ||
      cols.find(c => c.handle && aliases.includes(collectionName(c.handle))) || null;
  }

  function homepageCollections() {
    const config = document.getElementById("go-app-watch-collection-config");
    if (config && config.dataset.configured === "true") {
      return Array.from(config.querySelectorAll("[data-home-collection]"), el => ({
        key: el.dataset.handle,
        handle: el.dataset.handle,
        title: el.dataset.title,
        url: el.dataset.url
      })).filter(c => c.handle);
    }
    return WATCH_COLLECTIONS.filter(c => c.key !== "all").map(c => {
      const collection = resolveCollection(c.key);
      return collection && { key: c.key, handle: collection.handle, title: collection.title, url: collection.url };
    }).filter(Boolean);
  }

  function selectedCollection() {
    if (appState.mode === "watches") {
      return appState.activeWatchCol === "all" ? null : {
        collection: homepageCollections().find(c => c.key === appState.activeWatchCol) || resolveCollection(appState.activeWatchCol),
        tech: false
      };
    }
    return { collection: resolveCollection("techhub"), tech: true, sub: appState.activeTechSub };
  }

  function formatINR(num) {
    const n = Number(num) || 0;
    return "₹" + n.toLocaleString("en-IN", { maximumFractionDigits: 2 });
  }

  function getBestImage(p) {
    if (Array.isArray(p.images) && p.images.length > 0) {
      const hd = p.images.find(im => im && im.src && (!im.width || im.width >= 480)) || p.images[0];
      if (hd && hd.src) return hd.src;
    }
    return "";
  }

  function escapeHtml(s) {
    return String(s || "").replace(/[&<>"']/g, c => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[c]));
  }

  function normalizeProduct(p, inTechCollection) {
    const v = (Array.isArray(p.variants) && p.variants.find(x => x && x.available)) || (p.variants && p.variants[0]) || {};
    const price = parseFloat(v.price || "0") || 0;
    const rawCompare = parseFloat(v.compare_at_price || "0") || 0;
    const tech = !productFilter.isWatch(p) && (inTechCollection || isTechHubProduct(p));
    return {
      id: p.id,
      handle: p.handle,
      title: p.title,
      url: "/products/" + p.handle,
      variantId: v.id || null,
      available: v.available !== false,
      price: price,
      comparePrice: rawCompare > price ? rawCompare : null,
      image: getBestImage(p),
      isTech: tech,
      isWatch: productFilter.isWatch(p),
      flagship: price >= 1800 && productFilter.isWatch(p) && /\b(?:smart\s*watches?|smartwatch(?:es)?|automatic|mechanical|3d|car\s+wheel|chronographs?|luxury|luxe)\b/i.test([p.title, p.product_type, Array.isArray(p.tags) ? p.tags.join(" ") : p.tags, p.handle].join(" ").replace(/[-_]/g, " ")),
      techSub: tech ? classifyTechSub(p) : ""
    };
  }

  async function fetchProducts(url) {
    const products = [];
    for (let page = 1; ; page++) {
      const res = await fetch(url + "?limit=250" + (page > 1 ? "&page=" + page : ""));
      if (!res.ok) throw new Error("Unable to load products (" + res.status + ")");
      const data = await res.json();
      if (!Array.isArray(data.products)) throw new Error("Invalid product response");
      products.push.apply(products, data.products);
      if (data.products.length < 250) return products;
    }
  }

  function saveCatalog() {
    [sessionStorage, localStorage].forEach(storage => {
      try {
        storage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), items: appState.catalog }));
      } catch (e) {
        console.warn("Unable to save catalog cache", e);
      }
    });
  }

  function applyTechMembership(items) {
    const techById = new Map(items.filter(p => p.isTech).map(p => [String(p.id), p]));
    appState.catalog = appState.catalog.map(p => techById.get(String(p.id)) || p);
    if (appState.loaded) saveCatalog();
  }

  function ensureCollection(selected) {
    if (!selected || !selected.collection) {
      renderAppGrid();
      return;
    }
    const handle = selected.collection.handle;
    if (appState.collections[handle] || appState.collectionRequests[handle]) {
      renderAppGrid();
      return;
    }
    try {
      const cached = JSON.parse(sessionStorage.getItem(COLLECTION_CACHE_KEY + handle));
      if (cached && Date.now() - cached.ts < CACHE_TTL && Array.isArray(cached.items)) {
        appState.collections[handle] = cached.items;
        if (selected.tech) applyTechMembership(cached.items);
        renderAppGrid();
        return;
      }
    } catch (e) {
      console.warn("Unable to read collection cache", e);
    }
    delete appState.collectionErrors[handle];
    appState.collectionRequests[handle] = true;
    renderAppGrid();
    const rootUrl = ((window.SHOPIFY_ROUTES || {}).rootUrl || "/").replace(/\/+$/, "");
    fetchProducts(rootUrl + "/collections/" + encodeURIComponent(handle) + "/products.json")
      .then(products => {
        const items = products.filter(p => !productFilter.isExcluded(p)).map(p => normalizeProduct(p, selected.tech));
        appState.collections[handle] = items;
        if (selected.tech) applyTechMembership(items);
        try {
          sessionStorage.setItem(COLLECTION_CACHE_KEY + handle, JSON.stringify({ ts: Date.now(), items: items }));
        } catch (e) {
          console.warn("Unable to save collection cache", e);
        }
      })
      .catch(e => {
        console.error("Unable to load collection " + handle, e);
        appState.collectionErrors[handle] = true;
      })
      .finally(() => {
        delete appState.collectionRequests[handle];
        renderAppGrid();
      });
  }

  function loadSelectedCollection() {
    if (appState.mode === "watches" && document.getElementById("go-app-watch-collections")) {
      const selected = selectedCollection();
      const collections = selected ? (selected.collection ? [selected.collection] : []) : homepageCollections();
      collections.forEach(collection => ensureCollection({ collection: collection, tech: false }));
      renderAppGrid();
    } else {
      ensureCollection(selectedCollection());
    }
  }

  async function loadCatalog() {
    [sessionStorage, localStorage].some(storage => {
      try {
        const parsed = JSON.parse(storage.getItem(CACHE_KEY));
        if (parsed && Array.isArray(parsed.items) && parsed.items.length > 0) {
          appState.catalog = parsed.items;
          appState.loaded = true;
          renderAppGrid();
          return true;
        }
      } catch (e) {
        console.warn("Unable to read catalog cache", e);
      }
      return false;
    });
    try {
      const all = await fetchProducts("/products.json");
      const techCollection = resolveCollection("techhub");
      const techItems = techCollection && appState.collections[techCollection.handle];
      const techIds = new Set((techItems || (techCollection && Array.isArray(techCollection.items) ? techCollection.items : [])).map(p => String(p.id)));
      appState.catalog = all.filter(p => !productFilter.isExcluded(p))
        .map(p => normalizeProduct(p, techIds.has(String(p.id))));
      appState.loaded = true;
      saveCatalog();
      renderAppGrid();
    } catch (e) {
      console.error("Unable to load catalog", e);
      appState.loaded = true;
      appState.catalogError = !appState.catalog.length;
      renderAppGrid();
    }
  }

  function getHeroSlides() {
    const assets = window.GEARORBIT_ASSETS || {};
    if (appState.mode === "techhub") {
      return [
        { img: assets.techhubSlide1 || assets.imgHero },
        { img: assets.techhubSlide2 || assets.techhubSlide1 },
        { img: assets.techhubSlide3 || assets.techhubSlide1 }
      ];
    }
    return [
      { img: assets.heroBanner1 || assets.imgHero, badge: "", title: "", sub: "" },
      { img: assets.heroBanner2 || assets.imgHero, badge: "", title: "", sub: "" },
      { img: assets.heroBanner3 || assets.imgHero, badge: "", title: "", sub: "" }
    ];
  }

  function renderHero() {
    const slides = getHeroSlides();
    if (!slides.length) return;
    if (appState.heroIdx >= slides.length) appState.heroIdx = 0;
    const s = slides[appState.heroIdx];
    const imgEl = document.getElementById("go-app-hero-img");
    const dotsEl = document.getElementById("go-app-hero-dots");

    if (imgEl && s.img) {
      imgEl.src = s.img;
      imgEl.alt = appState.mode === "techhub" ? "GearOrbit Tech Hub electronics and gadgets" : "GearOrbit featured watches";
    }
    if (dotsEl) {
      dotsEl.innerHTML = slides.map((_, idx) =>
        `<button type="button" class="go-hero-dot ${idx === appState.heroIdx ? "is-active" : ""}" data-hero-dot="${idx}" aria-label="Slide ${idx + 1}"></button>`
      ).join("");
      dotsEl.querySelectorAll("[data-hero-dot]").forEach(btn => {
        btn.addEventListener("click", () => {
          appState.heroIdx = Number(btn.getAttribute("data-hero-dot")) || 0;
          renderHero();
        });
      });
    }
  }

  function renderModeButtons() {
    const btnWatch = document.getElementById("go-mode-watches");
    const btnTech = document.getElementById("go-mode-techhub");
    if (btnWatch) btnWatch.classList.toggle("is-active", appState.mode === "watches");
    if (btnTech) btnTech.classList.toggle("is-active", appState.mode === "techhub");
  }

  function renderCollectionChips() {
    const wrap = document.getElementById("go-app-col-chips");
    const secTitle = document.getElementById("go-app-col-section-title");
    if (!wrap) return;
    if (appState.mode === "techhub") {
      if (secTitle) secTitle.textContent = "Shop by category";
      wrap.innerHTML = TECH_SUBCOLLECTIONS.map(c =>
        `<button type="button" class="go-col-chip ${appState.activeTechSub === c.key ? "is-active" : ""}" data-tech-chip="${c.key}">${escapeHtml(c.label)}</button>`
      ).join("");
      wrap.querySelectorAll("[data-tech-chip]").forEach(btn => {
        btn.addEventListener("click", () => {
          appState.activeTechSub = btn.getAttribute("data-tech-chip") || "all";
          renderCollectionChips();
          loadSelectedCollection();
        });
      });
    } else {
      if (secTitle) secTitle.textContent = "Shop by collection";
      const collections = [{ key: "all", title: "All watches" }].concat(homepageCollections());
      wrap.innerHTML = collections.map(c =>
        `<button type="button" class="go-col-chip ${appState.activeWatchCol === c.key ? "is-active" : ""}" data-watch-chip="${escapeHtml(c.key)}">${escapeHtml(c.title)}</button>`
      ).join("");
      wrap.querySelectorAll("[data-watch-chip]").forEach(btn => {
        btn.addEventListener("click", () => {
          appState.activeWatchCol = btn.getAttribute("data-watch-chip") || "all";
          renderCollectionChips();
          loadSelectedCollection();
        });
      });
    }
  }

  async function quickAddToCart(variantId, btnEl) {
    if (!variantId) return;
    const origText = btnEl.textContent;
    btnEl.disabled = true;
    btnEl.textContent = "ADDING...";
    try {
      const routes = window.SHOPIFY_ROUTES || {};
      const addUrl = (routes.cartAddUrl || "/cart/add").replace(/\/+$/, "") + ".js";
      const res = await fetch(addUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({ id: Number(variantId), quantity: 1 })
      });
      if (!res.ok) throw new Error("Add failed");
      const cartUrl = (routes.cartUrl || "/cart").replace(/\/+$/, "") + ".js";
      const cRes = await fetch(cartUrl);
      if (cRes.ok) {
        const cData = await cRes.json();
        const badge = document.getElementById("cart-badge");
        if (badge) badge.textContent = String(cData.item_count || 0);
      }
      btnEl.textContent = "ADDED ✓";
      btnEl.style.background = "#A88948";
      setTimeout(() => {
        btnEl.textContent = origText;
        btnEl.style.background = "";
        btnEl.disabled = false;
      }, 1300);
    } catch (e) {
      btnEl.textContent = "TRY AGAIN";
      setTimeout(() => {
        btnEl.textContent = origText;
        btnEl.disabled = false;
      }, 1400);
    }
  }

  function filterAndSort(items, preserveFeaturedOrder) {
    const query = appState.search.trim().toLowerCase();
    return items.filter(p => {
      if (query && !p.title.toLowerCase().includes(query)) return false;
      if (appState.budget === "under") return p.price < 999;
      if (appState.budget === "middle") return p.price >= 1000 && p.price <= 2500;
      if (appState.budget === "high") return p.price > 2500;
      return true;
    }).sort((a, b) => {
      if (appState.sort === "low") return a.price - b.price;
      if (appState.sort === "high") return b.price - a.price;
      return appState.mode === "watches" && !preserveFeaturedOrder ? Number(!!b.flagship) - Number(!!a.flagship) || b.price - a.price : 0;
    });
  }

  function productCard(p) {
    const saved = appState.wishlist.indexOf(String(p.id)) !== -1;
    const heartSvg = saved
      ? `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="currentColor"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>`
      : `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"/></svg>`;
    const comparePrice = Number(p.comparePrice) > p.price ? Number(p.comparePrice) : p.price + 1500;
    const discount = Math.max(0, Math.round((comparePrice - p.price) / comparePrice * 100));
    return `
      <article class="go-app-card">
        <div>
          <div class="go-app-card-imgwrap">
            <a href="${escapeHtml(p.url)}" class="block w-full h-full">
              ${p.image ? `<img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.title)}" loading="lazy" decoding="async" />` : `<div class="w-full h-full flex items-center justify-center text-xs text-zinc-400">GearOrbit</div>`}
            </a>
            ${p.flagship ? '<span class="go-bestseller">BESTSELLER</span>' : ""}
            <button type="button" class="go-wish-btn ${saved ? "is-saved" : ""}" data-wish-id="${escapeHtml(p.id)}" aria-label="${saved ? "Remove from wishlist" : "Save to wishlist"}" aria-pressed="${saved}">${heartSvg}</button>
          </div>
          <a href="${escapeHtml(p.url)}" class="block mt-2.5 text-[13px] sm:text-sm font-medium leading-snug text-[#141416] line-clamp-2 hover:underline no-underline">${escapeHtml(p.title)}</a>
          <div class="mt-1.5 flex items-baseline gap-2 flex-wrap">
            <span class="text-[15px] sm:text-base font-extrabold text-[#141416]">${formatINR(p.price)}</span>
            <span class="text-[11px] line-through text-zinc-400">${formatINR(comparePrice)}</span><span class="go-discount">${discount}% OFF</span>
          </div>
        </div>
        <button type="button" class="go-app-atc-btn" data-atc-variant="${escapeHtml(p.variantId || "")}" ${!p.available ? "disabled" : ""}>
          ${p.available ? "ADD TO CART" : "SOLD OUT"}
        </button>
      </article>`;
  }

  function bindProductCards(container) {
    container.querySelectorAll("[data-wish-id]").forEach(btn => {
      btn.addEventListener("click", e => {
        e.preventDefault();
        e.stopPropagation();
        toggleWishlist(btn.getAttribute("data-wish-id"));
      });
    });
    container.querySelectorAll("[data-atc-variant]").forEach(btn => {
      btn.addEventListener("click", e => {
        e.preventDefault();
        quickAddToCart(btn.getAttribute("data-atc-variant"), btn);
      });
    });
  }

  function renderTrending() {
    const section = document.getElementById("go-app-trending");
    const list = document.getElementById("go-app-trending-list");
    if (!section || !list) return;
    const items = filterAndSort(appState.catalog.filter(p => p.flagship && p.isWatch && !p.isTech)).slice(0, 8);
    const visible = appState.mode === "watches" && appState.activeWatchCol === "all" && items.length > 0;
    section.classList.toggle("hidden", !visible);
    list.innerHTML = visible ? items.map(productCard).join("") : "";
    if (visible) bindProductCards(list);
  }

  function renderWatchCollections(container) {
    const selected = selectedCollection();
    const all = homepageCollections();
    const collections = selected ? (selected.collection ? all.filter(c => c.handle === selected.collection.handle) : []) : all;
    if (selected && selected.collection && !collections.length) collections.push(selected.collection);
    if (!collections.length) {
      container.innerHTML = '<p class="text-sm text-zinc-500">No watch collections are available. Choose collections in the theme editor.</p>';
      return;
    }
    const positions = new Map(Array.from(container.querySelectorAll("[data-collection-scroll]"), el => [el.dataset.collectionScroll, el.scrollLeft]));
    container.innerHTML = collections.map(collection => {
      const handle = collection.handle;
      const title = collection.title || handle;
      const url = (collection.url || (((window.SHOPIFY_ROUTES || {}).rootUrl || "/").replace(/\/+$/, "") + "/collections/" + encodeURIComponent(handle))) + "?view=watch-all";
      let content;
      if (appState.collectionErrors[handle]) {
        content = `<p class="text-sm text-zinc-500">Unable to load this collection. <button type="button" class="underline" data-retry-home-collection="${escapeHtml(handle)}">Try again</button></p>`;
      } else if (!appState.collections[handle]) {
        content = '<p class="text-sm text-zinc-500">Loading watches…</p>';
      } else {
        const items = filterAndSort(appState.collections[handle].filter(p => p.isWatch && !p.isTech), true).slice(0, 5);
        content = items.length
          ? `<div class="go-collection-carousel" data-collection-scroll="${escapeHtml(handle)}" tabindex="0" role="region" aria-label="${escapeHtml(title)} watches, scroll horizontally">${items.map(productCard).join("")}</div>`
          : '<p class="text-sm text-zinc-500">No matching watches in this collection.</p>';
      }
      return `<section class="go-home-collection">
        <div class="go-home-collection-heading"><h3>${escapeHtml(title)}</h3><a href="${escapeHtml(url)}" aria-label="View more ${escapeHtml(title)}">View More</a></div>
        ${content}
      </section>`;
    }).join("");
    container.querySelectorAll("[data-collection-scroll]").forEach(el => {
      if (positions.has(el.dataset.collectionScroll)) el.scrollLeft = positions.get(el.dataset.collectionScroll);
    });
    container.querySelectorAll("[data-retry-home-collection]").forEach(button => {
      button.addEventListener("click", () => {
        const collection = collections.find(c => c.handle === button.dataset.retryHomeCollection);
        if (collection) ensureCollection({ collection: collection, tech: false });
      });
    });
    bindProductCards(container);
  }

  function renderAppGrid() {
    const grid = document.getElementById("go-app-product-grid");
    const heading = document.getElementById("go-app-grid-heading");
    const countNote = document.getElementById("go-app-grid-count");
    if (!grid) return;
    renderTrending();

    const watchCollections = document.getElementById("go-app-watch-collections");
    if (watchCollections) {
      const showWatches = appState.mode === "watches";
      watchCollections.hidden = !showWatches;
      grid.hidden = showWatches && appState.activeWatchCol !== "all";
      if (showWatches) {
        renderWatchCollections(watchCollections);
        if (appState.activeWatchCol !== "all") {
          if (heading) heading.textContent = "Watch collections";
          if (countNote) countNote.textContent = "";
          return;
        }
      }
    }

    const selected = selectedCollection();
    const handle = selected && selected.collection && selected.collection.handle;
    if (selected && !handle) {
      grid.innerHTML = `<div class="col-span-full text-center py-12 text-sm text-zinc-500">This Shopify collection is not available.</div>`;
      if (countNote) countNote.textContent = "";
      return;
    }
    if (handle && appState.collectionErrors[handle]) {
      grid.innerHTML = `<div class="col-span-full text-center py-12 text-sm text-zinc-500">Unable to load this collection. <button type="button" class="underline" id="go-retry-collection">Try again</button></div>`;
      if (countNote) countNote.textContent = "";
      document.getElementById("go-retry-collection").addEventListener("click", loadSelectedCollection);
      return;
    }
    if ((!selected && !appState.loaded) || (handle && !appState.collections[handle])) {
      grid.innerHTML = Array.from({ length: 6 }).map(() => `
        <div class="go-app-card animate-pulse">
          <div class="go-app-card-imgwrap bg-zinc-200/70"></div>
          <div class="h-3.5 bg-zinc-300/70 rounded mt-3 w-5/6"></div>
          <div class="h-3.5 bg-zinc-300/60 rounded mt-1.5 w-1/2"></div>
          <div class="h-9 bg-zinc-300/80 rounded-xl mt-3"></div>
        </div>
      `).join("");
      return;
    }

    if (!selected && appState.catalogError) {
      grid.innerHTML = `<div class="col-span-full text-center py-12 text-sm text-zinc-500">Unable to load products. Please refresh to try again.</div>`;
      return;
    }
    let items = selected ? appState.collections[handle].slice() : appState.catalog.slice();
    if (appState.mode === "techhub") {
      items = items.filter(p => p.isTech);
      if (selected.sub && selected.sub !== "all") {
        items = items.filter(p => p.techSub === selected.sub);
      }
      const subObj = TECH_SUBCOLLECTIONS.find(x => x.key === appState.activeTechSub);
      if (heading) heading.textContent = appState.activeTechSub === "all" ? "Tech Hub gadgets" : (subObj ? subObj.label : "Tech Hub gadgets");
    } else {
      items = items.filter(p => !p.isTech);
      const colObj = WATCH_COLLECTIONS.find(x => x.key === appState.activeWatchCol);
      if (heading) heading.textContent = appState.activeWatchCol === "all" ? "Featured watches" : (colObj ? colObj.label : "Featured watches");
    }

    items = filterAndSort(items);
    if (countNote) countNote.textContent = items.length + (items.length === 1 ? " item" : " items");

    if (items.length === 0) {
      grid.innerHTML = `<div class="col-span-full text-center py-12 rounded-2xl bg-white border border-black/5 text-sm text-zinc-500">No items found in this category yet.</div>`;
      return;
    }

    grid.innerHTML = items.map(productCard).join("");
    bindProductCards(grid);
  }

  function switchMode(newMode) {
    appState.mode = newMode === "techhub" ? "techhub" : "watches";
    appState.heroIdx = 0;
    renderModeButtons();
    renderHero();
    renderCollectionChips();
    loadSelectedCollection();
    updateDrawerActive();
    try {
      if ((window.SHOPIFY_CONTEXT || {}).template === "index") {
        const targetUrl = new URL(window.location.href);
        if (appState.mode === "techhub") targetUrl.searchParams.set("view", "techhub");
        else targetUrl.searchParams.delete("view");
        window.history.replaceState(window.history.state, "", targetUrl.pathname + targetUrl.search + targetUrl.hash);
      }
    } catch (e) {}
  }

  function openDrawer() {
    const d = document.getElementById("go-app-drawer");
    const b = document.getElementById("go-app-drawer-backdrop");
    if (d) d.classList.remove("hidden");
    if (b) b.classList.remove("hidden");
    updateDrawerActive();
  }

  function closeDrawer() {
    const d = document.getElementById("go-app-drawer");
    const b = document.getElementById("go-app-drawer-backdrop");
    if (d) d.classList.add("hidden");
    if (b) b.classList.add("hidden");
  }

  function updateDrawerActive() {
    document.querySelectorAll("[data-drawer-mode]").forEach(el => {
      const m = el.getAttribute("data-drawer-mode");
      el.classList.toggle("is-active", (m === "home" && appState.mode === "watches" && appState.activeWatchCol === "all") || (m === "techhub" && appState.mode === "techhub"));
    });
    document.querySelectorAll("[data-drawer-col]").forEach(el => {
      const c = el.getAttribute("data-drawer-col");
      el.classList.toggle("is-active", appState.mode === "watches" && appState.activeWatchCol === c);
    });
  }

  function renderWishlistModal() {
    const listEl = document.getElementById("go-wishlist-items");
    if (!listEl) return;
    const savedProds = appState.catalog.filter(p => appState.wishlist.indexOf(String(p.id)) !== -1);
    if (savedProds.length === 0) {
      listEl.innerHTML = `<p class="text-sm text-zinc-500 text-center py-8">Your wishlist is empty. Tap ♡ on any timepiece or gadget to save it.</p>`;
      return;
    }
    listEl.innerHTML = savedProds.map(p => `
      <div class="flex items-center gap-3 p-2.5 rounded-xl bg-[#F4F3EF] border border-black/5">
        <a href="${escapeHtml(p.url)}" class="w-16 h-16 rounded-lg bg-white overflow-hidden shrink-0 flex items-center justify-center">
          <img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.title)}" class="w-full h-full object-contain p-1" />
        </a>
        <div class="flex-1 min-w-0">
          <a href="${escapeHtml(p.url)}" class="text-xs font-semibold text-[#141416] line-clamp-2 hover:underline no-underline">${escapeHtml(p.title)}</a>
          <div class="text-sm font-bold mt-0.5 text-[#141416]">${formatINR(p.price)}</div>
        </div>
        <button type="button" class="text-xs px-2.5 py-1.5 rounded-lg bg-white border border-black/10 text-zinc-600" data-wish-remove="${p.id}">✕</button>
      </div>
    `).join("");
    listEl.querySelectorAll("[data-wish-remove]").forEach(btn => {
      btn.addEventListener("click", () => toggleWishlist(btn.getAttribute("data-wish-remove")));
    });
  }

  async function openWishlistModal() {
    const m = document.getElementById("go-wishlist-modal");
    if (m) {
      m.classList.remove("hidden");
      if (!appState.loaded && appState.wishlist.length) {
        const list = document.getElementById("go-wishlist-items");
        if (list) list.textContent = "Loading wishlist…";
        await loadCatalog();
        if (appState.catalogError) {
          if (list) list.textContent = "Unable to load wishlist. Please try again.";
          appState.loaded = false;
          return;
        }
      }
      renderWishlistModal();
    }
  }

  function closeWishlistModal() {
    const m = document.getElementById("go-wishlist-modal");
    if (m) m.classList.add("hidden");
  }

  function init() {
    const root = document.getElementById("go-app-home-shell");
    updateWishlistBadge();
    syncProductWishlistButtons();
    document.addEventListener("gearorbit:related-rendered", syncProductWishlistButtons);
    document.addEventListener("click", event => {
      const wish = event.target.closest("#go-product-wishlist, [data-related-wish]");
      if (wish) {
        const id = wish.getAttribute("data-related-wish") || (window.SHOPIFY_CONTEXT && window.SHOPIFY_CONTEXT.productId);
        if (id) toggleWishlist(id);
        return;
      }
      const add = event.target.closest("[data-related-atc]");
      if (add) quickAddToCart(add.getAttribute("data-related-atc"), add);
    });

    document.querySelectorAll("[data-go-search-product]").forEach(card => {
      if (productFilter.isExcluded({
        title: card.dataset.title,
        product_type: card.dataset.productType,
        handle: card.dataset.handle,
        gift_card: card.dataset.giftCard === "true"
      })) card.remove();
    });
    const searchGrid = document.querySelector("[data-go-search-grid]");
    if (searchGrid && !searchGrid.querySelector("[data-go-search-product]")) {
      searchGrid.innerHTML = '<p class="col-span-full text-sm text-zinc-600">No matching watches or gadgets on this page.</p>';
    }

    document.querySelectorAll("[data-go-product-action]").forEach(button => {
      const target = document.getElementById(button.getAttribute("data-go-product-action"));
      if (!target) return;
      button.addEventListener("click", () => {
        target.click();
      });
      const syncDisabled = () => { button.disabled = target.disabled; };
      syncDisabled();
      new MutationObserver(syncDisabled).observe(target, { attributes: true, attributeFilter: ["disabled"] });
    });

    // Wire Hamburger menu -> App Slide-Out Drawer on all pages
    const menuBtn = document.getElementById("btn-mobile-menu");
    if (menuBtn) {
      menuBtn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopImmediatePropagation();
        openDrawer();
      }, true);
    }

    const closeDrawerBtn = document.getElementById("go-drawer-close");
    const backdrop = document.getElementById("go-app-drawer-backdrop");
    if (closeDrawerBtn) closeDrawerBtn.addEventListener("click", closeDrawer);
    if (backdrop) backdrop.addEventListener("click", closeDrawer);

    // Collapsible Watches group in drawer
    const watchToggle = document.getElementById("go-drawer-watches-toggle");
    const watchGroup = document.getElementById("go-drawer-watches-list");
    const watchArrow = document.getElementById("go-drawer-watches-arrow");
    if (watchToggle && watchGroup) {
      watchToggle.addEventListener("click", () => {
        watchGroup.classList.toggle("hidden");
        if (watchArrow) watchArrow.classList.toggle("rotate-180");
      });
    }

    // Drawer item clicks
    document.querySelectorAll("[data-drawer-mode]").forEach(el => {
      el.addEventListener("click", (e) => {
        const m = el.getAttribute("data-drawer-mode");
        closeDrawer();
        if (root) {
          e.preventDefault();
          if (m === "home") {
            appState.activeWatchCol = "all";
            switchMode("watches");
          } else if (m === "techhub") {
            appState.activeTechSub = "all";
            switchMode("techhub");
          }
          window.scrollTo({ top: 0, behavior: "smooth" });
        }
      });
    });

    document.querySelectorAll("[data-drawer-col]").forEach(el => {
      el.addEventListener("click", (e) => {
        const colKey = el.getAttribute("data-drawer-col") || "all";
        closeDrawer();
        if (root) {
          e.preventDefault();
          appState.activeWatchCol = colKey;
          switchMode("watches");
          const grid = document.getElementById("go-app-grid-heading");
          if (grid) grid.scrollIntoView({ behavior: "smooth", block: "start" });
        }
      });
    });

    // Wishlist buttons
    const hdrWish = document.getElementById("go-header-wishlist");
    const drwWish = document.getElementById("go-drawer-wishlist");
    const closeWish = document.getElementById("go-wishlist-close");
    if (hdrWish) hdrWish.addEventListener("click", openWishlistModal);
    if (drwWish) drwWish.addEventListener("click", () => { closeDrawer(); openWishlistModal(); });
    if (closeWish) closeWish.addEventListener("click", closeWishlistModal);

    // Escape closes drawer/wishlist
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeDrawer();
        closeWishlistModal();
      }
    });

    if (!root) return;

    const search = document.getElementById("go-app-search");
    if (search) search.addEventListener("input", () => {
      appState.search = search.value;
      renderAppGrid();
    });
    const budget = document.getElementById("go-budget-pills");
    if (budget) budget.querySelectorAll("[data-budget]").forEach(button => {
      button.addEventListener("click", () => {
        appState.budget = button.getAttribute("data-budget");
        budget.querySelectorAll("[data-budget]").forEach(item => {
          const active = item === button;
          item.classList.toggle("is-active", active);
          item.setAttribute("aria-pressed", String(active));
        });
        renderAppGrid();
      });
    });
    const sort = document.getElementById("go-app-sort");
    if (sort) sort.addEventListener("change", () => {
      appState.sort = sort.value;
      renderAppGrid();
    });

    window.addEventListener("popstate", () => {
      appState.mode = window.location.search.indexOf("view=techhub") !== -1 ? "techhub" : "watches";
      renderModeButtons();
      renderHero();
      renderCollectionChips();
      loadSelectedCollection();
      updateDrawerActive();
    });

    // Mode Switcher Buttons
    const btnWatch = document.getElementById("go-mode-watches");
    const btnTech = document.getElementById("go-mode-techhub");
    if (btnWatch) btnWatch.addEventListener("click", () => switchMode("watches"));
    if (btnTech) btnTech.addEventListener("click", () => switchMode("techhub"));

    // Auto-slide Hero every 4.5s
    renderModeButtons();
    renderHero();
    renderCollectionChips();
    loadCatalog();
    if (appState.mode === "watches") loadSelectedCollection();
    const techCollection = resolveCollection("techhub");
    if (techCollection) ensureCollection({ collection: techCollection, tech: true });
    if (appState.mode === "techhub") loadSelectedCollection();

    setInterval(() => {
      const slides = getHeroSlides();
      if (slides.length > 1) {
        appState.heroIdx = (appState.heroIdx + 1) % slides.length;
        renderHero();
      }
    }, 4500);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
