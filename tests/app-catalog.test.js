const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const filterSource = fs.readFileSync("assets/gearorbit-product-filter.js", "utf8");
const appSource = fs.readFileSync("assets/gearorbit-app-style-v60.js", "utf8");

function storage() {
  const values = new Map();
  return {
    getItem: key => values.has(key) ? values.get(key) : null,
    setItem: (key, value) => values.set(key, value)
  };
}

function product(id, title, type = "Watches", price = "1000", compare = null) {
  return {
    id, title, product_type: type, handle: "product-" + id, tags: [], images: [],
    variants: [{ id: id + 100, available: true, price, compare_at_price: compare }]
  };
}

function setup(fetch, session = storage(), local = storage()) {
  const nodes = {
    "go-app-product-grid": { innerHTML: "", querySelectorAll: () => [] },
    "go-app-grid-heading": { textContent: "" },
    "go-app-grid-count": { textContent: "" },
    "go-retry-collection": { addEventListener() {} }
  };
  const document = {
    readyState: "loading",
    addEventListener() {},
    querySelectorAll: () => [],
    getElementById: id => nodes[id] || null
  };
  const window = {
    location: { search: "", pathname: "/", href: "https://example.com/" },
    history: { state: null, replaceState() {} },
    SHOPIFY_CONTEXT: {
      storeCollections: [
        { handle: "ladies-special", title: "WOMEN'S WATCHES" },
        { handle: "mens-watches", title: "Men's Watches" },
        { handle: "other-hub", title: "GearOrbit Tech Hub" }
      ]
    }
  };
  const context = vm.createContext({ window, document, fetch, sessionStorage: session, localStorage: local, console, setTimeout, URL });
  vm.runInContext(filterSource, context);
  const exposed = appSource.replace(/\}\)\(\);\s*$/, "window.testApp = { appState, resolveCollection, normalizeProduct, loadCatalog, loadSelectedCollection, renderAppGrid, renderHero, switchMode, quickAddToCart, filterAndSort }; })();");
  vm.runInContext(exposed, context);
  return { app: window.testApp, filter: window.GEARORBIT_PRODUCT_FILTER, nodes, session, local, window };
}

async function settled() {
  for (let i = 0; i < 8; i++) await new Promise(resolve => setImmediate(resolve));
}

test("word-boundary filters exclude apparel and gift cards without hiding dress watches", () => {
  const { filter, app } = setup(() => {});
  for (const name of ["Baby Short Romper", "Halloween baby bodysuit", "Onesie", "Hoodie", "T-shirt", "Shoes", "E-Gift Card"]) {
    assert.equal(filter.isExcluded(product(1, name)), true, name);
  }
  for (const name of ["Women's Dress Watch", "Unknown Brand Chronograph", "Smartwatch with tracker"]) {
    assert.equal(filter.isExcluded(product(1, name)), false, name);
    assert.equal(app.normalizeProduct(product(1, name), false).isTech, false, name);
  }
  assert.equal(app.normalizeProduct(product(2, "GPS Tracker", "Electronics"), false).isTech, true);
  assert.equal(app.normalizeProduct(product(3, "Mystery Device", "Electronics"), true).isTech, true);
  assert.equal(app.normalizeProduct(product(4, "Watch charger", "Accessories"), true).isTech, true);
  assert.equal(app.normalizeProduct(product(5, "Automatic Watch"), false).comparePrice, null);
  assert.equal(app.normalizeProduct(product(5, "Automatic Watch", "Watches", "1000", "3000"), false).comparePrice, 3000);
  assert.equal(/[\x00-\x08\x0b\x0c\x0e-\x1f]/.test(filterSource + appSource), false);
});

