(function () {
  "use strict";

  function productText(product) {
    return [product.title || product.name, product.product_type || product.type || product.category, product.handle]
      .filter(Boolean).join(" ").replace(/[-_]/g, " ");
  }

  function isExcluded(product) {
    if (product.gift_card || product.isGiftCard) return true;
    const text = productText(product).replace(/\bdress\s+watch(?:es)?\b/gi, "watch");
    return /\b(?:gift\s*cards?|e\s*gift|gift\s*vouchers?|rompers?|bodysuits?|body\s*suits?|onesies?|baby\s+shorts?|halloween\s+baby|shirts?|tshirts?|t\s+shirts?|dresses|dress|hoodies?|sweatshirts?|shoes?|sneakers?|apparel|clothing|pants|trousers|skirts?|leggings|pajamas?|pyjamas?)\b/i.test(text);
  }

  function isWatch(product) {
    const text = productText(product);
    if (/\b(?:smart|wrist)?watch(?:es)?\s+(?:chargers?|stands?|docks?|straps?|bands?|cases?)\b/i.test(text)) return false;
    return /\b(?:watch|watches|timepieces?|smartwatch|smartwatches|smart\s*watch|chronograph|wristwatch|fitness\s*band|smart\s*band)\b/i.test(text);
  }

  window.GEARORBIT_PRODUCT_FILTER = { isExcluded, isWatch };
})();
