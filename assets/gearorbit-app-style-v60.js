(function () {
  "use strict";

  const WISH_KEY = "gearorbit_wishlist_v60";
  const CACHE_KEY = "gearorbit_app_catalog_v60";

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
    { key: "all", label: "All gadgets" },
    { key: "mobile", label: "Mobile Accessories" },
    { key: "gps", label: "GPS & Trackers" },
    { key: "audio", label: "Projectors & Audio" },
    { key: "gadgets", label: "Smart Gadgets & Cameras" }
  ];

  const appState = {
    mode: (window.location.search.indexOf("view=techhub") !== -1) ? "techhub" : "watches",
    activeWatchCol: "all",
    activeTechSub: "all",
    heroIdx: 0,
    catalog: [],
    loaded: false,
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
    const text = [p.title, p.product_type, (p.tags || []).join(" "), p.handle].join(" ").toLowerCase();
    // Explicitly exclude watches from Tech Hub
    if (/(watch|watches|timepiece|wrist\s*watch|smartwatch|smart\s*watch|chronograph|quartz|automatic\s*watch)/i.test(text)) {
      return false;
    }
    if (/(tech-?hub|gadget|tracker|finder|tag|airtag|gps|projector|gimbal|headphone|earbud|speaker|camera|tripod|charger|power\s*bank|led|whip|toy|pet|feeder|laser|bluetooth\s*tracker|anti-lost)/i.test(text)) {
      return true;
    }
    return false;
  }

  function classifyTechSub(p) {
    const t = [p.title, p.product_type, (p.tags || []).join(" ")].join(" ").toLowerCase();
    if (/gps|tracker|finder|tag|anti-lost|locator/.test(t)) return "gps";
    if (/projector|audio|headphone|earbud|speaker|mic|sound/.test(t)) return "audio";
    if (/mobile|phone|gimbal|charger|cable|stand|case|power\s*bank/.test(t)) return "mobile";
    return "gadgets";
  }

  function buildCollectionIdMap() {
    const map = {};
    const ctx = window.GEARORBIT_SHOPIFY_CONTEXT || {};
    const cols = Array.isArray(ctx.storeCollections) ? ctx.storeCollections : [];
    cols.forEach(c => {
      const h = String(c.handle || "").toLowerCase();
      let bucket = "";
      if (h.includes("tech") || h.includes("gadget") || h.includes("electronic")) bucket = "techhub";
      else if (h.includes("smart")) bucket = "smarttech";
      else if (h.includes("women") || h.includes("ladies")) bucket = "women";
      else if (h.includes("luxe") || h.includes("luxury")) bucket = "luxe";
      else if (h.includes("sport") || h.includes("active") || h.includes("wheel")) bucket = "sport";
      else if (h.includes("couple") || h.includes("gift")) bucket = "couple";
      else if (h.includes("classic") || h.includes("heritage") || h.includes("vintage")) bucket = "classic";
      else if (h.includes("men")) bucket = "men";
      if (!bucket) return;
      (c.items || []).forEach(it => {
        const key = String(it.id);
        if (!map[key]) map[key] = new Set();
        map[key].add(bucket);
      });
    });
    return map;
  }

  function getWatchBuckets(p, colMap) {
    const set = colMap[String(p.id)] ? new Set(colMap[String(p.id)]) : new Set();
    const t = [p.title, p.product_type, (p.tags || []).join(" ")].join(" ").toLowerCase();
    if (set.size === 0) {
      if (/smart\s*watch|smartwatch|amoled|bluetooth\s*call/.test(t)) set.add("smarttech");
      if (/women|ladies|female|girl|rose\s*gold/.test(t)) set.add("women");
      if (/couple|gift\s*set|combo|pair/.test(t)) set.add("couple");
      if (/sport|car\s*wheel|racing|chronograph|waterproof|tactical/.test(t)) set.add("sport");
      if (/classic|vintage|heritage|wooden|leather\s*strap|retro/.test(t)) set.add("classic");
      if (/luxe|luxury|pagani|skeleton|tourbillon|automatic|mechanical|forsining|winner/.test(t)) set.add("luxe");
      if (/men|gent|male/.test(t) || set.size === 0) set.add("men");
    }
    return set;
  }

  function formatINR(num) {
    const n = Math.round(Number(num) || 0);
    return "₹" + n.toLocaleString("en-IN");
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

  async function loadCatalog() {
    // Try sessionStorage cache first for instant paint
    try {
      const cached = sessionStorage.getItem(CACHE_KEY);
      if (cached) {
        const parsed = JSON.parse(cached);
        if (parsed && parsed.ts && (Date.now() - parsed.ts < 300000) && Array.isArray(parsed.items) && parsed.items.length > 0) {
          appState.catalog = parsed.items;
          appState.loaded = true;
          renderAppGrid();
        }
      }
    } catch (e) {}

    try {
      const all = [];
      for (let page = 1; page <= 3; page++) {
        const res = await fetch("/products.json?limit=250&page=" + page);
        if (!res.ok) break;
        const data = await res.json();
        const batch = Array.isArray(data.products) ? data.products : [];
        all.push.apply(all, batch);
        if (batch.length < 250) break;
      }
      if (all.length > 0) {
        const colMap = buildCollectionIdMap();
        appState.catalog = all.filter(p => {
          const ttl = String(p.title || "").toLowerCase();
          return !ttl.includes("gift card") && !ttl.includes("e-gift");
        }).map(p => {
          const v = (Array.isArray(p.variants) && p.variants.find(x => x && x.available)) || (p.variants && p.variants[0]) || {};
          const price = parseFloat(v.price || "0") || 0;
          const rawCompare = parseFloat(v.compare_at_price || "0") || 0;
          const comparePrice = (rawCompare > price) ? rawCompare : (price + 1500);
          const colSet = colMap[String(p.id)];
          const tech = (colSet && colSet.has("techhub") && !/watch/i.test(p.title || "")) || isTechHubProduct(p);
          return {
            id: p.id,
            handle: p.handle,
            title: p.title,
            url: "/products/" + p.handle,
            variantId: v.id || null,
            available: v.available !== false,
            price: price,
            comparePrice: comparePrice,
            image: getBestImage(p),
            isTech: tech,
            techSub: tech ? classifyTechSub(p) : "",
            watchCols: tech ? [] : Array.from(getWatchBuckets(p, colMap))
          };
        });
        appState.loaded = true;
        try {
          sessionStorage.setItem(CACHE_KEY, JSON.stringify({ ts: Date.now(), items: appState.catalog }));
        } catch (e) {}
        renderAppGrid();
      }
    } catch (e) {
      appState.loaded = true;
      renderAppGrid();
    }
  }

  function getHeroSlides() {
    const assets = window.GEARORBIT_ASSETS || {};
    if (appState.mode === "techhub") {
      return [
        { img: assets.techhubSlide1 || assets.imgHero, badge: "GEARORBIT", title: "TECH HUB", sub: "THE LUXURY GADGET COLLECTION" },
        { img: assets.techhubSlide2 || assets.techhubSlide1, badge: "GEARORBIT TECH", title: "SMART ESSENTIALS", sub: "CURATED ELECTRONICS & TRACKERS" },
        { img: assets.techhubSlide3 || assets.techhubSlide1, badge: "GEARORBIT TECH", title: "NEXT-GEN AUDIO", sub: "PROJECTORS, GIMBALS & GADGETS" }
      ];
    }
    return [
      { img: assets.heroBanner1 || assets.imgHero, badge: "", title: "", sub: "" },
      { img: assets.heroBanner2 || assets.imgHero, badge: "", title: "", sub: "" },
      { img: assets.heroBanner3 || assets.imgHero, badge: "", title: "", sub: "" },
      { img: assets.imgHero || assets.heroBanner1, badge: "", title: "", sub: "" }
    ];
  }

  function renderHero() {
    const slides = getHeroSlides();
    if (!slides.length) return;
    if (appState.heroIdx >= slides.length) appState.heroIdx = 0;
    const s = slides[appState.heroIdx];
    const imgEl = document.getElementById("go-app-hero-img");
    const overlayEl = document.getElementById("go-app-hero-overlay");
    const badgeEl = document.getElementById("go-app-hero-badge");
    const titleEl = document.getElementById("go-app-hero-title");
    const subEl = document.getElementById("go-app-hero-sub");
    const dotsEl = document.getElementById("go-app-hero-dots");

    if (imgEl && s.img) imgEl.src = s.img;
    if (overlayEl) {
      if (s.title) {
        overlayEl.classList.remove("hidden");
        if (badgeEl) badgeEl.textContent = s.badge;
        if (titleEl) titleEl.textContent = s.title;
        if (subEl) subEl.textContent = s.sub;
      } else {
        overlayEl.classList.add("hidden");
      }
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
          renderAppGrid();
        });
      });
    } else {
      if (secTitle) secTitle.textContent = "Shop by collection";
      wrap.innerHTML = WATCH_COLLECTIONS.map(c =>
        `<button type="button" class="go-col-chip ${appState.activeWatchCol === c.key ? "is-active" : ""}" data-watch-chip="${c.key}">${escapeHtml(c.label)}</button>`
      ).join("");
      wrap.querySelectorAll("[data-watch-chip]").forEach(btn => {
        btn.addEventListener("click", () => {
          appState.activeWatchCol = btn.getAttribute("data-watch-chip") || "all";
          renderCollectionChips();
          renderAppGrid();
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
      const addUrl = (window.SHOPIFY_ROUTES && window.SHOPIFY_ROUTES.cart_add_url) || "/cart/add.js";
      const res = await fetch(addUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({ id: Number(variantId), quantity: 1 })
      });
      if (!res.ok) throw new Error("Add failed");
      const cartUrl = (window.SHOPIFY_ROUTES && window.SHOPIFY_ROUTES.cart_url) ? (window.SHOPIFY_ROUTES.cart_url + ".js") : "/cart.js";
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

  function renderAppGrid() {
    const grid = document.getElementById("go-app-product-grid");
    const heading = document.getElementById("go-app-grid-heading");
    const countNote = document.getElementById("go-app-grid-count");
    if (!grid) return;

    if (!appState.loaded) {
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

    let items = [];
    if (appState.mode === "techhub") {
      items = appState.catalog.filter(p => p.isTech);
      if (appState.activeTechSub !== "all") {
        items = items.filter(p => p.techSub === appState.activeTechSub);
      }
      const subObj = TECH_SUBCOLLECTIONS.find(x => x.key === appState.activeTechSub);
      if (heading) heading.textContent = appState.activeTechSub === "all" ? "Tech Hub gadgets" : (subObj ? subObj.label : "Tech Hub gadgets");
    } else {
      items = appState.catalog.filter(p => !p.isTech);
      if (appState.activeWatchCol !== "all") {
        items = items.filter(p => p.watchCols.indexOf(appState.activeWatchCol) !== -1);
      }
      const colObj = WATCH_COLLECTIONS.find(x => x.key === appState.activeWatchCol);
      if (heading) heading.textContent = appState.activeWatchCol === "all" ? "Featured watches" : (colObj ? colObj.label : "Featured watches");
    }

    if (countNote) countNote.textContent = items.length + (items.length === 1 ? " item" : " items");

    if (items.length === 0) {
      grid.innerHTML = `<div class="col-span-full text-center py-12 rounded-2xl bg-white border border-black/5 text-sm text-zinc-500">No items found in this category yet.</div>`;
      return;
    }

    grid.innerHTML = items.map(p => {
      const saved = appState.wishlist.indexOf(String(p.id)) !== -1;
      const heartSvg = saved
        ? `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="currentColor"><path d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>`
        : `<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path stroke-linecap="round" stroke-linejoin="round" d="M4.318 6.318a4.5 4.5 0 000 6.364L12 20.364l7.682-7.682a4.5 4.5 0 00-6.364-6.364L12 7.636l-1.318-1.318a4.5 4.5 0 00-6.364 0z"/></svg>`;
      return `
        <article class="go-app-card">
          <div>
            <div class="go-app-card-imgwrap">
              <a href="${escapeHtml(p.url)}" class="block w-full h-full">
                ${p.image ? `<img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.title)}" loading="lazy" decoding="async" />` : `<div class="w-full h-full flex items-center justify-center text-xs text-zinc-400">GearOrbit</div>`}
              </a>
              <button type="button" class="go-wish-btn ${saved ? "is-saved" : ""}" data-wish-id="${p.id}" aria-label="Save to wishlist">${heartSvg}</button>
            </div>
            <a href="${escapeHtml(p.url)}" class="block mt-2.5 text-[13px] sm:text-sm font-medium leading-snug text-[#141416] line-clamp-2 hover:underline no-underline">${escapeHtml(p.title)}</a>
            <div class="mt-1.5 flex items-baseline gap-2 flex-wrap">
              <span class="text-[15px] sm:text-base font-extrabold text-[#141416]">${formatINR(p.price)}</span>
              ${p.comparePrice > p.price ? `<span class="text-[11px] line-through text-zinc-400">${formatINR(p.comparePrice)}</span>` : ""}
            </div>
          </div>
          <button type="button" class="go-app-atc-btn" data-atc-variant="${p.variantId || ""}" ${!p.available ? "disabled" : ""}>
            ${p.available ? "ADD TO CART" : "SOLD OUT"}
          </button>
        </article>
      `;
    }).join("");

    grid.querySelectorAll("[data-wish-id]").forEach(btn => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        e.stopPropagation();
        toggleWishlist(btn.getAttribute("data-wish-id"));
      });
    });

    grid.querySelectorAll("[data-atc-variant]").forEach(btn => {
      btn.addEventListener("click", (e) => {
        e.preventDefault();
        quickAddToCart(btn.getAttribute("data-atc-variant"), btn);
      });
    });
  }

  function switchMode(newMode) {
    appState.mode = newMode === "techhub" ? "techhub" : "watches";
    appState.heroIdx = 0;
    renderModeButtons();
    renderHero();
    renderCollectionChips();
    renderAppGrid();
    updateDrawerActive();
    try {
      const targetUrl = appState.mode === "techhub" ? "/?view=techhub" : "/";
      if (window.location.pathname === "/") {
        window.history.replaceState({}, "", targetUrl);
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

  function openWishlistModal() {
    const m = document.getElementById("go-wishlist-modal");
    if (m) {
      renderWishlistModal();
      m.classList.remove("hidden");
    }
  }

  function closeWishlistModal() {
    const m = document.getElementById("go-wishlist-modal");
    if (m) m.classList.add("hidden");
  }

  function init() {
    const root = document.getElementById("go-app-home-shell");
    updateWishlistBadge();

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

    // Mode Switcher Buttons
    const btnWatch = document.getElementById("go-mode-watches");
    const btnTech = document.getElementById("go-mode-techhub");
    if (btnWatch) btnWatch.addEventListener("click", () => switchMode("watches"));
    if (btnTech) btnTech.addEventListener("click", () => switchMode("techhub"));

    // Auto-slide Hero every 4.5s
    renderModeButtons();
    renderHero();
    renderCollectionChips();
    renderAppGrid();
    loadCatalog();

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