test("collection chips use Shopify membership and ignore stale responses", async () => {
  const pending = new Map();
  const requested = [];
  const { app, nodes, session } = setup(url => {
    requested.push(url);
    return new Promise(resolve => pending.set(url, resolve));
  });
  const respond = (url, products) => pending.get(url)({ ok: true, json: async () => ({ products }) });
  assert.equal(app.resolveCollection("women").handle, "ladies-special");
  assert.equal(app.resolveCollection("men").handle, "mens-watches");

  app.appState.activeWatchCol = "women";
  app.loadSelectedCollection();
  app.appState.activeWatchCol = "men";
  app.loadSelectedCollection();
  respond("/collections/mens-watches/products.json?limit=250", [product(1, "Men's Watch")]);
  await settled();
  respond("/collections/ladies-special/products.json?limit=250", [product(2, "Women's Watch"), product(3, "Baby Romper")]);
  await settled();
  assert.match(nodes["go-app-product-grid"].innerHTML, /Men&#39;s Watch/);
  assert.doesNotMatch(nodes["go-app-product-grid"].innerHTML, /Women|Romper/);

  app.appState.activeWatchCol = "women";
  app.loadSelectedCollection();
  assert.match(nodes["go-app-product-grid"].innerHTML, /Women&#39;s Watch/);
  assert.doesNotMatch(nodes["go-app-product-grid"].innerHTML, /Men&#39;s Watch|Romper/);
  assert.equal(requested.length, 2);
  assert.ok(session.getItem("gearorbit_app_collection_v63_ladies-special"));
  const reloaded = setup(() => { throw new Error("unexpected request"); }, session);
  reloaded.app.appState.activeWatchCol = "women";
  reloaded.app.loadSelectedCollection();
  assert.match(reloaded.nodes["go-app-product-grid"].innerHTML, /Women&#39;s Watch/);
});

test("catalog paints local cache synchronously and saves both caches", async () => {
  const session = storage();
  const local = storage();
  const cached = { ts: 1, items: [{ id: 8, title: "Cached Watch", url: "/products/cached", price: 500, comparePrice: 2000, isTech: false, available: true }] };
  local.setItem("gearorbit_app_catalog_v63", JSON.stringify(cached));
  let respond;
  const { app, nodes } = setup(() => new Promise(resolve => { respond = resolve; }), session, local);
  const loading = app.loadCatalog();
  assert.match(nodes["go-app-product-grid"].innerHTML, /Cached Watch/);
  respond({ ok: true, json: async () => ({ products: [product(9, "New Watch")] }) });
  await loading;
  assert.match(nodes["go-app-product-grid"].innerHTML, /New Watch/);
  assert.ok(session.getItem("gearorbit_app_catalog_v63").includes("New Watch"));
  assert.ok(local.getItem("gearorbit_app_catalog_v63").includes("New Watch"));
});

test("Tech Hub categories use whole words and keep unrelated gadgets in All Gadgets", () => {
  const { app } = setup(() => {});
  for (const [title, expected] of [
    ["GPS Tracker", "trackers"], ["Mini Projector", "projectors"],
    ["Bluetooth Speaker", "audio"], ["Camera Gimbal", "cameras"],
    ["Projector Speaker", "projectors"], ["Vintage Tagine", ""],
    ["Phone charger", ""]
  ]) {
    assert.equal(app.normalizeProduct(product(1, title, "Gadgets"), true).techSub, expected, title);
  }
});

test("featured ordering, budget, sort and search compose with collection filtering", async () => {
  const products = [
    product(1, "Basic Watch", "Watches", "800"),
    product(2, "Automatic Watch", "Watches", "2200"),
    product(3, "Smartwatch", "Watches", "3000", "5000"),
    product(4, "Watch strap", "Accessories", "4000")
  ];
  const { app, nodes } = setup(async () => ({ ok: true, json: async () => ({ products }) }));
  await app.loadCatalog();
  let html = nodes["go-app-product-grid"].innerHTML;
  assert.ok(html.indexOf("Smartwatch") < html.indexOf("Basic Watch"));
  assert.match(html, /40% OFF/);
  assert.match(html, /BESTSELLER/);
  assert.equal((html.match(/% OFF/g) || []).length, 3);
  assert.match(html, /₹3,700/);
  assert.match(html, /₹2,300/);
  assert.equal(app.normalizeProduct(products[3], false).flagship, false);
  app.appState.budget = "middle";
  app.appState.search = "watch";
  app.appState.sort = "low";
  app.renderAppGrid();
  html = nodes["go-app-product-grid"].innerHTML;
  assert.match(html, /Automatic Watch/);
  assert.doesNotMatch(html, /Basic Watch|Smartwatch/);
  app.appState.budget = "high";
  app.renderAppGrid();
  assert.match(nodes["go-app-product-grid"].innerHTML, /Smartwatch/);
  app.appState.mode = "techhub";
  const gadgets = ["Mini Projector", "Bluetooth Speaker", "GPS Tracker"].map((title, i) => product(i + 10, title, "Gadgets", String(1100 + i * 100)));
  app.appState.collections["other-hub"] = gadgets.map(p => app.normalizeProduct(p, true));
  app.appState.activeTechSub = "audio";
  app.appState.search = "speaker";
  app.appState.budget = "middle";
  app.renderAppGrid();
  assert.match(nodes["go-app-product-grid"].innerHTML, /Bluetooth Speaker/);
  assert.doesNotMatch(nodes["go-app-product-grid"].innerHTML, /Mini Projector|GPS Tracker/);
});

test("budget filters include boundary prices without a gap", () => {
  const { app } = setup(() => {});
  const prices = [998, 999, 999.99, 1000, 2500, 2500.01];
  const items = prices.map((price, i) => app.normalizeProduct(product(i, "Watch " + i, "Watches", String(price)), false));
  for (const [budget, expected] of [
    ["under", [998]],
    ["middle", [1000, 2500]],
    ["high", [2500, 2500.01]]
  ]) {
    app.appState.budget = budget;
    app.appState.sort = "low";
    assert.deepEqual(Array.from(app.filterAndSort(items), p => p.price), expected);
  }
});

test("mode switch retains preview parameters in the storefront URL", () => {
  const { app, window } = setup(async () => ({ ok: true, json: async () => ({ products: [] }) }));
  window.SHOPIFY_CONTEXT.template = "index";
  window.location.href = "https://example.com/?preview_theme_id=123&token=abc#products";
  let url;
  window.history.replaceState = (state, title, nextUrl) => { url = nextUrl; };
  app.switchMode("techhub");
  assert.equal(url, "/?preview_theme_id=123&token=abc&view=techhub#products");
  window.location.href = "https://example.com" + url;
  app.switchMode("watches");
  assert.equal(url, "/?preview_theme_id=123&token=abc#products");
});

test("hero switches between uncropped banner assets without overlay copy", () => {
  const { app, nodes, window } = setup(() => {});
  window.GEARORBIT_ASSETS = {
    heroBanner1: "watch.jpg", techhubSlide1: "tech.jpg", imgHero: "portrait.jpg"
  };
  nodes["go-app-hero-img"] = {};
  nodes["go-app-hero-dots"] = { innerHTML: "", querySelectorAll: () => [] };
  app.renderHero();
  assert.equal(nodes["go-app-hero-img"].src, "watch.jpg");
  assert.equal((nodes["go-app-hero-dots"].innerHTML.match(/data-hero-dot=/g) || []).length, 3);
  app.appState.mode = "techhub";
  app.renderHero();
  assert.equal(nodes["go-app-hero-img"].src, "tech.jpg");
  assert.match(nodes["go-app-hero-img"].alt, /Tech Hub/);
});

test("trending shows at most eight qualifying watches and follows active mode and filters", async () => {
  const products = Array.from({ length: 10 }, (_, i) => product(i + 1, `Automatic Watch ${i}`, "Watches", String(1800 + i * 100)));
  products.push(product(20, "Automatic Watch Budget", "Watches", "1799"));
  const { app, nodes } = setup(async () => ({ ok: true, json: async () => ({ products }) }));
  const section = { hidden: true, classList: { toggle: (name, hidden) => { section.hidden = hidden; } } };
  nodes["go-app-trending"] = section;
  nodes["go-app-trending-list"] = { innerHTML: "", querySelectorAll: () => [] };
  await app.loadCatalog();
  assert.equal(section.hidden, false);
  assert.equal((nodes["go-app-trending-list"].innerHTML.match(/<article /g) || []).length, 8);
  assert.doesNotMatch(nodes["go-app-trending-list"].innerHTML, /Budget/);
  app.appState.activeWatchCol = "women";
  app.renderAppGrid();
  assert.equal(section.hidden, true);
  app.appState.activeWatchCol = "all";
  app.appState.search = "Watch 0";
  app.renderAppGrid();
  assert.equal((nodes["go-app-trending-list"].innerHTML.match(/<article /g) || []).length, 1);
  app.appState.mode = "techhub";
  app.renderAppGrid();
  assert.equal(section.hidden, true);
});

test("collection requests paginate and Tech Hub excludes watches", async () => {
  const urls = [];
  const firstPage = Array.from({ length: 250 }, (_, i) => product(i + 1, "Device " + i, "Gadgets"));
  const { app, nodes } = setup(async url => {
    urls.push(url);
    return { ok: true, json: async () => ({ products: url.includes("&page=2") ? [product(300, "A Watch"), product(301, "Last gadget", "Gadgets")] : firstPage }) };
  });
  app.appState.mode = "techhub";
  app.loadSelectedCollection();
  await settled();
  assert.deepEqual(urls, ["/collections/other-hub/products.json?limit=250", "/collections/other-hub/products.json?limit=250&page=2"]);
  assert.match(nodes["go-app-product-grid"].innerHTML, /Last gadget/);
  assert.doesNotMatch(nodes["go-app-product-grid"].innerHTML, /A Watch/);
});

test("homepage stacks configured collection carousels with five watches and working collection links", async () => {
  const requests = [];
  const products = [
    product(20, "Watch strap", "Accessories"),
    ...Array.from({ length: 7 }, (_, i) => product(i + 1, "Watch " + (i + 1), "Watches", String(900 + i * 100)))
  ];
  const { app, nodes, window } = setup(async url => {
    requests.push(url);
    return { ok: true, json: async () => ({ products }) };
  });
  window.SHOPIFY_ROUTES = { rootUrl: "/en-in" };
  nodes["go-app-watch-collection-config"] = {
    dataset: { configured: "true" },
    querySelectorAll: () => [
      { dataset: { handle: "custom-one", title: "First & Best", url: "/en-in/collections/custom-one" } },
      { dataset: { handle: "custom-two", title: "Second", url: "/en-in/collections/custom-two" } }
    ]
  };
  nodes["go-app-watch-collections"] = { innerHTML: "", querySelectorAll: () => [] };
  app.loadSelectedCollection();
  await settled();
  let html = nodes["go-app-watch-collections"].innerHTML;
  assert.deepEqual(requests, ["/en-in/collections/custom-one/products.json?limit=250", "/en-in/collections/custom-two/products.json?limit=250"]);
  assert.equal((html.match(/<section class="go-home-collection">/g) || []).length, 2);
  assert.equal((html.match(/<article /g) || []).length, 10);
  assert.equal((html.match(/data-collection-scroll=/g) || []).length, 2);
  assert.match(html, /First &amp; Best/);
  assert.match(html, /\/en-in\/collections\/custom-one\?view=watch-all/);
  assert.ok(html.indexOf("Watch 1") < html.indexOf("Watch 5"));
  assert.doesNotMatch(html, /Watch 6|Watch strap/);
  assert.equal(nodes["go-app-product-grid"].hidden, false);

  app.appState.activeWatchCol = "custom-two";
  app.appState.budget = "high";
  app.renderAppGrid();
  html = nodes["go-app-watch-collections"].innerHTML;
  assert.doesNotMatch(html, /First &amp; Best/);
  assert.match(html, /No matching watches/);
  app.appState.mode = "techhub";
  app.renderAppGrid();
  assert.equal(nodes["go-app-watch-collections"].hidden, true);
  assert.equal(nodes["go-app-product-grid"].hidden, false);
});

test("homepage reports collection load errors without hiding other collections", async () => {
  const { app, nodes } = setup(async url => ({
    ok: !url.includes("bad"),
    status: 500,
    json: async () => ({ products: [product(1, "Good Watch")] })
  }));
  nodes["go-app-watch-collection-config"] = {
    dataset: { configured: "true" },
    querySelectorAll: () => [
      { dataset: { handle: "bad", title: "Bad" } },
      { dataset: { handle: "good", title: "Good" } }
    ]
  };
  nodes["go-app-watch-collections"] = { innerHTML: "", querySelectorAll: () => [] };
  app.loadSelectedCollection();
  await settled();
  assert.match(nodes["go-app-watch-collections"].innerHTML, /Unable to load this collection/);
  assert.match(nodes["go-app-watch-collections"].innerHTML, /data-retry-home-collection="bad"/);
  assert.match(nodes["go-app-watch-collections"].innerHTML, /Good Watch/);
});

test("quick add uses Shopify locale-aware cart routes and updates the cart badge", async () => {
  const calls = [];
  const { app, nodes, window } = setup(async (url, options) => {
    calls.push({ url, options });
    return { ok: true, json: async () => ({ item_count: 3 }) };
  });
  nodes["cart-badge"] = { textContent: "" };
  window.SHOPIFY_ROUTES = { cartAddUrl: "/en-in/cart/add", cartUrl: "/en-in/cart" };
  const button = { textContent: "ADD TO CART", disabled: false, style: {} };
  await app.quickAddToCart("123", button);
  assert.equal(calls[0].url, "/en-in/cart/add.js");
  assert.equal(JSON.parse(calls[0].options.body).id, 123);
  assert.equal(calls[1].url, "/en-in/cart.js");
  assert.equal(nodes["cart-badge"].textContent, "3");
});
