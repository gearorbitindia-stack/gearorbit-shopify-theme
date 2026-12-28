const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");

const source = fs.readFileSync("assets/gearorbit-store-v58.js", "utf8");

function node() {
  const classes = new Set();
  return {
    innerHTML: "", textContent: "", options: [], value: "",
    style: { setProperty() {} },
    classList: {
      add: (...names) => names.forEach(name => classes.add(name)),
      remove: (...names) => names.forEach(name => classes.delete(name)),
      toggle: (name, value) => value ? classes.add(name) : classes.delete(name),
      contains: name => classes.has(name)
    },
    querySelectorAll: () => [],
    querySelector: () => null
  };
}

function setup() {
  const ids = ["product-main-img", "product-media-mode-bar", "product-main-price", "product-stock", "product-thumb-strip", "go-variant-pills"];
  const nodes = Object.fromEntries(ids.map(id => [id, node()]));
  const document = { getElementById: id => nodes[id] || null, addEventListener() {} };
  const window = { location: { search: "" }, SHOPIFY_CONTEXT: {}, GEARORBIT_ASSETS: {} };
  const context = vm.createContext({ window, document, URLSearchParams, console, setTimeout, clearTimeout });
  const exposed = source.replace(/\}\)\(\);\s*$/, "window.testProduct = { state, renderSingleProductGallery, buildRealAndMrpHtml }; })();");
  vm.runInContext(exposed, context);
  return { ...window.testProduct, nodes };
}

test("gallery keeps selected variant when variants share an image and updates price and stock", () => {
  const { state, nodes, renderSingleProductGallery } = setup();
  const image = "https://cdn.example.com/watch.jpg";
  const product = {
    price: 5599, imgKey: image, videos: [],
    variants: [
      { title: "Black / Small", imgKey: image, price: 5599, compareAtPrice: 6999, available: true },
      { title: "Black / Large", imgKey: image, price: 6000, compareAtPrice: null, available: false }
    ]
  };
  state.activeVariantIdx = 1;
  state.activeGalleryIdx = 0;
  renderSingleProductGallery(product);
  assert.equal(state.activeVariantIdx, 1);
  assert.match(nodes["product-main-price"].innerHTML, /₹6,000/);
  assert.match(nodes["product-main-price"].innerHTML, /₹7,500/);
  assert.match(nodes["product-main-price"].innerHTML, /20% OFF/);
  assert.equal(nodes["product-stock"].textContent, "Out of stock");
  assert.equal(nodes["product-stock"].classList.contains("is-unavailable"), true);
  assert.match(nodes["go-variant-pills"].innerHTML, /Black \/ Large/);
});

test("gallery shows one video control and calculates real compare-at discount", () => {
  const { state, nodes, renderSingleProductGallery } = setup();
  const image = "https://cdn.example.com/watch.jpg";
  state.activeMediaMode = "photo";
  renderSingleProductGallery({
    price: 5599, imgKey: image,
    videos: [{ type: "mp4", url: "one.mp4" }, { type: "mp4", url: "two.mp4" }],
    variants: [{ title: "Black", imgKey: image, price: 5599, compareAtPrice: 6999, available: true }]
  });
  assert.equal((nodes["product-thumb-strip"].innerHTML.match(/data-play-video-idx=/g) || []).length, 1);
  assert.match(nodes["product-main-price"].innerHTML, /₹6,999/);
  assert.match(nodes["product-main-price"].innerHTML, /20% OFF/);
  assert.equal(nodes["product-stock"].textContent, "In stock");
  assert.equal(nodes["product-media-mode-bar"].classList.contains("hidden"), false);
});
