// GearOrbit Production Live Storefront Script (Shopify OS 2.0)
(function() {
  const ASSET_URLS = window.GEARORBIT_ASSETS || {};
  const CTX = window.SHOPIFY_CONTEXT || {};
  const ROUTES = window.SHOPIFY_ROUTES || {};
  const ROOT_URL = (ROUTES.rootUrl || "/").replace(/\/+$/, "") || "/";
  const CART_URL = ROUTES.cartUrl || "/cart";
  const CART_JS_URL = CART_URL.replace(/\/+$/, "") + ".js";
  const CART_ADD_URL = (ROUTES.cartAddUrl || "/cart/add").replace(/\/+$/, "") + ".js";
  const CART_CHANGE_URL = (ROUTES.cartChangeUrl || "/cart/change").replace(/\/+$/, "") + ".js";

  // Normalize Shopify money values accurately:
  // - Integer/Number values from Liquid `| json` or `/cart.js` are in paise (cents) -> divide by 100
  // - String values from `/products.json` are already in rupees -> parseFloat directly
  function normalizeShopifyMoney(raw) {
    if (raw === null || raw === undefined || raw === "") return null;
    if (typeof raw === "number") {
      if (!isFinite(raw) || raw <= 0) return null;
      return raw / 100.0;
    }
    const str = String(raw).replace(/,/g, "").trim();
    if (!str) return null;
    const parsed = parseFloat(str);
    if (!isFinite(parsed) || parsed <= 0) return null;
    return parsed;
  }

  function toHDShopifyUrl(url) {
    if (!url) return "";
    let u = String(url).trim();
    if (u.startsWith("//")) u = "https:" + u;
    // Strip AliExpress / DSers CDN thumbnail suffixes (e.g. _50x50.jpg_.webp, _220x220q90.jpg)
    u = u.replace(/(_\d+x\d+(?:q\d+)?\.(?:jpg|jpeg|png|webp))(?:_\.webp)?$/i, "");
    u = u.replace(/_Q\d+\.(jpg|jpeg|png|webp)(?:_\.webp)?$/i, ".$1");
    // Strip Shopify CDN thumbnail suffixes & width query params for full HD original
    u = u.replace(/_(pico|icon|thumb|small|compact|medium|large|grande|original|\d+x\d*|\d*x\d+)(\.(jpg|jpeg|png|webp|gif))/i, "$2");
    u = u.replace(/([?&])width=\d+&?/i, "$1").replace(/[?&]$/, "");
    return u;
  }

  function formatInrPrice(val) {
    const n = Number(val) || 0;
    const isWhole = Math.abs(n - Math.round(n)) < 0.005;
    return isWhole
      ? Math.round(n).toLocaleString("en-IN")
      : n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  function buildRealAndMrpHtml(priceVal, isLarge, compareAtVal) {
    const real = Number(priceVal) || 0;
    const compareAt = (compareAtVal !== null && compareAtVal !== undefined) ? Number(compareAtVal) : 0;
    const displayCompare = (isFinite(compareAt) && compareAt > real + 0.005) ? compareAt : (real + 1500);
    if (isLarge) {
      return `<span class="text-xl sm:text-2xl font-extrabold">₹${formatInrPrice(real)}</span><span class="text-sm sm:text-base font-medium text-zinc-500 line-through ml-2">₹${formatInrPrice(displayCompare)}</span>`;
    }
    return `<span class="inline-flex items-baseline gap-1.5 flex-wrap"><span class="text-xs sm:text-sm font-bold">₹${formatInrPrice(real)}</span><span class="text-[10px] sm:text-[11px] font-medium text-zinc-400 line-through">₹${formatInrPrice(displayCompare)}</span></span>`;
  }

  function getImg(key) {
    if (!key) return "";
    if (key.startsWith("http") || key.startsWith("data:") || key.startsWith("//")) {
      return key.startsWith("data:") ? key : toHDShopifyUrl(key);
    }
    return ASSET_URLS[key] || "";
  }

  function getVariantFilter(variantName, idx) {
    const v = (variantName || "").toLowerCase();
    if (idx === 0) return "none";
    if (v.includes("silver") && !v.includes("gold")) return "saturate(0.18) brightness(1.08) contrast(1.05)";
    if (v.includes("gold") || v.includes("bronze")) return "sepia(0.38) saturate(1.45) brightness(1.03)";
    if (v.includes("green") || v.includes("emerald")) return "hue-rotate(85deg) saturate(1.15)";
    if (v.includes("blue") || v.includes("navy") || v.includes("sky")) return "hue-rotate(185deg) saturate(1.2)";
    if (v.includes("orange") || v.includes("red") || v.includes("crimson") || v.includes("wine")) return "hue-rotate(-35deg) saturate(1.3)";
    if (v.includes("pink") || v.includes("rose")) return "hue-rotate(310deg) saturate(1.15) brightness(1.04)";
    if (v.includes("black") || v.includes("gunmetal")) return "saturate(0.4) contrast(1.12) brightness(0.95)";
    return idx % 2 === 1 ? "saturate(0.25) contrast(1.08) brightness(1.05)" : "sepia(0.28) saturate(1.3)";
  }

  const POLICY_PAGES = {
    terms: {
      title: "Terms & Conditions",
      handles: ["terms-and-conditions", "terms-conditions", "terms-of-service", "terms"],
      html: `
        <p><strong>Welcome to GearOrbit (A Nextro Enterprise).</strong> These Terms &amp; Conditions apply to your access to and use of the GearOrbit online store (<strong>gearorbitindia.myshopify.com</strong>) and all products purchased from GearOrbit.</p>
        <h3 class="font-bold text-sm mt-4 mb-1">1. General Conditions &amp; Eligibility</h3>
        <p>By visiting our site and/or purchasing something from us, you engage in our Service and agree to be bound by these Terms &amp; Conditions. We reserve the right to update or replace any part of these terms by posting updates to our website.</p>
        <h3 class="font-bold text-sm mt-4 mb-1">2. Products, Pricing &amp; Accuracy</h3>
        <p>All timepieces and accessories listed on GearOrbit are subject to availability. Prices for our products are listed in Indian Rupees (INR / ₹) and are inclusive of applicable taxes unless stated otherwise.</p>
        <h3 class="font-bold text-sm mt-4 mb-1">3. Orders, Billing &amp; Secure Payments</h3>
        <p>We reserve the right to refuse or cancel any order placed with us in case of suspected fraud or stock unavailability. All online payments (UPI, Cards, NetBanking, EMI, and Wallets) are processed through RBI-compliant, PCI-DSS certified payment gateways.</p>
        <h3 class="font-bold text-sm mt-4 mb-1">4. Governing Law &amp; Support</h3>
        <p>Questions about the Terms &amp; Conditions should be sent to us at <strong>support@gearorbitindia.com</strong> or <a href="/pages/submit-a-ticket" data-open-ticket="true" class="font-bold text-[#173753] underline decoration-[#C5A059] decoration-2">Submit A Ticket</a>.</p>
      `
    },
    privacy: {
      title: "Privacy Policy",
      handles: ["privacy-policy", "privacy"],
      html: `
        <p><strong>Privacy Policy:</strong> GearOrbit (A Nextro Enterprise) respects your privacy. This policy explains how information may be collected, used, and shared when you visit or make a purchase from <strong>gearorbitindia.myshopify.com</strong>.</p>
        <h3 class="font-bold text-sm mt-4 mb-1">1. Personal Information We Collect</h3>
        <p>When you make a purchase or attempt to make a purchase through the Store, we collect your name, billing address, shipping address, payment confirmation details, email address, and phone number to fulfill your order.</p>
        <h3 class="font-bold text-sm mt-4 mb-1">2. How We Use Your Personal Information</h3>
        <p>We use the Order Information that we collect generally to fulfill any orders placed through the Site (including processing your payment information, arranging for insured pan-India shipping, and providing you with invoices and/or order confirmations via SMS and email).</p>
        <h3 class="font-bold text-sm mt-4 mb-1">3. Data Security &amp; Third-Party Sharing</h3>
        <p>We share necessary delivery details only with trusted logistics and payment gateway partners strictly to process and deliver your order. Your personal data is protected using industry-standard SSL encryption.</p>
        <h3 class="font-bold text-sm mt-4 mb-1">4. Contact Us About Privacy</h3>
        <p>For more information about our privacy practices, please contact us at <strong>support@gearorbitindia.com</strong> or <a href="/pages/submit-a-ticket" data-open-ticket="true" class="font-bold text-[#173753] underline decoration-[#C5A059] decoration-2">Submit A Ticket</a>.</p>
      `
    },
    cancellation: {
      title: "Cancellation & Refund Policy",
      handles: ["cancellation-refund-policy", "cancellation-and-refund-policy", "cancellation-and-refund", "cancellation-policy"],
      html: `
        <p><strong>Cancellation &amp; Refund Policy:</strong> This policy explains how to request an order cancellation, return, or refund from GearOrbit (A Nextro Enterprise).</p>
        <h3 class="font-bold text-sm mt-4 mb-1">1. Order Cancellation Policy</h3>
        <p>Orders can be cancelled free of charge within <strong>12 hours</strong> of placing the order or before the order is dispatched from our warehouse, whichever is earlier. To cancel an order, please email us at <strong>support@gearorbitindia.com</strong> or <a href="/pages/submit-a-ticket" data-open-ticket="true" class="font-bold text-[#173753] underline decoration-[#C5A059] decoration-2">Submit A Ticket</a> with your Order ID.</p>
        <h3 class="font-bold text-sm mt-4 mb-1">2. Return &amp; Replacement Eligibility</h3>
        <p>We offer a hassle-free <strong>7-day easy replacement and return policy</strong> from the date of delivery for any manufacturing defect, transit damage, or wrong item received. The timepiece must be unused, in its original condition, and in the original GearOrbit packaging with all tags attached.</p>
        <h3 class="font-bold text-sm mt-4 mb-1">3. Refund Processing Timeline</h3>
        <p>Once your returned item is received and inspected, we will notify you of the approval of your refund. Approved refunds are processed within <strong>5–7 business days</strong> and credited automatically to your original method of payment.</p>
      `
    },
    shipping: {
      title: "Shipping Policy",
      handles: ["shipping-policy", "shipping-and-exchange", "shipping-exchange-policy", "shipping"],
      html: `
        <p><strong>Shipping Policy:</strong> GearOrbit (A Nextro Enterprise) offers free delivery across India on all orders.</p>
        <h3 class="font-bold text-sm mt-4 mb-1">1. Processing &amp; Dispatch Time</h3>
        <p>All orders are quality-inspected, securely packed, and dispatched promptly after order confirmation.</p>
        <h3 class="font-bold text-sm mt-4 mb-1">2. Delivery Timeline &amp; Shipping Charges</h3>
        <p>We offer <strong>Free Insured Pan-India Delivery</strong> on all orders. Live SMS and email tracking links are shared as soon as your watch is shipped.</p>
        <h3 class="font-bold text-sm mt-4 mb-1">3. Exchange &amp; Delivery Assistance</h3>
        <p>If you receive a defective, damaged, or incorrect variant, or need shipping support, please contact us within <strong>7 days of delivery</strong> at <strong>support@gearorbitindia.com</strong> or <a href="/pages/submit-a-ticket" data-open-ticket="true" class="font-bold text-[#173753] underline decoration-[#C5A059] decoration-2">Submit A Ticket</a>.</p>
      `
    },
    return: {
      title: "Return & Refund Policy",
      handles: ["return-refund-policy", "return-and-refund-policy", "return-policy", "refund-policy"],
      html: `
        <p><strong>Return &amp; Refund Policy:</strong> GearOrbit (A Nextro Enterprise) provides a <strong>7-day easy replacement &amp; return policy</strong> for all orders. If you are not satisfied with your purchase, contact us for fast resolution.</p>
        <h3 class="font-bold text-sm mt-4 mb-1">1. Conditions for Return</h3>
        <p>Items must be unused, unworn, and in the same condition that you received them, inside the original presentation box with tags and protective films intact.</p>
        <h3 class="font-bold text-sm mt-4 mb-1">2. How to Initiate a Return</h3>
        <p>You can directly <a href="/pages/submit-a-ticket" data-open-ticket="true" class="font-bold text-[#173753] underline decoration-[#C5A059] decoration-2">Submit A Ticket</a> on our store or send an email to <strong>support@gearorbitindia.com</strong> with your Order Number and a photo/video of the timepiece. Our support team will schedule a doorstep reverse pickup within 24–48 hours.</p>
        <h3 class="font-bold text-sm mt-4 mb-1">3. Refunds</h3>
        <p>After quality verification of the returned watch, your full refund will be initiated within <strong>48 hours</strong> and will reflect in your original payment source within <strong>5–7 working days</strong>.</p>
      `
    },
    contact: {
      title: "Contact Us",
      handles: ["contact-us", "contact"],
      html: `
        <p>We are here to help you with product inquiries, order tracking, exchanges, cancellations, and warranty support.</p>
        <div class="p-4 rounded-xl border border-amber-500/30 bg-white/80 space-y-2.5 mt-3">
          <p><strong>Brand Name:</strong> GearOrbit (A Nextro Enterprise)</p>
          <p><strong>Official Support:</strong> <a href="mailto:support@gearorbitindia.com" class="underline font-semibold">support@gearorbitindia.com</a> or <a href="/pages/submit-a-ticket" data-open-ticket="true" class="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#173753] text-white font-bold text-xs hover:opacity-90 transition">Submit A Ticket</a></p>
          <p><strong>Store / Registered Address:</strong> B-6/231, Kalyani, Nadia, West Bengal, India</p>
          <p><strong>Customer Support Hours:</strong> Monday to Saturday, 10:00 AM – 7:00 PM IST</p>
        </div>
        <p class="mt-3">For fastest resolution, please click <a href="/pages/submit-a-ticket" data-open-ticket="true" class="font-bold text-[#173753] underline decoration-[#C5A059] decoration-2">Submit A Ticket</a> to fill out our resolution form with your Order ID and details.</p>
      `
    },
    about: {
      title: "About Us",
      handles: ["about-us", "about"],
      html: `
        <p><strong>At GearOrbit (A Nextro Enterprise), we are India's premier destination for stylish wrist watches and advanced smart watches.</strong> We bring you premium sculpted timepieces, luxury mechanical watches, and modern smartwear crafted for everyday distinction.</p>
        <h3 class="font-bold text-sm mt-4 mb-1">Our Craft &amp; Vision</h3>
        <p>GearOrbit was founded with a simple mission: to make luxury horology, open-heart mechanical craftsmanship, and rugged AMOLED smartwatches accessible across India without compromising on build quality or customer trust.</p>
        <h3 class="font-bold text-sm mt-4 mb-1">Why Choose GearOrbit?</h3>
        <ul class="list-disc pl-5 space-y-1">
          <li><strong>7 Curated Collections:</strong> SmartTech, Luxe, Sport &amp; Active, Couple &amp; Gift Sets, Women's Watches, Men's Watches, and Classic Heritage Timepieces.</li>
          <li><strong>100% Quality Inspected:</strong> Every watch undergoes multi-point dial, strap, and movement inspection prior to dispatch.</li>
          <li><strong>Dedicated Support Desk:</strong> Reach us anytime at <strong>support@gearorbitindia.com</strong> or <a href="/pages/submit-a-ticket" data-open-ticket="true" class="font-bold text-[#173753] underline decoration-[#C5A059] decoration-2">Submit A Ticket</a>.</li>
        </ul>
      `
    },
    ticket: {
      title: "Submit a ticket",
      handles: ["submit-a-ticket", "submit-ticket", "support-ticket", "ticket"],
      html: `
        <!-- Dark Subheader Banner matching Screenshot -->
        <div class="-mx-5 sm:-mx-8 -mt-5 sm:-mt-8 mb-6 bg-[#070B12] text-white px-5 sm:px-8 py-5 rounded-t-2xl border-b border-white/10">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div class="text-[11px] text-zinc-300 flex items-center gap-1.5 mb-1.5">
                <button type="button" id="tkt-breadcrumb-home" class="underline hover:text-[#D4AF37]">Home</button>
                <span class="text-[9px]">▸</span>
                <span class="text-zinc-200">Submit a ticket</span>
              </div>
              <h2 class="text-xl sm:text-2xl font-bold tracking-tight text-white">Submit a ticket</h2>
            </div>
            <div class="text-[11px] text-amber-300/90 bg-white/5 border border-amber-500/30 px-3 py-1.5 rounded-lg">
              Resolution Desk: <strong>support@gearorbitindia.com</strong>
            </div>
          </div>
        </div>

        <!-- White Ticket Form Container matching 1000535227.png -->
        <form id="gearorbit-ticket-form" class="bg-white text-zinc-800 rounded-xl border border-zinc-200/90 p-4 sm:p-7 shadow-sm space-y-4">
          <p class="text-xs font-semibold text-slate-600 mb-2">
            Fields marked <span class="text-red-600 font-bold">*</span> are mandatory
          </p>

          <!-- 1. Subject -->
          <div>
            <label for="tkt-subject" class="block text-xs font-semibold text-zinc-800 mb-1.5">Subject</label>
            <input id="tkt-subject" name="Subject" type="text" class="w-full px-3 py-2 rounded border border-zinc-300 bg-white text-xs sm:text-sm text-zinc-900 focus:border-[#173753] focus:outline-none" />
          </div>

          <!-- 2. Concern Related * -->
          <div>
            <label for="tkt-concern" class="block text-xs font-semibold text-zinc-800 mb-1.5">Concern Related <span class="text-red-600 font-bold">*</span></label>
            <select id="tkt-concern" name="Concern_Related" required class="w-full px-3 py-2 rounded border border-zinc-300 bg-white text-xs sm:text-sm text-zinc-800 focus:border-[#173753] focus:outline-none">
              <option value="">Choose...</option>
              <option value="7-Day Return / Replacement Request">7-Day Return / Replacement Request</option>
              <option value="Warranty / Repair Claim">Warranty / Repair Claim</option>
              <option value="Damaged / Defective Watch Received">Damaged / Defective Watch Received</option>
              <option value="Wrong / Missing Item in Package">Wrong / Missing Item in Package</option>
              <option value="Smartwatch Pairing / Technical Issue">Smartwatch Pairing / Technical Issue</option>
              <option value="Order Tracking / Delivery Status">Order Tracking / Delivery Status</option>
              <option value="Cancellation / Refund Inquiry">Cancellation / Refund Inquiry</option>
              <option value="Other Support Concern">Other Support Concern</option>
            </select>
          </div>

          <!-- 3. Purchased from * -->
          <div>
            <label for="tkt-purchased-from" class="block text-xs font-semibold text-zinc-800 mb-1.5">Purchased from <span class="text-red-600 font-bold">*</span></label>
            <select id="tkt-purchased-from" name="Purchased_From" required class="w-full px-3 py-2 rounded border border-zinc-300 bg-white text-xs sm:text-sm text-zinc-800 focus:border-[#173753] focus:outline-none">
              <option value="">Choose...</option>
              <option value="GearOrbit Official Website (gearorbitindia.myshopify.com)">GearOrbit Official Website (gearorbitindia.myshopify.com)</option>
              <option value="Amazon">Amazon</option>
              <option value="Flipkart">Flipkart</option>
              <option value="Myntra">Myntra</option>
              <option value="Other Online / Offline Store">Other Online / Offline Store</option>
            </select>
          </div>

          <!-- 4. Order Date -->
          <div>
            <label for="tkt-order-date" class="block text-xs font-semibold text-zinc-800 mb-1.5">Order Date</label>
            <input id="tkt-order-date" name="Order_Date" type="date" class="w-full px-3 py-2 rounded border border-zinc-300 bg-white text-xs sm:text-sm text-zinc-900 focus:border-[#173753] focus:outline-none" />
          </div>

          <!-- 5. Order No. -->
          <div>
            <label for="tkt-order-no" class="block text-xs font-semibold text-zinc-800 mb-1.5">Order No.</label>
            <input id="tkt-order-no" name="Order_No" type="text" class="w-full px-3 py-2 rounded border border-zinc-300 bg-white text-xs sm:text-sm text-zinc-900 focus:border-[#173753] focus:outline-none" />
          </div>

          <!-- 6. Product Category * -->
          <div>
            <label for="tkt-category" class="block text-xs font-semibold text-zinc-800 mb-1.5">Product Category <span class="text-red-600 font-bold">*</span></label>
            <select id="tkt-category" name="Product_Category" required class="w-full px-3 py-2 rounded border border-zinc-300 bg-white text-xs sm:text-sm text-zinc-800 focus:border-[#173753] focus:outline-none">
              <option value="">Choose...</option>
              <option value="SmartTech Collection">SmartTech Collection</option>
              <option value="Luxe Collection">Luxe Collection</option>
              <option value="Sport & Active">Sport &amp; Active</option>
              <option value="Couple & Gift Sets">Couple &amp; Gift Sets</option>
              <option value="Women's Watches">Women's Watches</option>
              <option value="Men's Watches">Men's Watches</option>
              <option value="Classic Timepieces">Classic Timepieces</option>
            </select>
          </div>

          <!-- 7. Customer Name * -->
          <div>
            <label for="tkt-name" class="block text-xs font-semibold text-zinc-800 mb-1.5">Customer Name <span class="text-red-600 font-bold">*</span></label>
            <input id="tkt-name" name="Customer_Name" type="text" required class="w-full px-3 py-2 rounded border border-zinc-300 bg-white text-xs sm:text-sm text-zinc-900 focus:border-[#173753] focus:outline-none" />
          </div>

          <!-- 8. Your Address (Used for Pickup & Shipping Replacement) * -->
          <div>
            <label for="tkt-address" class="block text-xs font-semibold text-zinc-800 mb-1.5">Your Address (Used for Pickup &amp; Shipping Replacement) <span class="text-red-600 font-bold">*</span></label>
            <input id="tkt-address" name="Pickup_Shipping_Address" type="text" required class="w-full px-3 py-2 rounded border border-zinc-300 bg-white text-xs sm:text-sm text-zinc-900 focus:border-[#173753] focus:outline-none" />
          </div>

          <!-- 9. Area/Locality * -->
          <div>
            <label for="tkt-area" class="block text-xs font-semibold text-zinc-800 mb-1.5">Area/Locality <span class="text-red-600 font-bold">*</span></label>
            <input id="tkt-area" name="Area_Locality" type="text" required class="w-full px-3 py-2 rounded border border-zinc-300 bg-white text-xs sm:text-sm text-zinc-900 focus:border-[#173753] focus:outline-none" />
          </div>

          <!-- 10. Landmark * -->
          <div>
            <label for="tkt-landmark" class="block text-xs font-semibold text-zinc-800 mb-1.5">Landmark <span class="text-red-600 font-bold">*</span></label>
            <input id="tkt-landmark" name="Landmark" type="text" required class="w-full px-3 py-2 rounded border border-zinc-300 bg-white text-xs sm:text-sm text-zinc-900 focus:border-[#173753] focus:outline-none" />
          </div>

          <!-- 11. Select State & City * -->
          <div>
            <label for="tkt-state-city" class="block text-xs font-semibold text-zinc-800 mb-1.5">Select State &amp; City <span class="text-red-600 font-bold">*</span></label>
            <select id="tkt-state-city" name="State_And_City" required class="w-full px-3 py-2 rounded border border-zinc-300 bg-white text-xs sm:text-sm text-zinc-800 focus:border-[#173753] focus:outline-none">
              <option value="">Choose...</option>
              <option value="West Bengal - Kolkata / Kalyani / Howrah / Siliguri">West Bengal - Kolkata / Kalyani / Howrah / Siliguri</option>
              <option value="Maharashtra - Mumbai / Pune / Nagpur / Thane">Maharashtra - Mumbai / Pune / Nagpur / Thane</option>
              <option value="Delhi NCR - New Delhi / Noida / Gurugram / Ghaziabad">Delhi NCR - New Delhi / Noida / Gurugram / Ghaziabad</option>
              <option value="Karnataka - Bengaluru / Mysuru / Hubballi">Karnataka - Bengaluru / Mysuru / Hubballi</option>
              <option value="Tamil Nadu - Chennai / Coimbatore / Madurai">Tamil Nadu - Chennai / Coimbatore / Madurai</option>
              <option value="Telangana - Hyderabad / Warangal">Telangana - Hyderabad / Warangal</option>
              <option value="Gujarat - Ahmedabad / Surat / Vadodara / Rajkot">Gujarat - Ahmedabad / Surat / Vadodara / Rajkot</option>
              <option value="Uttar Pradesh - Lucknow / Kanpur / Varanasi / Agra">Uttar Pradesh - Lucknow / Kanpur / Varanasi / Agra</option>
              <option value="Rajasthan - Jaipur / Udaipur / Jodhpur / Kota">Rajasthan - Jaipur / Udaipur / Jodhpur / Kota</option>
              <option value="Kerala - Kochi / Thiruvananthapuram / Kozhikode">Kerala - Kochi / Thiruvananthapuram / Kozhikode</option>
              <option value="Punjab & Chandigarh - Chandigarh / Ludhiana / Amritsar">Punjab &amp; Chandigarh - Chandigarh / Ludhiana / Amritsar</option>
              <option value="Bihar & Jharkhand - Patna / Ranchi / Jamshedpur">Bihar &amp; Jharkhand - Patna / Ranchi / Jamshedpur</option>
              <option value="Odisha - Bhubaneswar / Cuttack / Rourkela">Odisha - Bhubaneswar / Cuttack / Rourkela</option>
              <option value="Assam & North East - Guwahati / Shillong / Agartala">Assam &amp; North East - Guwahati / Shillong / Agartala</option>
              <option value="Madhya Pradesh & Chhattisgarh - Bhopal / Indore / Raipur">Madhya Pradesh &amp; Chhattisgarh - Bhopal / Indore / Raipur</option>
              <option value="Andhra Pradesh - Visakhapatnam / Vijayawada">Andhra Pradesh - Visakhapatnam / Vijayawada</option>
              <option value="Other State / City (Enter below)">Other State / City (Enter below)</option>
            </select>
          </div>

          <!-- 12. City (If OTHER) -->
          <div>
            <label for="tkt-city-other" class="block text-xs font-semibold text-zinc-800 mb-1.5">City (If OTHER)</label>
            <input id="tkt-city-other" name="City_Other" type="text" class="w-full px-3 py-2 rounded border border-zinc-300 bg-white text-xs sm:text-sm text-zinc-900 focus:border-[#173753] focus:outline-none" />
          </div>

          <!-- 13. Zip Code (Pin Code) * -->
          <div>
            <label for="tkt-pincode" class="block text-xs font-semibold text-zinc-800 mb-1.5">Zip Code (Pin Code) <span class="text-red-600 font-bold">*</span></label>
            <input id="tkt-pincode" name="Pin_Code" type="text" required maxlength="6" pattern="[0-9]{6}" title="Please enter a 6-digit Pin Code" class="w-full px-3 py-2 rounded border border-zinc-300 bg-white text-xs sm:text-sm text-zinc-900 focus:border-[#173753] focus:outline-none" />
          </div>

          <!-- 14. Contact Number * -->
          <div>
            <label for="tkt-phone" class="block text-xs font-semibold text-zinc-800 mb-1.5">Contact Number <span class="text-red-600 font-bold">*</span></label>
            <input id="tkt-phone" name="Contact_Number" type="tel" required class="w-full px-3 py-2 rounded border border-zinc-300 bg-white text-xs sm:text-sm text-zinc-900 focus:border-[#173753] focus:outline-none" />
          </div>

          <!-- 15. Customer email ID * -->
          <div>
            <label for="tkt-email" class="block text-xs font-semibold text-zinc-800 mb-1.5">Customer email ID <span class="text-red-600 font-bold">*</span></label>
            <input id="tkt-email" name="Customer_Email" type="email" required placeholder="Enter a valid email address" class="w-full px-3 py-2 rounded border border-zinc-300 bg-white text-xs sm:text-sm text-zinc-900 placeholder-zinc-400 focus:border-[#173753] focus:outline-none" />
          </div>

          <!-- 16. Describe Issue and attach Original Invoice + Product Images (If required) * -->
          <div>
            <label for="tkt-description" class="block text-xs font-semibold text-zinc-800 mb-1.5">Describe Issue and attach Original Invoice + Product Images (If required) <span class="text-red-600 font-bold">*</span></label>
            <div class="rounded border border-zinc-300 overflow-hidden bg-white">
              <!-- Formatting Toolbar matching Screenshot -->
              <div class="flex flex-wrap items-center gap-1 sm:gap-2 px-2.5 py-2 border-b border-zinc-200 bg-zinc-50 text-zinc-700 text-xs select-none">
                <button type="button" data-tkt-fmt="bold" class="px-2 py-1 rounded hover:bg-zinc-200 font-bold" title="Bold">B</button>
                <button type="button" data-tkt-fmt="italic" class="px-2 py-1 rounded hover:bg-zinc-200 italic font-serif" title="Italic">I</button>
                <button type="button" data-tkt-fmt="underline" class="px-2 py-1 rounded hover:bg-zinc-200 underline" title="Underline">U</button>
                <button type="button" data-tkt-fmt="strike" class="px-2 py-1 rounded hover:bg-zinc-200 line-through" title="Strikethrough">S</button>
                <span class="text-zinc-300">|</span>
                <button type="button" data-tkt-fmt="bullet" class="px-2 py-1 rounded hover:bg-zinc-200" title="Bullet List">• ≡</button>
                <button type="button" data-tkt-fmt="number" class="px-2 py-1 rounded hover:bg-zinc-200" title="Numbered List">1. ≡</button>
                <span class="text-zinc-300">|</span>
                <button type="button" data-tkt-fmt="link" class="px-2 py-1 rounded hover:bg-zinc-200" title="Insert Link">🔗</button>
                <button type="button" data-tkt-fmt="image" class="px-2 py-1 rounded hover:bg-zinc-200" title="Attach Image">🖼️</button>
                <button type="button" data-tkt-fmt="clear" class="px-2 py-1 rounded hover:bg-zinc-200" title="Clear Formatting">Tx</button>
              </div>
              <textarea id="tkt-description" name="Issue_Description" rows="5" required placeholder="Type something" class="w-full p-3 text-xs sm:text-sm text-zinc-900 placeholder-zinc-400 bg-white focus:outline-none resize-y"></textarea>
            </div>
            <div class="text-right text-[10px] text-zinc-400 mt-1">Use Alt + F10 to access formatting toolbar</div>
          </div>

          <!-- 17. Authorization Checkbox -->
          <div class="pt-1">
            <label class="flex items-start gap-2.5 text-xs text-zinc-700 cursor-pointer">
              <input id="tkt-auth-check" name="Authorize_Notifications" type="checkbox" checked class="mt-0.5 w-4 h-4 rounded border-zinc-300 text-[#173753]" />
              <span>I hereby authorize to receive notifications via SMS/RCS, promotional messages, emails and informational messages</span>
            </label>
          </div>

          <!-- 18. Attach files -->
          <div class="pt-1">
            <input id="tkt-file-input" name="Attachments" type="file" multiple accept="image/*,.pdf,.doc,.docx" class="hidden" />
            <button type="button" id="btn-tkt-attach" class="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline">
              <span>📎</span><span>Attach files</span>
            </button>
            <div id="tkt-attached-files-list" class="text-[11px] text-zinc-600 mt-1.5 space-y-1"></div>
          </div>

          <!-- 19. I'm not a robot verification box matching screenshot -->
          <div class="pt-1">
            <div class="inline-flex items-center justify-between gap-8 px-3.5 py-2.5 rounded border border-zinc-300 bg-[#F9F9F9] shadow-inner min-w-[250px]">
              <label class="flex items-center gap-3 text-xs font-medium text-zinc-800 cursor-pointer select-none">
                <input id="tkt-robot-check" type="checkbox" required class="w-5 h-5 rounded border-zinc-400 text-blue-600 cursor-pointer" />
                <span>I'm not a robot</span>
              </label>
              <div class="flex flex-col items-center text-[8px] text-zinc-500 leading-tight select-none">
                <svg class="w-6 h-6 text-blue-600 mb-0.5" viewBox="0 0 24 24" fill="currentColor"><path d="M12 4V1L8 5l4 4V6c3.31 0 6 2.69 6 6 0 1.01-.25 1.97-.7 2.8l1.46 1.46C19.54 15.03 20 13.57 20 12c0-4.42-3.58-8-8-8zm0 14c-3.31 0-6-2.69-6-6 0-1.01.25-1.97.7-2.8L5.24 7.74C4.46 8.97 4 10.43 4 12c0 4.42 3.58 8 8 8v3l4-4-4-4v3z"/></svg>
                <span class="font-semibold">reCAPTCHA</span>
                <span class="text-[7px] opacity-75">Privacy - Terms</span>
              </div>
            </div>
          </div>

          <!-- Status / Confirmation Alert -->
          <div id="tkt-status-box" class="hidden p-4 rounded-xl border text-xs leading-relaxed"></div>

          <!-- 20. Cancel & Submit Buttons matching screenshot -->
          <div class="pt-3 flex items-center gap-2.5">
            <button type="button" id="btn-tkt-cancel" class="px-5 py-2 rounded border border-zinc-300 bg-white hover:bg-zinc-100 text-xs font-semibold text-zinc-700 transition">
              Cancel
            </button>
            <button type="submit" id="btn-tkt-submit" class="px-6 py-2 rounded bg-[#173753] hover:bg-[#10273b] text-white text-xs font-semibold shadow transition">
              Submit
            </button>
          </div>
        </form>
`
    }
  };

  function resolvePolicyKey(keyOrHandle) {
    const s = String(keyOrHandle || "").toLowerCase().trim();
    if (POLICY_PAGES[s]) return s;
    for (const [k, meta] of Object.entries(POLICY_PAGES)) {
      if (meta.handles.includes(s)) return k;
    }
    if (s.includes("term")) return "terms";
    if (s.includes("privac")) return "privacy";
    if (s.includes("cancel")) return "cancellation";
    if (s.includes("ship") || s.includes("exchang")) return "shipping";
    if (s.includes("return") || s.includes("refund")) return "return";
    if (s.includes("contact")) return "contact";
    if (s.includes("ticket") || s.includes("support")) return "ticket";
    if (s.includes("about")) return "about";
    return "terms";
  }

  const TECHHUB_POLICY_PAGES = {
    privacy: {
      title: "Privacy Policy — GearOrbit Electronics & Gadgets",
      html: `
        <p class="font-semibold text-zinc-900">Effective Date: 2026 • GearOrbit Tech Hub (Electronics &amp; Gadgets)</p>
        <p>At <strong>GearOrbit Tech Hub</strong> (www.gearorbitindia.com), we respect your privacy and safeguard your personal information whenever you browse or purchase mobile accessories, GPS trackers, smart projectors, audio gear, or smart gadgets.</p>
        <h3 class="font-bold text-sm mt-3 text-zinc-900">1. Information We Collect</h3>
        <p>We collect only the details required to fulfill your electronics order and provide warranty/customer support: your name, shipping address, phone number, email address, and order history. Payment credentials (UPI, cards, net banking) are processed securely via RBI &amp; PCI-DSS compliant payment gateways and are never stored on our servers.</p>
        <h3 class="font-bold text-sm mt-3 text-zinc-900">2. How We Use Your Data</h3>
        <p>Your information is used strictly for order processing, insured pan-India shipping updates (15 to 20 days delivery tracking), quality support, and optional newsletter releases if you opt in. We never sell or rent customer data to third parties.</p>
        <h3 class="font-bold text-sm mt-3 text-zinc-900">3. Data Security &amp; Contact</h3>
        <p>Our store runs on encrypted Shopify HTTPS infrastructure. For privacy requests or data deletion, contact <a href="mailto:support@gearorbitindia.com" class="underline font-bold text-amber-800">support@gearorbitindia.com</a>.</p>
      `
    },
    terms: {
      title: "Terms & Conditions — GearOrbit Electronics & Gadgets",
      html: `
        <p class="font-semibold text-zinc-900">GearOrbit Tech Hub • Electronics &amp; Smart Gadgets</p>
        <p>By ordering electronics, mobile accessories, GPS trackers, projectors, audio devices, or smart gadgets from <strong>GearOrbit Tech Hub</strong>, you agree to these terms.</p>
        <h3 class="font-bold text-sm mt-3 text-zinc-900">1. Product Specifications &amp; Compatibility</h3>
        <p>Each electronic device lists its supported connectivity, power requirements, and compatibility (Android/iOS/USB-C). Please verify device compatibility before placing your order.</p>
        <h3 class="font-bold text-sm mt-3 text-zinc-900">2. Pricing &amp; Insured Delivery</h3>
        <p>All prices are listed in INR inclusive of free insured pan-India shipping. Estimated delivery across India is <strong>15 to 20 days</strong> with live tracking.</p>
        <h3 class="font-bold text-sm mt-3 text-zinc-900">3. Support &amp; Dispute Resolution</h3>
        <p>For any order assistance, email <a href="mailto:support@gearorbitindia.com" class="underline font-bold text-amber-800">support@gearorbitindia.com</a> (Monday to Saturday, 10 AM–7 PM IST).</p>
      `
    },
    shipping: {
      title: "Shipping & Exchange Policy — GearOrbit Electronics & Gadgets",
      html: `
        <p class="font-semibold text-zinc-900">Free Insured Pan-India Electronics Delivery</p>
        <p>All <strong>GearOrbit Tech Hub</strong> electronics &amp; gadgets ship <strong>100% FREE</strong> with transit protection across all serviceable Indian pin codes.</p>
        <h3 class="font-bold text-sm mt-3 text-zinc-900">1. Dispatch &amp; Transit Timeline</h3>
        <p>Orders undergo pre-dispatch quality checks within 24–48 hours and are delivered within <strong>15 to 20 days</strong> with live SMS and email tracking.</p>
        <h3 class="font-bold text-sm mt-3 text-zinc-900">2. Damaged-in-Transit Exchanges</h3>
        <p>Because electronics are precision devices, please record a quick unboxing video when opening your parcel. If any gadget arrives damaged or defective, email <a href="mailto:support@gearorbitindia.com" class="underline font-bold text-amber-800">support@gearorbitindia.com</a> within 48 hours of delivery for a priority replacement.</p>
      `
    },
    cancellation: {
      title: "Cancellation & Refund Policy — GearOrbit Electronics & Gadgets",
      html: `
        <p class="font-semibold text-zinc-900">GearOrbit Tech Hub • Order Cancellations &amp; Refunds</p>
        <h3 class="font-bold text-sm mt-3 text-zinc-900">1. Order Cancellation</h3>
        <p>You may request cancellation within <strong>12 hours</strong> of placing your electronics order (before dispatch) by emailing <a href="mailto:support@gearorbitindia.com" class="underline font-bold text-amber-800">support@gearorbitindia.com</a> with your Order ID.</p>
        <h3 class="font-bold text-sm mt-3 text-zinc-900">2. Refund Processing</h3>
        <p>Approved refunds are credited back to your original UPI, card, or bank payment method within <strong>5 to 7 business days</strong> after inspection or cancellation confirmation.</p>
      `
    },
    return: {
      title: "Return & Refund Policy — GearOrbit Electronics & Gadgets",
      html: `
        <p class="font-semibold text-zinc-900">7-Day Replacement &amp; Return Policy for Electronics</p>
        <p><strong>GearOrbit Tech Hub</strong> offers a <strong>7-day return and replacement policy</strong> from the date of delivery for electronics &amp; gadgets that are unused, undamaged, and returned in original retail packaging with all cables, manuals, and accessories intact.</p>
        <h3 class="font-bold text-sm mt-3 text-zinc-900">1. Eligible Cases</h3>
        <p>Manufacturing defects, dead-on-arrival devices, transit damage (supported by unboxing video), or wrong item delivered qualify for free replacement or refund.</p>
        <h3 class="font-bold text-sm mt-3 text-zinc-900">2. How to Initiate a Return</h3>
        <p>Contact <a href="mailto:support@gearorbitindia.com" class="underline font-bold text-amber-800">support@gearorbitindia.com</a> with your Order ID and brief photos/video, or use our Submit a Ticket page.</p>
      `
    },
    contact: {
      title: "Contact GearOrbit Tech Hub Support",
      html: `
        <p>Need help choosing mobile accessories, GPS trackers, smart projectors, audio gear, or tracking your electronics order?</p>
        <ul class="list-disc pl-5 space-y-1.5 mt-2">
          <li><strong>Support Email:</strong> <a href="mailto:support@gearorbitindia.com" class="underline font-bold text-amber-800">support@gearorbitindia.com</a></li>
          <li><strong>Support Hours:</strong> Monday to Saturday, 10:00 AM – 7:00 PM IST</li>
          <li><strong>Delivery Coverage:</strong> Pan-India Free Insured Delivery (15 to 20 days)</li>
        </ul>
      `
    },
    about: {
      title: "About GearOrbit Tech Hub — Electronics & Gadgets",
      html: `
        <p><strong>GearOrbit Tech Hub</strong> is GearOrbit's dedicated electronics &amp; smart gadgets destination, curating practical, quality-checked tech across four core categories: <strong>Mobile Accessories</strong>, <strong>GPS &amp; Trackers</strong>, <strong>Projectors &amp; Audio</strong>, and <strong>Smart Gadgets &amp; Cameras</strong>.</p>
        <p class="mt-2">Every product is backed by insured pan-India delivery (15 to 20 days), a 7-day replacement &amp; return policy, and responsive Indian customer support at <a href="mailto:support@gearorbitindia.com" class="underline font-bold text-amber-800">support@gearorbitindia.com</a>.</p>
      `
    }
  };

  function openPolicyPage(policyKeyOrHandle, skipScroll, skipHistory) {
    const pKey = resolvePolicyKey(policyKeyOrHandle);
    state.activePolicyKey = pKey;
    const def = POLICY_PAGES[pKey] || POLICY_PAGES.terms;

    // Check if Shopify Admin has custom content in CTX.storePages for any of this policy's handles
    let livePageObj = null;
    if (CTX.storePages && typeof CTX.storePages === "object") {
      for (const h of def.handles) {
        if (CTX.storePages[h] && CTX.storePages[h].content) {
          livePageObj = CTX.storePages[h];
          break;
        }
      }
    }

    const titleEl = document.getElementById("policy-page-title");
    const bodyEl = document.getElementById("policy-page-body");
    const isTechPolicyCtx = Boolean(state.isTechHubSession || state.page === "techhub" || state.activeCollection === "techhub");
    const techDef = (isTechPolicyCtx && pKey !== "ticket" && TECHHUB_POLICY_PAGES[pKey]) ? TECHHUB_POLICY_PAGES[pKey] : null;
    if (titleEl) {
      titleEl.textContent = techDef ? techDef.title : ((pKey !== "ticket" && livePageObj && livePageObj.title) ? livePageObj.title : def.title);
    }
    if (bodyEl) {
      let rawHtml = techDef
        ? techDef.html
        : ((pKey !== "ticket" && livePageObj && livePageObj.content && String(livePageObj.content).trim().length > 20) ? livePageObj.content : def.html);
      rawHtml = String(rawHtml || "").replace(/gearorbitindia@gmail\.com|biswarups2020@gmail\.com|biswarups38@gmail\.com/gi, "support@gearorbitindia.com");
      bodyEl.innerHTML = rawHtml;
      if (pKey === "ticket") {
        bindSupportTicketForm();
      } else {
        linkifySubmitATicketInContainer(bodyEl);
      }
    }

    switchPage("page", skipScroll, skipHistory);
  }



  function linkifySubmitATicketInContainer(container) {
    if (!container) return;

    // 1. First, check existing <a> links inside the page content
    container.querySelectorAll("a").forEach(a => {
      const txt = (a.textContent || "").toLowerCase();
      const href = (a.getAttribute("href") || "").toLowerCase();
      if (txt.includes("submit a ticket") || txt.includes("submit ticket") || href.includes("submit-a-ticket") || href.includes("submit-ticket") || a.dataset.openTicket === "true") {
        a.setAttribute("href", "/pages/submit-a-ticket");
        a.dataset.openTicket = "true";
        a.classList.add("font-bold", "underline", "cursor-pointer");
      }
    });

    // 2. Walk all text nodes that are NOT already inside an <a> tag, and convert plain text "Submit A Ticket" (any casing) into a clickable link
    const walker = document.createTreeWalker(container, NodeFilter.SHOW_TEXT, null);
    const textNodesToReplace = [];
    let currentNode = walker.nextNode();
    while (currentNode) {
      const parentEl = currentNode.parentElement;
      if (parentEl && !parentEl.closest("a, button, script, style, textarea")) {
        if (/submit\s+a?\s*ticket/i.test(currentNode.nodeValue || "")) {
          textNodesToReplace.push(currentNode);
        }
      }
      currentNode = walker.nextNode();
    }

    textNodesToReplace.forEach(textNode => {
      const text = textNode.nodeValue || "";
      const frag = document.createDocumentFragment();
      const regex = /(submit\s+a?\s*ticket)/gi;
      let lastIdx = 0;
      let match;
      while ((match = regex.exec(text)) !== null) {
        if (match.index > lastIdx) {
          frag.appendChild(document.createTextNode(text.slice(lastIdx, match.index)));
        }
        const link = document.createElement("a");
        link.href = "/pages/submit-a-ticket";
        link.dataset.openTicket = "true";
        link.className = "inline-flex items-center gap-1 px-2.5 py-0.5 mx-0.5 rounded-md bg-[#173753] text-white font-bold text-xs underline decoration-[#C5A059] hover:opacity-90 transition cursor-pointer shadow-sm";
        link.textContent = match[0];
        frag.appendChild(link);
        lastIdx = regex.lastIndex;
      }
      if (lastIdx < text.length) {
        frag.appendChild(document.createTextNode(text.slice(lastIdx)));
      }
      if (textNode.parentNode) {
        textNode.parentNode.replaceChild(frag, textNode);
      }
    });

    // 3. Bind click event on all [data-open-ticket="true"] links inside container so clicking immediately opens the Submit a ticket form page
    container.querySelectorAll('[data-open-ticket="true"]').forEach(linkEl => {
      linkEl.addEventListener("click", (e) => {
        e.preventDefault();
        openPolicyPage("ticket", false, false);
      });
    });
  }

  function bindSupportTicketForm() {
    const form = document.getElementById("gearorbit-ticket-form");
    if (!form) return;

    const breadHome = document.getElementById("tkt-breadcrumb-home");
    if (breadHome) {
      breadHome.addEventListener("click", () => switchPage("home"));
    }

    const cancelBtn = document.getElementById("btn-tkt-cancel");
    if (cancelBtn) {
      cancelBtn.addEventListener("click", () => {
        form.reset();
        const fileListEl = document.getElementById("tkt-attached-files-list");
        if (fileListEl) fileListEl.innerHTML = "";
        switchPage("home");
      });
    }

    const attachBtn = document.getElementById("btn-tkt-attach");
    const fileInput = document.getElementById("tkt-file-input");
    const fileListEl = document.getElementById("tkt-attached-files-list");
    if (attachBtn && fileInput) {
      attachBtn.addEventListener("click", () => fileInput.click());
      fileInput.addEventListener("change", () => {
        if (!fileListEl) return;
        const files = Array.from(fileInput.files || []);
        if (files.length === 0) {
          fileListEl.innerHTML = "";
        } else {
          fileListEl.innerHTML = files.map(f => `<div class="inline-flex items-center gap-1.5 mr-2 px-2.5 py-1 rounded-full bg-blue-50 text-blue-800 border border-blue-200"><span>📄</span><span>${f.name} (${Math.max(1, Math.round(f.size / 1024))} KB)</span></div>`).join("");
        }
      });
    }

    // Toolbar helpers for Describe Issue textarea
    const descArea = document.getElementById("tkt-description");
    form.querySelectorAll("[data-tkt-fmt]").forEach(btn => {
      btn.addEventListener("click", () => {
        const mode = btn.dataset.tktFmt;
        if (mode === "image" && fileInput) {
          fileInput.click();
          return;
        }
        if (!descArea) return;
        if (mode === "bullet") {
          descArea.value = (descArea.value ? descArea.value + "\n• " : "• ");
        } else if (mode === "number") {
          descArea.value = (descArea.value ? descArea.value + "\n1. " : "1. ");
        } else if (mode === "clear") {
          descArea.value = descArea.value.trim();
        }
        descArea.focus();
      });
    });

    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const submitBtn = document.getElementById("btn-tkt-submit");
      const statusBox = document.getElementById("tkt-status-box");
      const ticketId = "GO-TKT-" + String(Math.floor(100000 + Math.random() * 900000));

      const data = {
        ticketId: ticketId,
        subject: (document.getElementById("tkt-subject")?.value || "").trim() || "Support Ticket",
        concern: (document.getElementById("tkt-concern")?.value || "").trim(),
        purchasedFrom: (document.getElementById("tkt-purchased-from")?.value || "").trim(),
        orderDate: (document.getElementById("tkt-order-date")?.value || "").trim() || "N/A",
        orderNo: (document.getElementById("tkt-order-no")?.value || "").trim() || "N/A",
        category: (document.getElementById("tkt-category")?.value || "").trim(),
        customerName: (document.getElementById("tkt-name")?.value || "").trim(),
        address: (document.getElementById("tkt-address")?.value || "").trim(),
        area: (document.getElementById("tkt-area")?.value || "").trim(),
        landmark: (document.getElementById("tkt-landmark")?.value || "").trim(),
        stateCity: (document.getElementById("tkt-state-city")?.value || "").trim(),
        cityOther: (document.getElementById("tkt-city-other")?.value || "").trim() || "N/A",
        pinCode: (document.getElementById("tkt-pincode")?.value || "").trim(),
        phone: (document.getElementById("tkt-phone")?.value || "").trim(),
        email: (document.getElementById("tkt-email")?.value || "").trim(),
        description: (document.getElementById("tkt-description")?.value || "").trim(),
        authorized: document.getElementById("tkt-auth-check")?.checked ? "Yes" : "No",
        files: Array.from(fileInput?.files || []).map(f => f.name).join(", ") || "None attached"
      };

      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = "Submitting Ticket...";
      }

      const emailSubject = `[GearOrbit Support Ticket #${data.ticketId}] ${data.concern} - ${data.customerName} (Order: ${data.orderNo})`;
      const emailBodyLines = [
        `=== GEARORBIT CUSTOMER SUPPORT TICKET ===`,
        `Ticket ID: #${data.ticketId}`,
        `Subject: ${data.subject}`,
        `Concern Related: ${data.concern}`,
        `Purchased From: ${data.purchasedFrom}`,
        `Order Date: ${data.orderDate}`,
        `Order No.: ${data.orderNo}`,
        `Product Category: ${data.category}`,
        ``,
        `--- CUSTOMER & PICKUP/REPLACEMENT ADDRESS ---`,
        `Customer Name: ${data.customerName}`,
        `Pickup & Shipping Address: ${data.address}`,
        `Area / Locality: ${data.area}`,
        `Landmark: ${data.landmark}`,
        `State & City: ${data.stateCity}`,
        `City (If OTHER): ${data.cityOther}`,
        `Zip Code (Pin Code): ${data.pinCode}`,
        `Contact Number: ${data.phone}`,
        `Customer Email ID: ${data.email}`,
        `Notifications Authorized: ${data.authorized}`,
        `Attached Files: ${data.files}`,
        ``,
        `--- ISSUE DESCRIPTION ---`,
        `${data.description}`
      ];
      const fullBodyText = emailBodyLines.join("\n");

      // 1. Send via FormSubmit AJAX directly to support@gearorbitindia.com (including any uploaded files)
      try {
        const fd = new FormData();
        fd.append("_subject", emailSubject);
        fd.append("_template", "table");
        fd.append("_captcha", "false");
        fd.append("Ticket_ID", "#" + data.ticketId);
        fd.append("Subject", data.subject);
        fd.append("Concern_Related", data.concern);
        fd.append("Purchased_From", data.purchasedFrom);
        fd.append("Order_Date", data.orderDate);
        fd.append("Order_No", data.orderNo);
        fd.append("Product_Category", data.category);
        fd.append("Customer_Name", data.customerName);
        fd.append("Pickup_And_Replacement_Address", data.address);
        fd.append("Area_Locality", data.area);
        fd.append("Landmark", data.landmark);
        fd.append("State_And_City", data.stateCity);
        fd.append("City_If_Other", data.cityOther);
        fd.append("Zip_Pin_Code", data.pinCode);
        fd.append("Contact_Number", data.phone);
        fd.append("Customer_Email_ID", data.email);
        fd.append("Issue_Description", data.description);
        fd.append("Authorized_Notifications", data.authorized);
        if (fileInput && fileInput.files) {
          Array.from(fileInput.files).forEach((fileObj, i) => {
            fd.append("Attachment_" + (i + 1), fileObj);
          });
        }
        fetch("https://formsubmit.co/ajax/support@gearorbitindia.com", {
          method: "POST",
          body: fd
        }).catch(() => null);
      } catch (err) {}

      // 2. Also post to Shopify native /contact form endpoint so Shopify Admin emails store owner (support@gearorbitindia.com)
      try {
        const shopifyParams = new URLSearchParams();
        shopifyParams.append("form_type", "contact");
        shopifyParams.append("utf8", "✓");
        shopifyParams.append("contact[name]", data.customerName);
        shopifyParams.append("contact[email]", data.email);
        shopifyParams.append("contact[phone]", data.phone);
        shopifyParams.append("contact[body]", fullBodyText);
        fetch("/contact#contact_form", {
          method: "POST",
          headers: { "Content-Type": "application/x-www-form-urlencoded" },
          body: shopifyParams.toString()
        }).catch(() => null);
      } catch (err2) {}

      const mailtoHref = "mailto:support@gearorbitindia.com?subject=" + encodeURIComponent(emailSubject) + "&body=" + encodeURIComponent(fullBodyText);

      if (statusBox) {
        statusBox.className = "p-4 sm:p-5 rounded-xl border border-emerald-500/50 bg-emerald-50 text-emerald-950 text-xs space-y-2.5 shadow-sm";
        statusBox.innerHTML = `
          <div class="flex items-center justify-between gap-2">
            <span class="font-bold text-sm text-emerald-900">✅ Ticket #${data.ticketId} Submitted Successfully!</span>
            <span class="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-200 text-emerald-900">Sent to support@gearorbitindia.com</span>
          </div>
          <p>Thank you, <strong>${data.customerName}</strong>! Your support ticket regarding <strong>${data.concern}</strong> has been forwarded to our resolution desk at <strong>support@gearorbitindia.com</strong>. Our team will contact you at <strong>${data.phone}</strong> / <strong>${data.email}</strong> within 24 hours.</p>
          <div class="pt-1 flex flex-wrap items-center gap-2">
            <a href="${mailtoHref}" class="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#173753] text-white font-semibold text-xs hover:opacity-95 shadow">
              <span>✉️</span><span>Send Instant Copy / Attach Photos via Email App to support@gearorbitindia.com</span>
            </a>
          </div>
        `;
        statusBox.classList.remove("hidden");
      }

      if (submitBtn) {
        submitBtn.disabled = false;
        submitBtn.textContent = "Submitted ✓";
      }
      showToast("Ticket #" + data.ticketId + " sent to support@gearorbitindia.com!");
    });
  }

  const HERO_SLIDES = [
    {
      imgKey: "hero_1",
      fallbackFile: "hero-banner-1.jpg",
      headline: "TIMELESS STYLE. MODERN LIVING.",
      subtext: "Mastercrafted Skeleton Chronographs & Haute Horology."
    },
    {
      imgKey: "hero_2",
      fallbackFile: "hero-banner-2.jpg",
      headline: "RUGGED INNOVATION. SMART LIVING.",
      subtext: "Next-Gen Tactical & AMOLED Bluetooth Calling Wearables."
    },
    {
      imgKey: "hero_3",
      fallbackFile: "hero-banner-3.jpg",
      headline: "CLASSIC HERITAGE & CELEBRATION.",
      subtext: "Champagne-Gold Roman Heritage & Milanese Mesh Dress Watches."
    }
  ];
  let activeHeroIdx = 0;
  let heroPausedUntil = 0;

  function setHeroSlide(idx, transitionEffect) {
    activeHeroIdx = (idx + HERO_SLIDES.length) % HERO_SLIDES.length;
    const cur = HERO_SLIDES[activeHeroIdx];
    const heroImg = document.getElementById("img-hero");
    const hHead = document.getElementById("hero-slider-headline");
    const hSub = document.getElementById("hero-slider-subtext");

    if (heroImg) {
      let resolvedSrc = getImg(cur.imgKey);
      if (!resolvedSrc) {
        resolvedSrc = ASSET_URLS[cur.fallbackFile] || ("assets/" + cur.fallbackFile);
      }
      heroImg.classList.remove("go-slide-next", "go-slide-prev");
      void heroImg.offsetWidth;
      heroImg.src = resolvedSrc;
      if (transitionEffect === "prev") {
        heroImg.classList.add("go-slide-prev");
      } else {
        heroImg.classList.add("go-slide-next");
      }
    }
    if (hHead) hHead.textContent = cur.headline;
    if (hSub) hSub.textContent = cur.subtext;

    document.querySelectorAll("[data-hero-dot]").forEach(dot => {
      const dIdx = parseInt(dot.dataset.heroDot, 10);
      if (dIdx === activeHeroIdx) {
        dot.className = "w-6 h-2 rounded-full bg-amber-500 shadow transition-all duration-300";
      } else {
        dot.className = "w-2 h-2 rounded-full bg-white/50 hover:bg-white transition-all duration-300";
      }
    });
  }

  const COLLECTIONS_META = {
    smarttech: {
      title: "SmartTech Collection",
      handles: ["smarttech-collection", "smarttech", "smart-watches", "smartwatches"],
      subtitle: "Bluetooth calling, AMOLED displays, heart-rate & fitness tracking smartwatches.",
      bannerKey: "smarttech"
    },
    luxe: {
      title: "Luxe Collection",
      handles: ["luxe-collection", "luxe", "luxury-watches"],
      subtitle: "The Exclusive Timepiece Series — skeleton dials, multifunctional business & luxury watches.",
      bannerKey: "luxe"
    },
    sport: {
      title: "Sport & Active",
      handles: ["sport-active", "sports-active", "sport-and-active"],
      subtitle: "The Luxury Chronograph Collection — military, tactical & outdoor sports watches.",
      bannerKey: "sport"
    },
    couple: {
      title: "Couple & Gift Sets",
      handles: ["couple-gift-sets", "couple-and-gift-sets", "gift-sets"],
      subtitle: "Celebrate Together — vintage pocket watches, couple watch sets & luxury gift boxes.",
      bannerKey: "couple"
    },
    women: {
      title: "Women's Watches",
      handles: ["womens-watches", "women-s-watches", "women-watches"],
      subtitle: "Luxury rose-gold mesh, leaf bracelets, starry dials & waterproof timepieces for women.",
      bannerKey: "women"
    },
    men: {
      title: "Men's Watches",
      handles: ["mens-watches", "men-s-watches", "men-watches"],
      subtitle: "Precision stainless steel, wood, vintage & automatic timepieces crafted for men.",
      bannerKey: "men"
    },
    classic: {
      title: "Classic Timepieces",
      handles: ["classic-timepieces", "heritage-collection"],
      subtitle: "The Heritage Collection — Roman numeral dials, bracelet sets & automatic dress watches.",
      bannerKey: "classic"
    },
    techhub: {
      title: "GearOrbit Tech Hub",
      handles: ["tech-hub", "gearorbit-tech-hub", "gadgets", "electronics", "tech-gadgets", "mobile-accessories"],
      subtitle: "Mobile accessories, tablets, GPS trackers, laptops & smart electronics — free insured pan-India delivery (15 to 20 days).",
      bannerKey: "smarttech",
      isTechHub: true
    }
  };

  const FALLBACK_PRODUCTS = [
      // 1. SmartTech Collection (3 products)
      {
        id: 101,
        collection: "smarttech",
        name: "GearOrbit Tactical Smartwatch – Bluetooth Calling, Heart Rate & Fitness Tracker",
        price: 2499.00,
        imgKey: "st_1",
        display: "Outdoor-legible glass screen, digital sports display",
        band: "Flexible impact- & sweat-resistant TPU",
        connectivity: "Bluetooth (Calling & Notification Sync)",
        sensors: "Continuous heart rate monitor, digital fitness tracker",
        colors: "black, green, orange, silvery",
        variants: [
          { title: "black", imgKey: "st_1", filter: "none" },
          { title: "green", imgKey: "tac_2", filter: "none" },
          { title: "orange", imgKey: "tac_7", filter: "none" },
          { title: "silvery", imgKey: "tac_6", filter: "none" }
        ],
        morePhotos: ["tac_1", "tac_2", "tac_3", "tac_4", "tac_5", "tac_6", "tac_7"],
        desc: "Mid-run, your phone buzzes — and with the GearOrbit tactical smartwatch, you don't break stride to answer it. Bluetooth calling, real-time heart rate monitoring, and a rugged sport-forward build make this fitness tracker a genuine daily-use tool for active men who work hard, train hard, and can't afford to slow down."
      },
      {
        id: 102,
        collection: "smarttech",
        name: "GearOrbit Smart Watch With 1.43-inch AMOLED Display And Blood Glucose Monitoring",
        price: 2199.00,
        imgKey: "st_2",
        display: "1.43-inch Full Touch HD AMOLED Display (360×360)",
        band: "Soft Skin-Friendly Silicone Strap",
        connectivity: "Bluetooth 5.2 Calling, Voice Assistant & App Sync",
        sensors: "Heart Rate, Blood Glucose Trend, Blood Oxygen (SpO2), Sleep & Female Health",
        colors: "Black, Blue, Pink, Wine Red",
        morePhotos: ["feat_1", "feat_2", "feat_3", "feat_4", "feat_5", "feat_6"],
        desc: "Exquisite craftsmanship seamlessly integrated with a 1.43-inch HD AMOLED screen, Bluetooth calling, smart voice assistant, multiple professional sports modes, IP68 waterproof sealing, and super-long 300mAh battery life."
      },
      {
        id: 103,
        collection: "smarttech",
        name: "GearOrbit V69 Smart Watch With Bluetooth Calling Heart Rate Monitoring And Fitness Tracking",
        price: 2399.00,
        imgKey: "st_3",
        display: "High-Contrast Futuristic Armored Sports Display",
        band: "Heavy-Duty Textured Silicone Sport Strap",
        connectivity: "Bluetooth Calling, Music Control & Voice Assistant",
        sensors: "24/7 Heart Rate, Pedometer, Calorie & Multi-Sport Tracker",
        colors: "Gunmetal Grey, Tactical Black, Silver",
        morePhotos: ["st_3", "feat_1", "feat_3", "feat_4"],
        desc: "Built with a bold armored bezel and high-capacity battery, the GearOrbit V69 Smartwatch delivers hands-free Bluetooth calling, real-time heart rate tracking, and rugged durability for workouts and outdoor shifts."
      },

      // 2. Luxe Collection (7 products)
      {
        id: 201,
        collection: "luxe",
        name: "GearOrbit Retro Design Men Watches Casual PU Leather Band Analog Quartz Watch",
        price: 850.00,
        imgKey: "lx_1",
        display: "High-contrast matte black multi-scale aviator dial",
        band: "Stitched Matte Black PU Leather Strap",
        connectivity: "Precision Japanese Quartz Analog Movement",
        sensors: "Luminous hands, minute/second sub-dials",
        colors: "Matte Black / White Stitch, Espresso Brown Leather, Gunmetal / Black",
        desc: "Classic pilot-inspired chronograph aesthetics paired with a supple stitched PU leather band for effortless everyday and casual office styling."
      },
      {
        id: 202,
        collection: "luxe",
        name: "GearOrbit Square Quartz Men's Watch – Waterproof Leather Strap Timepiece",
        price: 999.00,
        imgKey: "lx_2",
        display: "Rectangular black & gold geometric dress dial",
        band: "Smooth Black Genuine-Feel Leather Strap",
        connectivity: "High-Precision Quartz Movement",
        sensors: "Water-resistant case, scratch-resistant mineral glass",
        colors: "Black & Gold, Black & Silver",
        desc: "Sleek rectangular tank case with striking gold geometric dial accents, designed for sharp formal attire and evening occasions."
      },
      {
        id: 203,
        collection: "luxe",
        name: "GearOrbit Multifunctional Waterproof Mens Business Watch",
        price: 1899.00,
        imgKey: "lx_3",
        display: "Square gold-tone chronograph dial with textured white face",
        band: "Premium Espresso Brown Leather Strap",
        connectivity: "Multi-Dial Quartz Chronograph Movement",
        sensors: "Stopwatch sub-dials, calendar date window, 3ATM waterproof",
        colors: "Gold & Brown Leather, Silver & Black Leather",
        desc: "Bold square gold-plated case paired with a textured white chronograph dial and rich brown leather strap for executive presence."
      },
      {
        id: 204,
        collection: "luxe",
        name: "GearOrbit Men's Multifunctional Waterproof Calendar Watch",
        price: 1499.00,
        imgKey: "lx_4",
        display: "Tonneau barrel-shaped skeleton chronograph dial",
        band: "Ergonomic Matte Black Silicone / Rubber Strap",
        connectivity: "Multifunctional Quartz Calendar Movement",
        sensors: "Auto date calendar, luminous pointers, waterproof seal",
        colors: "Rose Gold & Black, Silver & Black",
        desc: "Modern tonneau-shaped luxury sports watch combining rose-gold architectural casing with a comfortable black elastomer strap."
      },
      {
        id: 205,
        collection: "luxe",
        name: "GearOrbit Multifunctional Mens Watch With A Large Dial",
        price: 1799.00,
        imgKey: "lx_5",
        display: "Oversized rectangular dual-time analog + digital display",
        band: "Wide Vintage Brown Leather Cuff Strap",
        connectivity: "Dual-Movement (Analog Quartz + LED Digital)",
        sensors: "Dual time zone, alarm, stopwatch, backlight & date",
        colors: "Matte Black & Brown Leather, Full Obsidian Black",
        desc: "Commanding large-dial rectangular timepiece featuring independent dual-time zones, digital readout, and a rugged brown leather strap."
      },
      {
        id: 206,
        collection: "luxe",
        name: "GearOrbit Men's Steel-band Gear Mechanical Skeleton Quartz Watch",
        price: 2399.00,
        imgKey: "lx_6",
        display: "3D Exposed Red & Silver Mechanical Gear Skeleton Dial",
        band: "Solid Brushed Black Stainless Steel Link Bracelet",
        connectivity: "Precision Quartz / Mechanical-Style Gear Movement",
        sensors: "Scratch-resistant hardened crystal, folding clasp",
        colors: "Obsidian Black & Crimson Red, Black & Gold, Silver & Blue",
        desc: "Intricate 3D exposed gearwork in crimson and metallic silver set inside a stealth matte-black stainless steel bracelet."
      },
      {
        id: 207,
        collection: "luxe",
        name: "Men's Fashion Watch Fashion Automatic Mechanical Watch Hollow-out",
        price: 2399.00,
        imgKey: "lx_7",
        display: "Hollow-out Golden Tourbillon-Style Skeleton Roman Dial",
        band: "Two-Tone Gold & Silver Stainless Steel Bracelet",
        connectivity: "Self-Winding Automatic Mechanical Movement",
        sensors: "Battery-free kinetic winding, see-through exhibition caseback",
        colors: "Two-Tone Gold & Silver, Full Brushed Silver, Full Gold",
        desc: "Self-winding automatic mechanical movement with an open-heart golden skeleton bridge and classic Roman numeral bezel."
      },

      // 3. Sport & Active (4 products)
      {
        id: 301,
        collection: "sport",
        name: "GearOrbit Military Men Gemius Army Sport Round Dial New Quartz Watch",
        price: 799.00,
        imgKey: "sp_1",
        display: "High-visibility 12/24-hour military field dial",
        band: "Heavy-Duty Woven Nylon NATO Canvas Strap",
        connectivity: "Shock-Resistant Japanese Quartz Movement",
        sensors: "Luminous field markers, lightweight tactical case",
        colors: "Army Green, Navy Blue, Tactical Black",
        desc: "Field-ready military quartz watch with woven nylon strap and high-contrast 24-hour markers built for trails, camp, and daily wear."
      },
      {
        id: 302,
        collection: "sport",
        name: "GearOrbit Men Military Wrist Watch Army Green Analog Digital Quartz Watch",
        price: 2199.00,
        imgKey: "sp_2",
        display: "Dual Analog-Digital Tactical Command Dial",
        band: "Reinforced Army Green Ballistic Nylon Strap",
        connectivity: "Dual-Core Analog + Digital Quartz Movement",
        sensors: "Chronograph, EL backlight, alarm, day-date & crown guard",
        colors: "Army Green & Gunmetal, Tactical Black, Desert Gold",
        desc: "Heavy-duty crown-guarded military watch combining analog hands with digital chronograph modules and a rugged army-green nylon strap."
      },
      {
        id: 303,
        collection: "sport",
        name: "GearOrbit Luxury Brand Men Watches Men's Quartz Hour Analog Digital Watch",
        price: 1820.00,
        imgKey: "sp_3",
        display: "Textured Silver-Bezel Dual Analog-Digital Sport Dial",
        band: "Vintage Saddle Brown Leather Strap with Steel Loops",
        connectivity: "Precision Analog-Digital Quartz Movement",
        sensors: "Multi-function digital sub-windows, alarm, stopwatch, waterproof",
        colors: "Silver & Brown Leather, Gunmetal & Black",
        desc: "Blends rugged outdoor instrumentation with a refined textured silver bezel and thick saddle-brown leather strap."
      },
      {
        id: 304,
        collection: "sport",
        name: "Luxury Brand CURREN Men Military Sports Watches Men's Quartz Watch",
        price: 1799.00,
        imgKey: "sp_4",
        display: "Layered Grey & Crimson Racing Chronograph Dial",
        band: "Embossed Matte Brown Leather Strap with Matte Black Clasp",
        connectivity: "CURREN High-Torque Quartz Movement",
        sensors: "Calendar date aperture, tachymeter bezel, luminous hands",
        colors: "Gunmetal Grey & Brown, Full Black, Silver & Blue",
        desc: "Authentic CURREN military-sport edition featuring a multi-layered industrial dial and reinforced leather strap."
      },

      // 4. Couple & Gift Sets (4 products)
      {
        id: 401,
        collection: "couple",
        name: "GearOrbit Colorful Patterned Vintage Flip-top Decorative Necklace Pocket Watch",
        price: 699.00,
        imgKey: "cp_1",
        display: "3D Embossed Dragon & Phoenix Flip-Top Hunter Case",
        band: "Matching Vintage Alloy Pocket / Necklace Chain",
        connectivity: "Classic Crown-Release Quartz Pocket Movement",
        sensors: "Push-button spring flip cover, Roman/Arabic vintage dial",
        colors: "Obsidian Black & Gold Relief, Antique Silver, Vintage Bronze",
        desc: "Intricately sculpted Yin-Yang Dragon & Phoenix flip-top pocket watch with chain—an unforgettable keepsake and collector's gift."
      },
      {
        id: 402,
        collection: "couple",
        name: "Men's Watch Set Quartz Fashion Cross-border Men's Watch Foreign Trade Gift Box",
        price: 850.00,
        imgKey: "cp_2",
        display: "Black & Gold Sunray Chronograph-Style Dial",
        band: "Black Leather Watch Strap + Matching Gold-Accent Leather Bracelet",
        connectivity: "Reliable Quartz Analog Movement",
        sensors: "Includes presentation gift box & matching designer cuff bracelet",
        colors: "Black & Gold Gift Set, Black & Silver Gift Set",
        desc: "Complete 2-piece luxury gift set pairing a gold-accented dress watch with a matching geometric gold-and-leather wrist cuff."
      },
      {
        id: 403,
        collection: "couple",
        name: "Wrist Watch Men New Style Wrist Watch Men's Drop Shipping Business Couple Watch",
        price: 799.00,
        imgKey: "cp_3",
        display: "Matched His & Hers Classic Blue & White Sunray Dials",
        band: "Polished Silver Stainless Steel Link Bracelets",
        connectivity: "Dual Matched Japanese Quartz Movements",
        sensors: "Luminous hands, date window, splash-resistant steel case",
        colors: "Royal Blue & White Pair, Two-Tone Gold & White Pair",
        desc: "Coordinated stainless steel couple watch pair designed for anniversaries, weddings, and timeless everyday elegance."
      },
      {
        id: 404,
        collection: "couple",
        name: "Stylish Men Wrist Watch Wallet Sunglasses Suit Gift",
        price: 1499.00,
        imgKey: "cp_4",
        display: "6-in-1 Executive Watch, Belt, Wallet, Sunglasses, Pen & Keychain Box",
        band: "Croco-Grain Brown Leather Watch Strap & Matching Accessories",
        connectivity: "Precision Quartz Dress Watch Movement",
        sensors: "Deluxe Red Satin-Lined Presentation Gift Box Included",
        colors: "Executive Brown & Gold Suite, Classic Black Suite",
        desc: "The ultimate all-in-one gentleman's gift box: includes a gold-and-leather watch, matching wallet, belt, polarized-style sunglasses, signature pen, and keychain."
      },


      // 5. Women's Watches (4 products)
      {
        id: 501,
        collection: "women",
        name: "Olevs Luxury Watch Elegant Gifts Ladies Women Watch for Girls Quartz",
        price: 745.12,
        imgKey: "wm_1",
        display: "Crystal-Heart Silver Sunray Dial with Rose-Gold Markers",
        band: "Adjustable Rose-Gold Milanese Stainless Steel Mesh Strap",
        connectivity: "OLEVS Slim Japanese Quartz Movement",
        sensors: "Waterproof 3ATM seal, scratch-resistant coated glass",
        colors: "Rose Gold & Silver White, Silver Mesh, Champagne Gold",
        desc: "Delicate heart-accented dial paired with a shimmering rose-gold Milanese mesh bracelet—crafted for effortless grace and gifting."
      },
      {
        id: 502,
        collection: "women",
        name: "GearOrbit ladies Quartz Wrist Watch",
        price: 999.00,
        imgKey: "wm_2",
        display: "Starry-Sky Glitter Burgundy Arabic Numeral Dial",
        band: "Frosted Burgundy Shimmer Leatherette Strap",
        connectivity: "Silent Sweep Quartz Analog Movement",
        sensors: "Lightweight slim case, mineral glass crystal",
        colors: "Burgundy Plum, Midnight Blue, Obsidian Black",
        desc: "Captivating starry-dust dial in deep plum burgundy with a matching shimmer strap that catches the light from every angle."
      },
      {
        id: 503,
        collection: "women",
        name: "GearOrbit Leaf bracelet quartz wrist watch",
        price: 899.00,
        imgKey: "wm_3",
        display: "Petite Pearl-White Dial with Crystal-Studded Bezel",
        band: "Rose-Gold & Black Enamel Leaf Jewelry Bracelet",
        connectivity: "Precision Petite Quartz Movement",
        sensors: "Jewelry clasp closure, crystal bezel accents",
        colors: "Rose Gold & Black Enamel, Silver & Black Enamel",
        desc: "Doubles as fine wrist jewelry—featuring a crystal-ringed petite dial and sculpted rose-gold and black enamel leaf links."
      },
      {
        id: 504,
        collection: "women",
        name: "GearOrbit Women's Quartz Watch Waterproof Women",
        price: 2600.00,
        imgKey: "wm_4",
        display: "Four-Leaf Clover Open-Work Crystal Bezel Dial",
        band: "Two-Tone Rose Gold & Black Ceramic-Style Steel Bracelet",
        connectivity: "Luxury Quartz Waterproof Movement",
        sensors: "Includes Pink Ribbon Gift Box, 3ATM water resistance",
        colors: "Rose Gold & Obsidian Black, Silver & Obsidian Black",
        desc: "Signature four-leaf clover motif framed by a diamond-cut crystal bezel and two-tone black-and-rose-gold bracelet, complete with a pink presentation box."
      },

      // 6. Men's Watches (9 products)
      {
        id: 601,
        collection: "men",
        name: "GearOrbit Fairwhale Automatic Watches Men Online",
        price: 999.75,
        imgKey: "w1",
        display: "3D Earth & Planetary Orbit Multi-Ring Dial",
        band: "Vibrant Sport Yellow Silicone Strap with Silver Case",
        connectivity: "Fairwhale Automatic / Quartz Orbital Movement",
        sensors: "Curved mineral dome glass, luminous orbital pointers",
        colors: "Yellow & Deep Space Blue, Emerald Green, Tactical Black",
        desc: "Futuristic planetary dial placing a 3D Earth emblem at the center of concentric orbital time rings."
      },
      {
        id: 602,
        collection: "men",
        name: "GearOrbit Square Stainless Steel Watch for Men Luxury",
        price: 593.20,
        imgKey: "w2",
        display: "Octagonal Square Ribbed Black Dial with Date Window",
        band: "Brushed Silver Stainless Steel Integrated Bracelet",
        connectivity: "Precision Calendar Quartz Movement",
        sensors: "Luminous baton markers, date magnifier, folding clasp",
        colors: "Silver & Black, Champagne Gold & Black",
        desc: "Architectural square-octagonal stainless steel case with a horizontally textured black dial for sharp modern tailoring."
      },
      {
        id: 603,
        collection: "men",
        name: "GearOrbit Men's British Vintage Quartz Watch – Leather",
        price: 800.00,
        imgKey: "w3",
        display: "Vintage Union Jack & Acoustic Guitar Art Dial",
        band: "Distressed Charcoal Denim-Canvas & Leather-Backed Strap",
        connectivity: "Retro Quartz Analog Movement",
        sensors: "Antique bronze-finish case, scratch-resistant glass",
        colors: "Antique Bronze & Charcoal Grey, Vintage Silver",
        desc: "Rock-and-roll British heritage dial housed in an antique bronze bezel with a rugged charcoal canvas strap."
      },
      {
        id: 604,
        collection: "men",
        name: "GearOrbit Watch of wrist of wood",
        price: 2400.00,
        imgKey: "w4",
        display: "Dark Ebony Wood-Grain Multi-Subdial Chronograph Face",
        band: "Handcrafted Natural Dark Wood Link Bracelet",
        connectivity: "Chronograph Quartz Movement",
        sensors: "Hypoallergenic natural wood links, red accent second hand",
        colors: "Dark Ebony Wood & Gunmetal, Warm Walnut Wood",
        desc: "Hand-finished natural wood link watch combining ultra-lightweight comfort with bold gunmetal chronograph styling."
      },
      {
        id: 605,
        collection: "men",
        name: "GearOrbit Men's Watch Quartz Watch 2026 Fashion",
        price: 850.00,
        imgKey: "w5",
        display: "Sunray Emerald-Green Chronograph-Style Tachymeter Dial",
        band: "Polished Silver Stainless Steel Link Bracelet",
        connectivity: "2026 Series Precision Quartz Movement",
        sensors: "Luminous hands, calendar window, tachymeter bezel",
        colors: "Emerald Green & Silver, Royal Blue & Silver, Obsidian Black & Silver",
        desc: "Striking emerald-green sunray dial paired with a polished silver stainless steel bracelet for standout 2026 fashion."
      },
      {
        id: 606,
        collection: "men",
        name: "GearOrbit Automatic Movement Watch Men's Vacuum Rim",
        price: 750.00,
        imgKey: "w6",
        display: "3D Supercar Alloy Wheel Rim & Red Brake Caliper Dial",
        band: "Matte Black Vacuum-Plated Stainless Steel Bracelet",
        connectivity: "Automatic / Quartz Rim Rotor Movement",
        sensors: "Scratch-resistant mineral glass, butterfly buckle",
        colors: "Black & Red Caliper, Black & Gold Caliper, Silver & Blue Caliper",
        desc: "Built for automotive enthusiasts—showcasing a 3D multi-spoke alloy rim and red brake caliper beneath the crystal."
      },
      {
        id: 607,
        collection: "men",
        name: "GearOrbit Men's Stainless Steel Quartz Watch",
        price: 2399.00,
        imgKey: "w7",
        display: "Deep Navy Chronograph Dial with Gunmetal Tachymeter Bezel",
        band: "Two-Tone Black & Brushed Steel Link Bracelet",
        connectivity: "Heavy-Duty Quartz Chronograph Movement",
        sensors: "3 chronograph sub-dials, date display, luminous markers",
        colors: "Gunmetal & Navy Blue, Silver & Black, Gold & Black",
        desc: "Commanding two-tone stainless steel chronograph engineered for precision timing and executive durability."
      },
      {
        id: 608,
        collection: "men",
        name: "GearOrbit Square-band Six-pin Multifunction Wristwatch",
        price: 1699.00,
        imgKey: "w8",
        display: "Ice-Mint Six-Pin Multifunction Chronograph Dial",
        band: "Ribbed Mint Silicone Sport-Luxury Strap",
        connectivity: "CURREN Six-Pin Multifunction Quartz",
        sensors: "24-hour, minute & second sub-dials, calendar window",
        colors: "Mint Green & Silver, Sky Blue & Silver, Obsidian Black",
        desc: "2026 New Fashion Collection six-pin chronograph blending a refreshing ice-mint colorway with a sculpted steel bezel."
      },
      {
        id: 609,
        collection: "men",
        name: "Men's Watch Set Quartz Fashion Square Black & Gold Watch",
        price: 899.00,
        imgKey: "mn_9",
        display: "Square Matte Black & Gold Studded Chronograph-Style Dial",
        band: "Smooth Black Leather Strap with Matte Clasp",
        connectivity: "Precision Quartz Analog Movement",
        sensors: "Rounded square cushion case, gold baton markers",
        colors: "Obsidian Black & Gold, Obsidian Black & Silver",
        desc: "Sleek cushion-square black case accented with gold indices and a tailored black leather strap."
      },

      // 7. Classic Timepieces (3 products)
      {
        id: 701,
        collection: "classic",
        name: "GearOrbit Men's Quartz Watch Popular Watch Men's Watch Stainless Steel + Bracelet",
        price: 699.00,
        imgKey: "cl_1",
        display: "Black & Red Racing Chronograph-Style Dial (12 O'Clock Numeral)",
        band: "Matte Black Steel Watch + Matching Black Cuban Link Bracelet",
        connectivity: "Precision Quartz Analog Movement",
        sensors: "Includes Matching Black Curb Chain Bracelet & Gift Box",
        colors: "Stealth Black & Red Accent, Stealth Black & Gold Accent",
        desc: "Paired set featuring a matte-black stainless steel sport-dress watch and a matching black Cuban link wrist chain."
      },
      {
        id: 702,
        collection: "classic",
        name: "GearOrbit Men's Quartz Watch Popular Watch Men's Watch Stainless Steel Roman Dial",
        price: 699.00,
        imgKey: "cl_2",
        display: "Classic Crisp White Roman Numeral Heritage Dial",
        band: "Polished Silver Stainless Steel Link Bracelet",
        connectivity: "Classic Three-Hand Quartz Movement",
        sensors: "Mineral glass crystal, water-resistant steel caseback",
        colors: "Classic Silver & White, Champagne Gold & White",
        desc: "Timeless white Roman numeral dial framed in polished silver stainless steel—effortlessly clean for daily formal wear."
      },
      {
        id: 703,
        collection: "classic",
        name: "GearOrbit Fully Automatic Multi-function Mechanical Mens Watch",
        price: 2399.00,
        imgKey: "cl_3",
        display: "Champagne Gold Open-Heart Multi-Function Mechanical Dial",
        band: "Textured Black Leather & Canvas-Stitched Strap",
        connectivity: "Fully Automatic Self-Winding Mechanical Movement",
        sensors: "Open-heart balance wheel, sub-dials, luminous markers",
        colors: "Champagne Gold & Black, Silver & Black",
        desc: "Flagship heritage automatic mechanical timepiece featuring a gold-toned case, black diver-style bezel, and open-heart escapement window."
      }
    ];

  FALLBACK_PRODUCTS.forEach(p => {
    if (!p.variants) {
      const colorList = p.colors.split(",").map(c => c.trim()).filter(Boolean);
      p.variants = colorList.map((cName, idx) => ({
        title: cName,
        imgKey: p.imgKey,
        filter: getVariantFilter(cName, idx)
      }));
    }
    if (!p.morePhotos) {
      p.morePhotos = [p.imgKey];
    }
  });

  let PRODUCTS = FALLBACK_PRODUCTS.map(p => Object.assign({}, p));

  let GIFTORA_CARD = {
    title: "GearOrbit Exclusive E-Gift Card",
    handle: "gearorbit-exclusive-e-gift-card",
    url: (CTX && CTX.giftoraUrl) ? CTX.giftoraUrl : "/products/gearorbit-exclusive-e-gift-card",
    imgUrl: getImg("gift_card"),
    activeDenomIdx: 0,
    qty: 1,
    variants: [
      { id: null, title: "₹500", price: 500.00 },
      { id: null, title: "₹1,000", price: 1000.00 },
      { id: null, title: "₹1,500", price: 1500.00 },
      { id: null, title: "₹2,000", price: 2000.00 },
      { id: null, title: "₹2,500", price: 2500.00 },
      { id: null, title: "₹3,000", price: 3000.00 },
      { id: null, title: "₹4,000", price: 4000.00 },
      { id: null, title: "₹5,000", price: 5000.00 },
      { id: null, title: "₹7,500", price: 7500.00 },
      { id: null, title: "₹10,000", price: 10000.00 }
    ]
  };

  function ingestGiftoraProductFromShopify(sp) {
    if (!sp) return;
    if (sp.title) GIFTORA_CARD.title = sp.title;
    if (sp.handle) {
      GIFTORA_CARD.handle = sp.handle;
      GIFTORA_CARD.url = "/products/" + sp.handle;
    }
    const rawImgs = sp.images || [];
    if (rawImgs.length > 0) {
      const firstImg = typeof rawImgs[0] === "string" ? toHDShopifyUrl(rawImgs[0]) : toHDShopifyUrl(rawImgs[0].src || rawImgs[0].url);
      if (firstImg) GIFTORA_CARD.imgUrl = firstImg;
    } else if (sp.featured_image) {
      const fImg = typeof sp.featured_image === "string" ? toHDShopifyUrl(sp.featured_image) : toHDShopifyUrl(sp.featured_image.src || "");
      if (fImg) GIFTORA_CARD.imgUrl = fImg;
    }
    if (Array.isArray(sp.variants) && sp.variants.length > 0) {
      GIFTORA_CARD.variants = sp.variants.map((v, idx) => {
        // 1. Parse exact rupee denomination from variant title if numeric (e.g. "50.00" -> 50.00, "500.00" -> 500.00)
        const rawTitleStr = String(v.title || "").trim();
        const titleNumeric = parseFloat(rawTitleStr.replace(/[^0-9.]/g, ""));
        let p = 0;
        if (!isNaN(titleNumeric) && titleNumeric >= 10 && titleNumeric <= 100000) {
          p = titleNumeric;
        } else if (typeof v.price === "number") {
          // Shopify Liquid JSON always outputs variant.price in paise (cents), so divide by 100
          p = v.price / 100.0;
        } else {
          p = parseFloat(v.price);
        }
        if (isNaN(p) || p <= 0) p = 50.00;
        return {
          id: v.id || null,
          title: (v.title && v.title !== "Default Title") ? v.title : ("₹" + p.toFixed(2)),
          price: p
        };
      });
    }
    const homeGcImg = document.getElementById("img-home-gift-card");
    if (homeGcImg && GIFTORA_CARD.imgUrl) {
      homeGcImg.src = GIFTORA_CARD.imgUrl;
    }
  }

  if (CTX && CTX.giftoraProduct) {
    ingestGiftoraProductFromShopify(CTX.giftoraProduct);
  }
  if (CTX && Array.isArray(CTX.storeGiftCards) && CTX.storeGiftCards.length > 0) {
    // Prefer the active 10-variant GearOrbit Exclusive E-Gift Card
    const bestGc = CTX.storeGiftCards.find(g => g && Array.isArray(g.variants) && g.variants.length >= 8) || CTX.storeGiftCards[0];
    ingestGiftoraProductFromShopify(bestGc);
  }


  function normalizeVideoUrl(u) {
    if (!u) return "";
    let s = String(u).trim();
    if (s.startsWith("//")) s = "https:" + s;
    return s;
  }

  function extractVideoIdentity(vObj) {
    if (!vObj) return "";
    if (vObj.externalId) {
      return "ext:" + String(vObj.type || "youtube").toLowerCase() + ":" + String(vObj.externalId).trim();
    }
    const rawUrl = normalizeVideoUrl(vObj.url || "");
    if (!rawUrl) return "";
    // Shopify CDN videos share a unique /vp/<hex-uuid>/ or /o/v/<hex-uuid>/ ID across all hosts & resolutions
    const vpMatch = rawUrl.match(/\/(?:vp|o\/v)\/([a-f0-9]{16,})/i);
    if (vpMatch && vpMatch[1]) {
      return "shopify_vp:" + vpMatch[1].toLowerCase();
    }
    try {
      const parsed = new URL(rawUrl);
      const cleanPath = parsed.pathname.replace(/^\/+/, "").toLowerCase();
      return "url:" + cleanPath;
    } catch (e) {
      return "raw:" + rawUrl.split("?")[0].split("#")[0].replace(/^https?:\/\/(?:www\.)?/i, "").toLowerCase();
    }
  }

  function extractProductVideos(sp, bodyHtml) {
    const videos = [];
    const seenMediaIds = new Set();
    const seenVideoIds = new Set();
    const seenPosters = new Set();

    const addVid = (vObj) => {
      if (!vObj) return;
      const mId = vObj.mediaId ? String(vObj.mediaId).trim() : "";
      if (mId && seenMediaIds.has(mId)) return;

      const vId = extractVideoIdentity(vObj);
      if (!vId || seenVideoIds.has(vId)) return;

      const normPoster = vObj.poster ? toHDShopifyUrl(vObj.poster) : null;
      const posterKey = normPoster ? extractImageIdentity(normPoster) : "";
      if (!mId && posterKey && seenPosters.has(posterKey)) return;

      if (mId) seenMediaIds.add(mId);
      seenVideoIds.add(vId);
      if (posterKey) seenPosters.add(posterKey);

      const cleanObj = Object.assign({}, vObj);
      if (cleanObj.url) cleanObj.url = normalizeVideoUrl(cleanObj.url);
      if (normPoster) cleanObj.poster = normPoster;
      videos.push(cleanObj);
    };

    const pickBestMp4 = (sources) => {
      if (!Array.isArray(sources)) return null;
      const mp4s = sources.filter(s => s && s.url && (s.format === "mp4" || String(s.url).toLowerCase().includes(".mp4")));
      if (mp4s.length > 0) {
        return mp4s.find(s => /1080|720|hd/i.test(String(s.url))) || mp4s[0];
      }
      return sources.find(s => s && s.url && !String(s.url).toLowerCase().includes(".m3u8")) || sources[0] || null;
    };

    // 1. Check Liquid-injected storeProductVideos by product ID (supports ALL uploaded videos per product!)
    if (sp && sp.id && CTX.storeProductVideos && Array.isArray(CTX.storeProductVideos[sp.id])) {
      const rawList = CTX.storeProductVideos[sp.id];
      const byMediaGroup = new Map();
      rawList.forEach((entry, idx) => {
        if (!entry) return;
        const gKey = entry.mediaId
          ? ("m:" + String(entry.mediaId))
          : (entry.externalId ? ("ext:" + entry.externalId) : (entry.poster ? ("p:" + extractImageIdentity(entry.poster)) : ("u:" + idx)));
        if (!byMediaGroup.has(gKey)) byMediaGroup.set(gKey, []);
        byMediaGroup.get(gKey).push(entry);
      });
      byMediaGroup.forEach(group => {
        const mp4Best = pickBestMp4(group.filter(x => x.type === "mp4"));
        const externalItem = group.find(x => x.type && x.type !== "mp4");
        if (mp4Best) {
          addVid(Object.assign({}, mp4Best));
        } else if (externalItem) {
          addVid(Object.assign({}, externalItem));
        } else if (group[0]) {
          addVid(Object.assign({}, group[0]));
        }
      });
    }

    // 2. Check sp.media array if present on product JSON (deduplicated by mediaId + video identity)
    if (sp && Array.isArray(sp.media)) {
      sp.media.forEach(m => {
        if (!m) return;
        if (m.media_type === "video" && Array.isArray(m.sources)) {
          const mp4Source = pickBestMp4(m.sources);
          if (mp4Source && mp4Source.url) {
            addVid({
              mediaId: m.id || null,
              type: "mp4",
              url: mp4Source.url,
              poster: (m.preview_image && (m.preview_image.src || m.preview_image)) || null
            });
          }
        } else if (m.media_type === "external_video" && m.external_id) {
          addVid({
            mediaId: m.id || null,
            type: m.host || "youtube",
            externalId: m.external_id,
            poster: (m.preview_image && (m.preview_image.src || m.preview_image)) || null
          });
        }
      });
    }

    // 3. Check product body_html for <video>, <source src="...mp4">, or <iframe> video embeds (deduplicated)
    if (bodyHtml) {
      const vidSrcRegex = /<(?:video|source)[^>]+src=["']([^"']+\.(?:mp4|webm|mov)(?:\?[^"']*)?)["'][^>]*>/gi;
      let vm;
      while ((vm = vidSrcRegex.exec(bodyHtml)) !== null) {
        if (vm[1]) addVid({ type: "mp4", url: vm[1], poster: null });
      }
      const directMp4Regex = /(https?:\/\/[^\s"'<>]+\.mp4(?:\?[^\s"'<>]*)?)/gi;
      while ((vm = directMp4Regex.exec(bodyHtml)) !== null) {
        if (vm[1]) addVid({ type: "mp4", url: vm[1], poster: null });
      }
      const iframeRegex = /<iframe[^>]+src=["']([^"']+)["'][^>]*>/gi;
      while ((vm = iframeRegex.exec(bodyHtml)) !== null) {
        const iUrl = vm[1] || "";
        if (iUrl.includes("youtube.com") || iUrl.includes("youtu.be") || iUrl.includes("vimeo.com") || iUrl.includes("cjdropshipping") || iUrl.includes(".mp4")) {
          addVid({ type: "iframe", url: iUrl, poster: null });
        }
      }
    }

    return videos;
  }

  function parseShopifyBodyHtml(bodyHtml) {
    if (!bodyHtml) return { bodyImages: [], cleanParagraphs: [] };
    const bodyImages = [];
    const imgRegex = /<img[^>]+src=["']([^"']+)["'][^>]*>/gi;
    let m;
    while ((m = imgRegex.exec(bodyHtml)) !== null) {
      if (m[1]) bodyImages.push(toHDShopifyUrl(m[1]));
    }
    const textOnly = bodyHtml
      .replace(/<style[\s\S]*?<\/style>/gi, "")
      .replace(/<script[\s\S]*?<\/script>/gi, "")
      .replace(/<br\s*\/?>/gi, "\n")
      .replace(/<\/(p|div|li|tr|h[1-6])>/gi, "\n")
      .replace(/<[^>]+>/g, " ")
      .replace(/&nbsp;/gi, " ")
      .replace(/&amp;/gi, "&");
    const cleanParagraphs = textOnly
      .split("\n")
      .map(line => line.replace(/\s+/g, " ").trim())
      .filter(line => line.length > 3 && !/^product\s*image:?$/i.test(line));
    return { bodyImages, cleanParagraphs };
  }

  function normalizeTitleKey(str) {
    return String(str || "")
      .toLowerCase()
      .replace(/[‘’`´]/g, "'")
      .replace(/[–—−]/g, "-")
      .replace(/[^a-z0-9]+/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  function extractImageIdentity(urlOrKey) {
    if (!urlOrKey) return "";
    const s = String(urlOrKey).trim().toLowerCase();
    const clean = s.split("?")[0].split("#")[0];
    const parts = clean.split("/");
    let fname = parts[parts.length - 1] || clean;
    // Strip file extension
    fname = fname.replace(/\.(jpg|jpeg|png|webp|gif|avif)$/i, "");
    // Strip Shopify size suffixes
    fname = fname.replace(/_(pico|icon|thumb|small|compact|medium|large|grande|original|master|\d+x\d*|\d*x\d+)$/i, "");
    // Strip Shopify duplicate-upload UUID suffixes (e.g. _a1b2c3d4-1234-5678-9abc-def012345678)
    fname = fname.replace(/[_-][0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i, "");
    // Strip trailing duplicate copy counters like _1, _2, -1, -2 when preceded by at least 5 base characters
    if (fname.length > 7) {
      fname = fname.replace(/[_-](\d{1,2}|copy)$/i, "");
    }
    return fname || clean;
  }

  function applyUniversalProductRule(targetProd, sp) {
    const rawImages = sp.images || [];
    const allGalleryHD = [];
    const trueHighResGallery = [];
    const imgDimsByKey = new Map();
    const seenGalleryKeys = new Set();

    rawImages.forEach(img => {
      const u = typeof img === "string" ? toHDShopifyUrl(img) : toHDShopifyUrl(img && (img.src || img.url));
      if (!u) return;
      const k = extractImageIdentity(u);
      const w = (img && typeof img === "object" && Number(img.width)) ? Number(img.width) : 0;
      const h = (img && typeof img === "object" && Number(img.height)) ? Number(img.height) : 0;
      if (k && (w > 0 || h > 0)) {
        imgDimsByKey.set(k, { w, h });
      }
      if (k && !seenGalleryKeys.has(k)) {
        seenGalleryKeys.add(k);
        allGalleryHD.push(u);
        if (w >= 480 || h >= 480) {
          trueHighResGallery.push(u);
        }
      }
    });

    const isKnownLowResUrl = (url) => {
      const k = extractImageIdentity(url);
      if (!k || !imgDimsByKey.has(k)) return false;
      const d = imgDimsByKey.get(k);
      return (d.w > 0 && d.w < 450) || (d.h > 0 && d.h < 450);
    };

    const bodyContent = sp.body_html || sp.description || "";
    const { bodyImages, cleanParagraphs } = parseShopifyBodyHtml(bodyContent);

    // Prefer a true HD (>=480px) photo as the cover image (never a tiny DSers/AliExpress swatch!)
    if (trueHighResGallery.length > 0) {
      targetProd.imgKey = trueHighResGallery[0];
    } else if (allGalleryHD.length > 0) {
      targetProd.imgKey = allGalleryHD[0];
    }
    if (sp.handle) {
      targetProd.handle = sp.handle;
    }

    const usedVariantImageKeys = new Set();
    if (Array.isArray(sp.variants) && sp.variants.length > 0) {
      const rawBuiltVariants = sp.variants.map((v, idx) => {
        const rawVarUrl = (v.featured_image && v.featured_image.src)
          ? toHDShopifyUrl(v.featured_image.src)
          : (targetProd.imgKey || allGalleryHD[0]);
        const vW = (v.featured_image && Number(v.featured_image.width)) ? Number(v.featured_image.width) : 0;
        const vH = (v.featured_image && Number(v.featured_image.height)) ? Number(v.featured_image.height) : 0;
        const varIsTinySwatch = (vW > 0 && vW < 450) || (vH > 0 && vH < 450) || isKnownLowResUrl(rawVarUrl);

        // If DSers/Alibaba attached a tiny (<450px) swatch to this variant, keep it ONLY for the small circular thumbnail
        // and display a crisp true HD (>=480px) gallery photo in the large main showcase!
        let displayHdUrl = rawVarUrl;
        if (varIsTinySwatch && trueHighResGallery.length > 0) {
          displayHdUrl = trueHighResGallery[idx % trueHighResGallery.length];
        }

        const parsedPrice = normalizeShopifyMoney(v.price);
        const parsedCompare = normalizeShopifyMoney(v.compare_at_price);
        return {
          id: v.id,
          title: v.title === "Default Title" ? "Standard" : (v.title || ("Option " + (idx + 1))),
          imgKey: displayHdUrl,
          thumbImg: rawVarUrl,
          filter: "none",
          available: v.available !== false,
          price: parsedPrice !== null ? parsedPrice : targetProd.price,
          compareAtPrice: (parsedCompare !== null && parsedPrice !== null && parsedCompare > parsedPrice + 0.005) ? parsedCompare : null
        };
      });

      // Keep ALL real Shopify variants selectable in dropdown (top gallery deduplicates identical photos automatically)
      rawBuiltVariants.forEach(vObj => {
        const vk = extractImageIdentity(getImg(vObj.thumbImg || vObj.imgKey) || vObj.thumbImg || vObj.imgKey);
        if (vk) usedVariantImageKeys.add(vk);
        const dispKey = extractImageIdentity(getImg(vObj.imgKey) || vObj.imgKey);
        if (dispKey) usedVariantImageKeys.add(dispKey);
      });

      targetProd.variants = rawBuiltVariants;
      targetProd.allCheckoutVariants = rawBuiltVariants;
      targetProd.colors = targetProd.variants.map(v => v.title).join(", ");
      if (targetProd.variants[0] && targetProd.variants[0].price) {
        targetProd.price = targetProd.variants[0].price;
        targetProd.compareAtPrice = targetProd.variants[0].compareAtPrice || null;
      }
    } else {
      const mainKey = extractImageIdentity(getImg(targetProd.imgKey) || targetProd.imgKey);
      if (mainKey) usedVariantImageKeys.add(mainKey);
    }

    // "More Photos" strictly uses ONLY Shopify Product Media (sp.images), NEVER description body_html junk images!
    const combinedMore = [];
    const seenMoreKeys = new Set(usedVariantImageKeys);
    allGalleryHD.forEach(u => {
      if (!u) return;
      const k = extractImageIdentity(getImg(u) || u);
      if (k && !seenMoreKeys.has(k)) {
        seenMoreKeys.add(k);
        combinedMore.push(u);
      }
    });
    targetProd.morePhotos = combinedMore;

    const extractedVids = extractProductVideos(sp, bodyContent);
    if (extractedVids.length > 0) {
      targetProd.videos = extractedVids;
    } else if (!targetProd.videos) {
      targetProd.videos = [];
    }

    if (cleanParagraphs.length > 0) {
      targetProd.rawSpecLines = cleanParagraphs;
      if (cleanParagraphs[0].length > 25) {
        targetProd.desc = cleanParagraphs[0];
      }
    }
  }

  function mapCollectionIdentifierToKey(handle, title) {
    const h = String(handle || "").toLowerCase().trim();
    const t = String(title || "").toLowerCase().trim();
    if (
      h.includes("tech-hub") || h.includes("techhub") || h.includes("gadget") || h.includes("electronic") ||
      h.includes("mobile-accessor") || h.includes("gps") || h.includes("tracker") ||
      h.includes("projector") || h.includes("audio") || h.includes("speaker") || h.includes("camera") ||
      t.includes("tech hub") || t.includes("techhub") || t.includes("gadget") || t.includes("electronic") ||
      t.includes("mobile accessor") || t.includes("gps") || t.includes("tracker") ||
      t.includes("projector") || t.includes("audio") || t.includes("speaker") || t.includes("camera")
    ) {
      return "techhub";
    }
    // Ignore catch-all / generic store-wide collections so they never override specific collections
    if (
      h === "frontpage" ||
      h === "all" ||
      h === "all-products" ||
      h === "home" ||
      h === "homepage" ||
      h === "watches" ||
      h === "wristwatches" ||
      h === "wrist-watches" ||
      h === "chronos-mech-watches" ||
      h === "gearorbit-timepieces" ||
      t === "home page" ||
      t === "all products" ||
      t === "catalog" ||
      t === "watches" ||
      t === "wristwatches" ||
      t === "wrist watches" ||
      t === "gearorbit timepieces" ||
      t === "chronos mech-watches"
    ) {
      return null;
    }
    for (const [k, meta] of Object.entries(COLLECTIONS_META)) {
      if (meta.handles.includes(h) || meta.title.toLowerCase() === t) {
        return k;
      }
    }
    const combined = (h + " " + t).replace(/[‘’`´]/g, "'");
    if (combined.includes("classic") || combined.includes("heritage")) return "classic";
    if (combined.includes("couple") || combined.includes("gift")) return "couple";
    if (combined.includes("women") || combined.includes("ladies") || combined.includes("girl") || combined.includes("female") || combined.includes("novaelegance")) return "women";
    if (combined.includes("smart")) return "smarttech";
    if (combined.includes("sport") || combined.includes("active")) return "sport";
    if (combined.includes("luxe") || combined.includes("luxury")) return "luxe";
    if (/\bmen\b|\bmens\b|\bmen's\b/.test(combined)) return "men";
    return null;
  }

  // Strictly stores ACTUAL Shopify Collection memberships (from Liquid collections & /collections/<handle>/products.json)
  // NEVER pollutes this map with CJdropshipping's generic product_type!
  const colMembershipMap = {
    byId: new Map(),
    byHandle: new Map(),
    byNormTitle: new Map()
  };

  const techSubColById = new Map();
  function detectTechSubKeyFromCollection(handle, title) {
    const s = (String(handle || "") + " " + String(title || "")).toLowerCase();
    if (/mobile|phone|charger|cable|accessor/i.test(s) && !/watch/i.test(s)) return "mobile";
    if (/gps|tracker|locator|smart[- ]?tag/i.test(s)) return "gps";
    if (/projector|audio|speaker|headphone|earbud/i.test(s)) return "audio";
    if (/smart[- ]?gadget|camera|gimbal/i.test(s)) return "gadgets";
    return null;
  }
  function registerTechSubMembership(subKey, prodId) {
    if (subKey && prodId !== undefined && prodId !== null) {
      techSubColById.set(String(prodId), subKey);
    }
  }

  function registerCollectionMembership(colKey, prodId, prodHandle, prodTitle) {
    if (!colKey || !COLLECTIONS_META[colKey]) return;
    if (prodId !== undefined && prodId !== null && prodId !== "") {
      const idStr = String(prodId);
      const list = colMembershipMap.byId.get(idStr) || [];
      if (!list.includes(colKey)) list.push(colKey);
      colMembershipMap.byId.set(idStr, list);
    }
    if (prodHandle) {
      const hStr = String(prodHandle).toLowerCase().trim();
      if (hStr) {
        const list = colMembershipMap.byHandle.get(hStr) || [];
        if (!list.includes(colKey)) list.push(colKey);
        colMembershipMap.byHandle.set(hStr, list);
      }
    }
    if (prodTitle) {
      const tStr = normalizeTitleKey(prodTitle);
      if (tStr) {
        const list = colMembershipMap.byNormTitle.get(tStr) || [];
        if (!list.includes(colKey)) list.push(colKey);
        colMembershipMap.byNormTitle.set(tStr, list);
      }
    }
  }

  function findTemplateMatch(sp) {
    if (!sp || !(sp.title || sp.name)) return null;
    const rawTitle = sp.title || sp.name;
    const normSp = normalizeTitleKey(rawTitle);

    // 1. Exact normalized title match only (prevents distinct CJdropshipping products with similar prefixes from colliding)
    let exact = FALLBACK_PRODUCTS.find(lp => normalizeTitleKey(lp.name) === normSp);
    if (exact) return exact;

    // 2. Specific disambiguation rules for known renamed original catalog items
    if (
      normSp.includes("men wrist watch set business fashion two piece box") ||
      normSp.includes("square black gold watch")
    ) {
      return FALLBACK_PRODUCTS.find(lp => lp.id === 609) || null;
    }
    if (
      normSp.includes("foreign trade gift box") ||
      normSp.includes("cross border men s watch")
    ) {
      return FALLBACK_PRODUCTS.find(lp => lp.id === 402) || null;
    }
    if (normSp.includes("olevs luxury watch elegant gifts")) {
      return FALLBACK_PRODUCTS.find(lp => lp.id === 501) || null;
    }
    if (normSp.includes("hollow") && normSp.includes("automatic mechanical watch")) {
      return FALLBACK_PRODUCTS.find(lp => lp.id === 207) || null;
    }
    if (normSp.includes("popular watch") && normSp.includes("bracelet")) {
      return FALLBACK_PRODUCTS.find(lp => lp.id === 701) || null;
    }
    if (normSp.includes("popular watch") && normSp.includes("roman dial")) {
      return FALLBACK_PRODUCTS.find(lp => lp.id === 702) || null;
    }
    if (normSp.includes("multifunctional waterproof mens business watch")) {
      return FALLBACK_PRODUCTS.find(lp => lp.id === 203) || null;
    }
    if (normSp.includes("multifunctional mens watch with a large dial")) {
      return FALLBACK_PRODUCTS.find(lp => lp.id === 205) || null;
    }
    if (normSp.includes("gift card") || normSp.includes("e gift") || normSp.includes("gift voucher")) {
      return FALLBACK_PRODUCTS.find(lp => lp.id === 405) || null;
    }
    return null;
  }

  function isMechanicalOrAnalogNonSmart(sp) {
    const titleNorm = normalizeTitleKey(sp ? (sp.title || sp.name || "") : "");
    const hasSmartWord = (
      titleNorm.includes("smartwatch") ||
      titleNorm.includes("smart watch") ||
      titleNorm.includes("amoled") ||
      titleNorm.includes("bluetooth") ||
      titleNorm.includes("bt call") ||
      titleNorm.includes("blood glucose") ||
      titleNorm.includes("fitness tracker") ||
      titleNorm.includes("heart rate") ||
      titleNorm.includes("v69") ||
      titleNorm.includes("max18")
    );
    if (hasSmartWord) return false;
    if (
      titleNorm.includes("mechanical") ||
      titleNorm.includes("quartz") ||
      titleNorm.includes("tourbillon") ||
      titleNorm.includes("roman") ||
      titleNorm.includes("pocket watch")
    ) {
      return true;
    }
    return false;
  }

  function isTrueSmartwatch(sp, matchedTemplate) {
    if (isMechanicalOrAnalogNonSmart(sp)) return false;
    const titleNorm = normalizeTitleKey(sp ? (sp.title || sp.name || "") : "");
    if (
      titleNorm.includes("smartwatch") ||
      titleNorm.includes("smart watch") ||
      titleNorm.includes("amoled") ||
      titleNorm.includes("bluetooth") ||
      titleNorm.includes("bt call") ||
      titleNorm.includes("blood glucose") ||
      titleNorm.includes("fitness") ||
      titleNorm.includes("heart rate") ||
      titleNorm.includes("v69") ||
      titleNorm.includes("max18")
    ) {
      return true;
    }
    if (matchedTemplate && matchedTemplate.collection === "smarttech") {
      return true;
    }
    return false;
  }

  function isWatchItemTitle(sp) {
    if (!sp) return false;
    const rawTitle = String(sp.title || sp.name || "").toLowerCase();
    const isWatchAccessory = /\b(watch\s+charger|watch\s+stand|watch\s+dock|charging\s+cable|charging\s+pad)\b/i.test(rawTitle);
    if (isWatchAccessory) return false;
    return /\b(watch|watches|timepiece|timepieces|smartwatch|smart\s*watch|chronograph|quartz\s*watch|mechanical\s*watch|pocket\s*watch|fitness\s*band|smart\s*band)\b/i.test(rawTitle);
  }

  function isTechHubShopifyProduct(sp) {
    if (!sp) return false;
    if (isWatchItemTitle(sp)) return false;

    const rawType = String(sp.product_type || sp.type || "").toLowerCase().trim();
    const rawTags = Array.isArray(sp.tags)
      ? sp.tags.map(t => String(t).toLowerCase().trim())
      : String(sp.tags || "").toLowerCase().split(",").map(t => t.trim()).filter(Boolean);

    // STRICT explicit Tech Hub tags ONLY (never generic CJdropshipping tags like "electronics" or "gadget"!)
    const explicitTechTags = new Set(["tech-hub", "techhub", "gearorbit-tech-hub"]);
    if (rawTags.some(t => explicitTechTags.has(t))) {
      return true;
    }

    // Explicit Product Type: "GearOrbit Tech Hub" or "Tech Hub"
    if (rawType && /^(gearorbit\s+)?tech[\s-]*hub$/i.test(rawType)) {
      return true;
    }

    return false;
  }

  function getTechHubSubcategory(prod) {
    if (prod && prod.techSubCol && ["mobile", "gps", "audio", "gadgets"].includes(prod.techSubCol)) {
      return prod.techSubCol;
    }
    const txt = (
      String(prod.name || "") + " " +
      String(prod.category || "") + " " +
      (Array.isArray(prod.tags) ? prod.tags.join(" ") : String(prod.tags || ""))
    ).toLowerCase();
    if (/\b(gps|tracker|locator|anti-loss|anti-lost|smart\s*tag|airtag|find\s*my|car\s*tracker|bike\s*tracker)\b/i.test(txt)) {
      return "gps";
    }
    if (/\b(projector|home\s*theater|speaker|soundbar|bluetooth\s*speaker|earbud|airpod|headphone|earphone|neckband|audio|microphone|mic)\b/i.test(txt)) {
      return "audio";
    }
    if (/\b(mobile|phone|charger|charging|cable|usb-?c|power\s*bank|powerbank|magsafe|case|cover|holder|stand|adapter|selfie|tripod|screen\s*protector)\b/i.test(txt)) {
      return "mobile";
    }
    return "gadgets";
  }

  function resolveProductCollections(sp, matchedTemplate) {
    const titleNorm = normalizeTitleKey(sp ? (sp.title || sp.name || "") : "");
    const typeNorm = normalizeTitleKey(sp ? (sp.product_type || sp.type || "") : "");
    if (
      (sp && (sp.gift_card || sp.isGiftCard)) ||
      titleNorm.includes("gift card") ||
      titleNorm.includes("e gift") ||
      titleNorm.includes("gift voucher") ||
      typeNorm.includes("gift card")
    ) {
      return { primary: "couple", all: ["couple"] };
    }

    // Known specific override: GearOrbit Men's Business Mechanical Watches -> Classic Timepieces
    if (titleNorm.includes("business mechanical watch")) {
      return { primary: "classic", all: ["classic"] };
    }

    // 1. Check ACTUAL Shopify Collection membership (set when user selects a Collection in CJdropshipping or Shopify Admin!)
    let memberKeys = [];
    if (sp) {
      const sid = sp.id || sp.shopifyId;
      if (sid && colMembershipMap.byId.has(String(sid))) {
        memberKeys = memberKeys.concat(colMembershipMap.byId.get(String(sid)));
      }
      if (sp.handle && colMembershipMap.byHandle.has(String(sp.handle).toLowerCase().trim())) {
        memberKeys = memberKeys.concat(colMembershipMap.byHandle.get(String(sp.handle).toLowerCase().trim()));
      }
      if (titleNorm && colMembershipMap.byNormTitle.has(titleNorm)) {
        memberKeys = memberKeys.concat(colMembershipMap.byNormTitle.get(titleNorm));
      }
    }
    memberKeys = Array.from(new Set(memberKeys));

    // If product is in multiple collections and an automated tag rule added "smarttech" to a mechanical/quartz watch, remove false "smarttech":
    if (memberKeys.includes("smarttech") && isMechanicalOrAnalogNonSmart(sp) && memberKeys.length > 1) {
      memberKeys = memberKeys.filter(k => k !== "smarttech");
    }

    // Strict separation: Tech Hub electronics NEVER mix into watch collections, and Watches NEVER enter Tech Hub
    if (!isWatchItemTitle(sp) && (memberKeys.includes("techhub") || isTechHubShopifyProduct(sp))) {
      return { primary: "techhub", all: ["techhub"] };
    }
    if (memberKeys.includes("techhub") && isWatchItemTitle(sp)) {
      memberKeys = memberKeys.filter(k => k !== "techhub");
    }

    // If the product belongs to EXACTLY ONE Shopify collection in Admin/CJdropshipping, 100% honor that exact collection!
    if (memberKeys.length === 1) {
      if (memberKeys[0] === "smarttech" && titleNorm.includes("mechanical") && !titleNorm.includes("smart")) {
        return { primary: "classic", all: ["classic"] };
      }
      return { primary: memberKeys[0], all: memberKeys };
    }

    // If the product belongs to MULTIPLE Shopify collections (e.g., an automated broad collection + the specific collection the user selected in CJdropshipping):
    if (memberKeys.length > 1) {
      const specificityOrder = ["classic", "couple", "women", "smarttech", "sport", "luxe", "men"];
      for (const specKey of specificityOrder) {
        if (memberKeys.includes(specKey)) {
          return { primary: specKey, all: memberKeys };
        }
      }
      return { primary: memberKeys[0], all: memberKeys };
    }

    // 2. ONLY if the product is NOT in any Shopify Collection yet (memberKeys.length === 0):
    // Check explicit Shopify Product Type if user typed one of the 7 collection names
    const pType = String((sp && (sp.product_type || sp.type)) || "").trim();
    const explicitTypeKey = pType ? mapCollectionIdentifierToKey(pType, pType) : null;
    if (explicitTypeKey) {
      if (explicitTypeKey === "smarttech" && isMechanicalOrAnalogNonSmart(sp)) {
        // Do not place mechanical watch in smarttech
      } else {
        return { primary: explicitTypeKey, all: [explicitTypeKey] };
      }
    }

    // 3. Check exact fallback template match
    if (matchedTemplate && matchedTemplate.collection) {
      return { primary: matchedTemplate.collection, all: [matchedTemplate.collection] };
    }

    // 4. Fallback title classification for completely unassigned products
    if (isTrueSmartwatch(sp, matchedTemplate)) {
      return { primary: "smarttech", all: ["smarttech"] };
    }
    if (
      titleNorm.includes("women") ||
      titleNorm.includes("ladies") ||
      titleNorm.includes("for girls") ||
      titleNorm.includes("girl watch") ||
      titleNorm.includes("frauen") ||
      titleNorm.includes("femme") ||
      titleNorm.includes("leaf bracelet")
    ) {
      return { primary: "women", all: ["women"] };
    }
    if (
      titleNorm.includes("couple") ||
      titleNorm.includes("pocket watch") ||
      titleNorm.includes("gift box") ||
      titleNorm.includes("suit gift") ||
      titleNorm.includes("wallet sunglasses")
    ) {
      return { primary: "couple", all: ["couple"] };
    }
    if (
      titleNorm.includes("military") ||
      titleNorm.includes("army") ||
      titleNorm.includes("tactical") ||
      titleNorm.includes("sport")
    ) {
      return { primary: "sport", all: ["sport"] };
    }
    if (
      titleNorm.includes("classic") ||
      titleNorm.includes("roman") ||
      titleNorm.includes("heritage") ||
      titleNorm.includes("business mechanical") ||
      titleNorm.includes("automatic multi function mechanical")
    ) {
      return { primary: "classic", all: ["classic"] };
    }
    if (
      titleNorm.includes("luxe") ||
      titleNorm.includes("skeleton") ||
      titleNorm.includes("hollow out") ||
      titleNorm.includes("retro design") ||
      titleNorm.includes("multifunctional")
    ) {
      return { primary: "luxe", all: ["luxe"] };
    }
    return { primary: "men", all: ["men"] };
  }

  function classifyProductCollection(sp, matchedTemplate) {
    return resolveProductCollections(sp, matchedTemplate).primary;
  }

  // Track existing product IDs (the initial 79 products already in the store) so existing products are NEVER modified,
  // while all FUTURE products (80th+ product or any product with ID > baselineMaxId) automatically get:
  // 1) "GearOrbit " prepended to the start of the title
  // 2) Default category set to "Watches in Jewellery"
  // 3) All available tags selected and saved
  const existingProductIdSet = new Set();
  let firstFutureShopifyId = 0;
  let firstFutureTimestamp = 0;

  function calibrateExistingVsFutureProducts(rawProductsList) {
    if (!Array.isArray(rawProductsList) || rawProductsList.length === 0) return;
    const uniqueById = new Map();
    rawProductsList.forEach(sp => {
      if (sp && sp.id) {
        uniqueById.set(String(sp.id), sp);
      }
    });
    const sortedOldestFirst = Array.from(uniqueById.values()).sort((a, b) => {
      const tA = a.created_at ? Date.parse(a.created_at) : 0;
      const tB = b.created_at ? Date.parse(b.created_at) : 0;
      if (tA && tB && tA !== tB) return tA - tB;
      return Number(a.id || 0) - Number(b.id || 0);
    });

    // Anchor on "Smartwatches For Seniors That Can Accept SIM Cards" (the first newly imported test product)
    // OR any product created after the initial catalog batch
    let anchorIdx = sortedOldestFirst.findIndex(sp =>
      normalizeTitleKey(sp.title || sp.name || "").includes("smartwatches for seniors")
    );

    if (anchorIdx >= 0) {
      const anchorProd = sortedOldestFirst[anchorIdx];
      firstFutureShopifyId = Number(anchorProd.id || 0);
      firstFutureTimestamp = anchorProd.created_at ? Date.parse(anchorProd.created_at) : 0;
      for (let i = 0; i < anchorIdx; i++) {
        if (sortedOldestFirst[i] && sortedOldestFirst[i].id) {
          existingProductIdSet.add(String(sortedOldestFirst[i].id));
        }
      }
      try {
        if (firstFutureShopifyId > 0) {
          localStorage.setItem("gearorbit_first_future_id", String(firstFutureShopifyId));
        }
      } catch (e) {}
    } else {
      try {
        const savedFutureId = Number(localStorage.getItem("gearorbit_first_future_id") || "0");
        if (savedFutureId > 0) {
          firstFutureShopifyId = savedFutureId;
        }
      } catch (e) {}
      // Also check if any product at the end of sortedOldestFirst was created more than 2 hours after the previous catalog batch
      if (!firstFutureShopifyId && sortedOldestFirst.length > 10) {
        for (let i = 0; i < sortedOldestFirst.length; i++) {
          const item = sortedOldestFirst[i];
          if (i < sortedOldestFirst.length - 1) {
            existingProductIdSet.add(String(item.id));
          }
        }
      }
    }
  }

  function isFutureStoreProduct(sp, matchedTemplate) {
    if (matchedTemplate) return false;
    if (!sp) return false;
    const rawT = normalizeTitleKey(sp.title || sp.name || "");
    if (rawT.includes("smartwatches for seniors")) {
      return true;
    }
    const sid = Number(sp.id || sp.shopifyId || 0);
    if (firstFutureShopifyId > 0 && sid >= firstFutureShopifyId) {
      return true;
    }
    if (firstFutureTimestamp > 0 && sp.created_at) {
      const createdMs = Date.parse(sp.created_at);
      if (createdMs && createdMs >= firstFutureTimestamp) {
        return true;
      }
    }
    if (sid && existingProductIdSet.size > 0 && !existingProductIdSet.has(String(sid))) {
      return true;
    }
    return false;
  }

  function formatFutureProductTitle(rawTitle, isFuture) {
    const clean = String(rawTitle || "").trim();
    if (!isFuture || !clean) return clean;
    if (/^gear\s*orbit\b/i.test(clean)) {
      return clean.replace(/^gear\s*orbit\s*[-–—:]?\s*/i, "GearOrbit ");
    }
    return "GearOrbit " + clean;
  }

  function collectAllAvailableProductTags(sp, colKey, isFuture) {
    const rawTags = [];
    if (sp && Array.isArray(sp.tags)) {
      sp.tags.forEach(t => { if (t) rawTags.push(String(t).trim()); });
    } else if (sp && typeof sp.tags === "string" && sp.tags.trim()) {
      sp.tags.split(",").forEach(t => { if (t.trim()) rawTags.push(t.trim()); });
    }
    if (!isFuture) {
      return Array.from(new Set(rawTags.filter(Boolean)));
    }
    // For future products: select & save ALL available tags from the product + standard store watch tags
    const colMeta = COLLECTIONS_META[colKey] || COLLECTIONS_META.smarttech;
    const defaultStoreTags = [
      "GearOrbit",
      "Watches in Jewellery",
      "Watches",
      "Jewellery & Watches",
      colMeta.title
    ];
    const allSelectedTags = Array.from(new Set([...rawTags, ...defaultStoreTags].filter(Boolean)));
    try {
      const sid = sp && (sp.id || sp.shopifyId);
      if (sid) {
        const savedMap = JSON.parse(localStorage.getItem("gearorbit_saved_future_products") || "{}");
        savedMap[String(sid)] = {
          brandPrefix: "GearOrbit",
          category: "Watches in Jewellery",
          selectedTags: allSelectedTags,
          savedAt: new Date().toISOString()
        };
        localStorage.setItem("gearorbit_saved_future_products", JSON.stringify(savedMap));
      }
    } catch (e) {}
    return allSelectedTags;
  }

  function buildProductFromShopify(sp) {
    if (!sp || !(sp.title || sp.name)) return null;
    const rawTitle = sp.title || sp.name;
    // Skip non-watch items AND keep Gift Cards strictly in standalone GIFTORA_CARD (never in any watch collection!)
    const normT = normalizeTitleKey(rawTitle);
    const normType = normalizeTitleKey(sp.product_type || sp.type || "");
    if (sp.gift_card || normT.includes("gift card") || normT.includes("e gift") || normT.includes("gift voucher") || normType.includes("gift card")) {
      if (!GIFTORA_CARD.variants[0].id || (Array.isArray(sp.variants) && sp.variants.length >= GIFTORA_CARD.variants.length)) {
        ingestGiftoraProductFromShopify(sp);
      }
      return null;
    }
    // Non-watch electronics now route cleanly into GearOrbit Tech Hub (techhub)

    const matchedTemplate = findTemplateMatch(sp);
    const colInfo = resolveProductCollections(sp, matchedTemplate);
    const colKey = colInfo.primary;

    // Determine whether this is an existing store product (keep untouched) or a FUTURE product (apply GearOrbit prefix, Watches in Jewellery category, and select all tags)
    const isFuture = isFutureStoreProduct(sp, matchedTemplate);
    const finalName = formatFutureProductTitle(rawTitle, isFuture);
    const isTechProd = colKey === "techhub";
    const defaultCategory = isTechProd ? ((sp.product_type || sp.type) || "Electronics") : (isFuture ? "Watches in Jewellery" : ((sp.product_type || sp.type) || "Watches"));
    const selectedTags = collectAllAvailableProductTags(sp, colKey, isFuture);

    let basePrice = matchedTemplate ? matchedTemplate.price : 999.00;
    let baseCompareAt = null;
    if (sp.variants && sp.variants[0] && sp.variants[0].price !== undefined) {
      const p0 = normalizeShopifyMoney(sp.variants[0].price);
      if (p0 !== null) basePrice = p0;
      const c0 = normalizeShopifyMoney(sp.variants[0].compare_at_price);
      if (c0 !== null && c0 > basePrice + 0.005) baseCompareAt = c0;
    } else if (sp.price !== undefined) {
      const pSp = normalizeShopifyMoney(sp.price);
      if (pSp !== null) basePrice = pSp;
      const cSp = normalizeShopifyMoney(sp.compare_at_price);
      if (cSp !== null && cSp > basePrice + 0.005) baseCompareAt = cSp;
    }

    const prodObj = {
      id: matchedTemplate ? matchedTemplate.id : (sp.id || (900 + PRODUCTS.length)),
      templateId: matchedTemplate ? matchedTemplate.id : null,
      shopifyId: sp.id || null,
      handle: sp.handle || (matchedTemplate ? matchedTemplate.handle : "") || "",
      collection: colKey,
      collections: colInfo.all,
      techSubCol: (sp && sp.id && techSubColById.has(String(sp.id))) ? techSubColById.get(String(sp.id)) : null,
      isGiftCard: Boolean((sp && sp.gift_card) || (matchedTemplate && matchedTemplate.isGiftCard) || normT.includes("gift card") || normT.includes("e gift")),
      isFutureProduct: isFuture,
      category: defaultCategory,
      tags: selectedTags,
      rawOriginalTitle: rawTitle,
      name: finalName,
      price: basePrice,
      compareAtPrice: baseCompareAt,
      imgKey: matchedTemplate ? matchedTemplate.imgKey : "st_1",
      display: matchedTemplate ? matchedTemplate.display : (isTechProd ? "High-Grade Electronic Build & Quality Tested" : "HD Precision Dial & Hardened Crystal"),
      band: matchedTemplate ? matchedTemplate.band : (isTechProd ? "Compact Durable Design" : "Premium Comfort Strap"),
      connectivity: matchedTemplate ? matchedTemplate.connectivity : (isTechProd ? "Universal Plug & Play Compatibility" : "Precision Movement"),
      sensors: matchedTemplate ? matchedTemplate.sensors : (isTechProd ? "Quality Inspected • Pan-India Insured Delivery" : "Water-Resistant & Shock-Protected"),
      colors: matchedTemplate ? matchedTemplate.colors : "Standard Finish",
      morePhotos: matchedTemplate && matchedTemplate.morePhotos ? [...matchedTemplate.morePhotos] : [],
      desc: matchedTemplate ? matchedTemplate.desc : (finalName + " — crafted for timeless style with insured pan-India delivery.")
    };

    applyUniversalProductRule(prodObj, sp);
    return prodObj;
  }

  function deduplicateCatalog(productList) {
    const result = [];
    const seenShopifyIds = new Set();
    const seenHandles = new Set();
    const seenNormTitles = new Set();
    const seenTemplateIds = new Set();

    for (const item of productList) {
      if (!item || !item.name) continue;
      const tpl = findTemplateMatch(item);
      // Re-resolve collection using latest colMembershipMap so any collection fetched from Shopify Admin is honored
      const resolvedCol = resolveProductCollections(item, tpl);
      item.collection = resolvedCol.primary;
      item.collections = resolvedCol.all;

      if (item.shopifyId) {
        const sid = String(item.shopifyId);
        if (seenShopifyIds.has(sid)) continue;
      }
      if (item.handle) {
        const h = String(item.handle).toLowerCase().trim();
        if (h && seenHandles.has(h)) continue;
      }

      const normTitle = normalizeTitleKey(item.name);
      if (normTitle && seenNormTitles.has(normTitle)) continue;

      const effectiveTemplateId = item.templateId || (tpl ? tpl.id : null);
      if (effectiveTemplateId && !item.shopifyId) {
        if (seenTemplateIds.has(effectiveTemplateId)) continue;
        seenTemplateIds.add(effectiveTemplateId);
      }

      if (item.shopifyId) seenShopifyIds.add(String(item.shopifyId));
      if (item.handle) seenHandles.add(String(item.handle).toLowerCase().trim());
      if (normTitle) seenNormTitles.add(normTitle);

      result.push(item);
    }
    return result;
  }

  function syncProductObject(sp) {
    if (!sp || !(sp.title || sp.name)) return null;
    const built = buildProductFromShopify(sp);
    if (!built) return null;
    const existingIdx = PRODUCTS.findIndex(lp =>
      (sp.id && lp.shopifyId === sp.id) ||
      (sp.handle && lp.handle && lp.handle === sp.handle) ||
      normalizeTitleKey(lp.name) === normalizeTitleKey(built.name)
    );
    if (existingIdx >= 0) {
      PRODUCTS[existingIdx] = built;
      PRODUCTS = deduplicateCatalog(PRODUCTS);
      return built;
    } else {
      PRODUCTS.push(built);
      PRODUCTS = deduplicateCatalog(PRODUCTS);
      return built;
    }
  }

  // Register any Liquid-injected collection memberships right away (strictly from actual Shopify collections)
  if (Array.isArray(CTX.storeCollections)) {
    CTX.storeCollections.forEach(sc => {
      if (!sc) return;
      const colKey = mapCollectionIdentifierToKey(sc.handle, sc.title);
      if (colKey && Array.isArray(sc.items)) {
        sc.items.forEach(item => {
          if (!item) return;
          registerCollectionMembership(colKey, item.id, item.handle, item.title);
        });
      }
    });
  }
  if (CTX.collectionHandle && Array.isArray(CTX.collectionProductsJson)) {
    const activeColKey = mapCollectionIdentifierToKey(CTX.collectionHandle, CTX.collectionHandle);
    if (activeColKey) {
      CTX.collectionProductsJson.forEach(p => {
        if (p) registerCollectionMembership(activeColKey, p.id, p.handle, p.title);
      });
    }
  }

  const PRESETS = {
    ivory: {
      homeBg: "#F6F3EC",
      homeCard: "#EFECE6",
      homeText: "#181715",
      pageBg: "#F6F3EC",
      cardBg: "#EFECE6",
      text: "#181715",
      accent: "#C5A059",
      btnBorder: "none",
      bannerTitle: "#D4AF37",
      statColor: "#C5A059",
      arrowBg: "#181715",
      arrowText: "#D4AF37"
    },
    hybrid: {
      homeBg: "#0F0F12",
      homeCard: "#18181C",
      homeText: "#F5F3EF",
      pageBg: "#F6F3EC",
      cardBg: "#EFECE6",
      text: "#181715",
      accent: "#C5A059",
      btnBorder: "none",
      bannerTitle: "#D4AF37",
      statColor: "#D4AF37",
      arrowBg: "#181715",
      arrowText: "#D4AF37"
    },
    obsidian: {
      homeBg: "#0F0F12",
      homeCard: "#18181C",
      homeText: "#F5F3EF",
      pageBg: "#0F0F12",
      cardBg: "#18181C",
      text: "#F5F3EF",
      accent: "#C5A059",
      btnBorder: "none",
      bannerTitle: "#D4AF37",
      statColor: "#D4AF37",
      arrowBg: "#27272A",
      arrowText: "#D4AF37"
    }
  };

  let initialPage = "home";
  let initialPolicyKey = "terms";
  if (CTX.template === "collection" || CTX.template === "list-collections") {
    initialPage = "collection";
  } else if (CTX.template === "product") {
    const pHandleNorm = String(CTX.productHandle || "").toLowerCase();
    if (pHandleNorm.includes("gift-card") || pHandleNorm.includes("e-gift") || (CTX.productJson && CTX.productJson.gift_card)) {
      ingestGiftoraProductFromShopify(CTX.productJson);
      initialPage = "giftcard";
    } else {
      initialPage = "product";
    }
  } else if (CTX.template === "page") {
    initialPage = "page";
    if (CTX.pageHandle) {
      initialPolicyKey = resolvePolicyKey(CTX.pageHandle);
    }
  }

  let initialCol = "smarttech";
  if (CTX.collectionHandle) {
    const mappedCol = mapCollectionIdentifierToKey(CTX.collectionHandle, CTX.collectionHandle);
    if (mappedCol) {
      initialCol = mappedCol;
    }
  }

  // Sync current page product right away if on a product page
  let initialProdId = 102;
  if (CTX.productJson) {
    const syncedNow = syncProductObject(CTX.productJson);
    if (syncedNow) {
      initialProdId = syncedNow.id;
      initialCol = syncedNow.collection;
    }
  }

  // Also check URL query parameters (?view=collection&col=...&product=...) for deep-linking & refresh persistence
  let pendingUrlProductId = null;
  try {
    const urlParams = new URLSearchParams(window.location.search);
    const qView = urlParams.get("view");
    const qCol = urlParams.get("col");
    const qProd = urlParams.get("product");
    if (qCol && COLLECTIONS_META[qCol]) {
      initialCol = qCol;
    }
    if (qProd) {
      const parsedId = parseInt(qProd, 10);
      if (!isNaN(parsedId)) {
        pendingUrlProductId = parsedId;
        initialProdId = parsedId;
      }
    }
    const qPolicy = urlParams.get("policy");
    if (qPolicy) {
      initialPolicyKey = resolvePolicyKey(qPolicy);
    }
    if (qView === "techhub" || (initialPage === "collection" && initialCol === "techhub")) {
      initialPage = (qView === "techhub" && CTX.template === "index") ? "home" : "techhub";
      initialCol = "techhub";
    } else if (qView === "home" || qView === "collection" || qView === "product" || qView === "page" || qView === "giftcard") {
      initialPage = qView;
    }
  } catch (e) {}

  let state = {
    page: initialPage,
    isTechHubSession: (initialPage === "techhub" || initialCol === "techhub"),
    preset: "hybrid",
    activeCollection: initialCol,
    activeProductId: initialProdId,
    activePolicyKey: initialPolicyKey,
    activeVariantIdx: 0,
    activeGalleryIdx: 0,
    activeVideoIdx: 0,
    pageBg: CTX.pageBg || "#F6F3EC",
    cardBg: CTX.cardBg || "#EFECE6",
    accent: CTX.accentColor || "#C5A059",
    filter: "all",
    techSubFilter: "all",
    techPriceFilter: "all",
    techSort: "featured",
    sort: "featured",
    qty: 1,
    cartCount: (typeof CTX.cartCount === "number") ? CTX.cartCount : 0,
    allSpecsExpanded: false
  };

  let liveCatalogSynced = false;

  const CATALOG_CACHE_KEY = "gearorbit_v57_catalog_cache";
  const CATALOG_CACHE_TTL_MS = 5 * 60 * 1000;

  function tryHydrateCatalogFromSessionCache() {
    try {
      const raw = sessionStorage.getItem(CATALOG_CACHE_KEY);
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.products) || parsed.products.length < 5) return false;
      if (Date.now() - (parsed.ts || 0) > CATALOG_CACHE_TTL_MS) return false;
      PRODUCTS = deduplicateCatalog(parsed.products);
      liveCatalogSynced = true;
      Object.keys(COLLECTIONS_META).forEach(k => {
        const cnt = PRODUCTS.filter(p => p.collection === k && !window.GEARORBIT_PRODUCT_FILTER.isExcluded(p)).length;
        const el = document.getElementById("count-col-" + k);
        if (el) el.textContent = "View All " + cnt + " Products";
      });
      renderHomeAndRelatedSliders();
      if (state.page === "collection") renderCollectionView();
      if (state.page === "techhub") renderTechHubView();
      return true;
    } catch (e) {
      return false;
    }
  }

  function saveCatalogToSessionCache(catalogList) {
    try {
      if (!Array.isArray(catalogList) || catalogList.length < 5) return;
      sessionStorage.setItem(CATALOG_CACHE_KEY, JSON.stringify({
        ts: Date.now(),
        products: catalogList
      }));
    } catch (e) {}
  }

  async function trySyncLiveShopifyProducts() {
    tryHydrateCatalogFromSessionCache();
    try {
      const rawLiveProducts = [];
      const pushRawProduct = (sp) => {
        if (sp && (sp.title || sp.name)) rawLiveProducts.push(sp);
      };

      // 1. Register collection memberships & banner images from Liquid storeCollections
      if (Array.isArray(CTX.storeCollections)) {
        CTX.storeCollections.forEach(sc => {
          if (!sc) return;
          const colKey = mapCollectionIdentifierToKey(sc.handle, sc.title);
          if (colKey && sc.image) {
            const hdColSrc = toHDShopifyUrl(sc.image);
            ASSET_URLS[colKey] = hdColSrc;
            const domImg = document.getElementById("img-col-" + colKey);
            if (domImg) domImg.src = hdColSrc;
          }
          const detectedTechSub = detectTechSubKeyFromCollection(sc.handle, sc.title);
          if (colKey && Array.isArray(sc.items)) {
            sc.items.forEach(item => {
              if (!item) return;
              registerCollectionMembership(colKey, item.id, item.handle, item.title);
              if (detectedTechSub) registerTechSubMembership(detectedTechSub, item.id);
            });
          }
        });
      }

      // 2. Fetch /products.json and /collections.json concurrently for fast, non-blocking sync
      const [colRes, prodRes] = await Promise.all([
        fetch("/collections.json?limit=250").catch(() => null),
        fetch("/products.json?limit=250").catch(() => null)
      ]);

      // Also fetch products for every known Liquid collection handle (covers collections with >50 products)
      if (Array.isArray(CTX.storeCollections)) {
        const knownColPromises = [];
        CTX.storeCollections.forEach(sc => {
          if (!sc || !sc.handle) return;
          const colKey = mapCollectionIdentifierToKey(sc.handle, sc.title);
          if (colKey) {
            knownColPromises.push(
              fetch("/collections/" + sc.handle + "/products.json?limit=250")
                .then(r => (r && r.ok ? r.json() : null))
                .then(cData => {
                  if (cData && Array.isArray(cData.products)) {
                    cData.products.forEach(sp => {
                      if (sp) {
                        registerCollectionMembership(colKey, sp.id, sp.handle, sp.title);
                        pushRawProduct(sp);
                      }
                    });
                  }
                })
                .catch(() => null)
            );
          }
        });
        ["tech-hub", "gearorbit-tech-hub", "mobile-accessories", "gps-trackers", "projectors-audio", "smart-gadgets", "smart-gadgets-cameras"].forEach(thHandle => {
          knownColPromises.push(
            fetch("/collections/" + thHandle + "/products.json?limit=250")
              .then(r => (r && r.ok ? r.json() : null))
              .then(cData => {
                if (cData && Array.isArray(cData.products)) {
                  cData.products.forEach(sp => {
                    if (sp) {
                      registerCollectionMembership("techhub", sp.id, sp.handle, sp.title);
                      const subK = detectTechSubKeyFromCollection(thHandle, thHandle);
                      if (subK) registerTechSubMembership(subK, sp.id);
                      pushRawProduct(sp);
                    }
                  });
                }
              })
              .catch(() => null)
          );
        });
        if (knownColPromises.length > 0) {
          await Promise.all(knownColPromises);
        }
      }

      if (colRes && colRes.ok) {
        const colData = await colRes.json().catch(() => null);
        if (colData && Array.isArray(colData.collections)) {
          const colFetchPromises = [];
          colData.collections.forEach(sc => {
            if (!sc) return;
            const colKey = mapCollectionIdentifierToKey(sc.handle, sc.title);
            if (colKey && sc.image && sc.image.src) {
              const hdColSrc = toHDShopifyUrl(sc.image.src);
              ASSET_URLS[colKey] = hdColSrc;
              const domImg = document.getElementById("img-col-" + colKey);
              if (domImg) domImg.src = hdColSrc;
            }
            if (colKey && sc.handle) {
              colFetchPromises.push(
                fetch("/collections/" + sc.handle + "/products.json?limit=250")
                  .then(r => (r && r.ok ? r.json() : null))
                  .then(cData => {
                    if (cData && Array.isArray(cData.products)) {
                      cData.products.forEach(sp => {
                        if (sp) {
                          registerCollectionMembership(colKey, sp.id, sp.handle, sp.title, sp.product_type || sp.type);
                          pushRawProduct(sp);
                        }
                      });
                    }
                  })
                  .catch(() => null)
              );
            }
          });
          if (colFetchPromises.length > 0) {
            await Promise.all(colFetchPromises);
          }
        }
      }

      let finalProdRes = prodRes;
      if (!finalProdRes || !finalProdRes.ok) {
        finalProdRes = await fetch("https://gearorbitindia.myshopify.com/products.json?limit=250").catch(() => null);
      }
      if (finalProdRes && finalProdRes.ok) {
        const data = await finalProdRes.json().catch(() => null);
        if (data && Array.isArray(data.products)) {
          data.products.forEach(sp => pushRawProduct(sp));
          // Auto-paginate /products.json when store exceeds 250 products (up to 750 products)
          if (data.products.length >= 250) {
            const baseProdUrl = finalProdRes.url && finalProdRes.url.includes("myshopify.com")
              ? "https://gearorbitindia.myshopify.com/products.json?limit=250&page="
              : "/products.json?limit=250&page=";
            for (let pg = 2; pg <= 3; pg++) {
              const pRes = await fetch(baseProdUrl + pg).catch(() => null);
              if (!pRes || !pRes.ok) break;
              const pData = await pRes.json().catch(() => null);
              if (!pData || !Array.isArray(pData.products) || pData.products.length === 0) break;
              pData.products.forEach(sp => pushRawProduct(sp));
              if (pData.products.length < 250) break;
            }
          }
        }
      }

      if (Array.isArray(CTX.collectionProductsJson)) {
        CTX.collectionProductsJson.forEach(sp => pushRawProduct(sp));
      }
      if (Array.isArray(CTX.storeGiftCards)) {
        CTX.storeGiftCards.forEach(sp => pushRawProduct(sp));
      }

      // 3. Build authoritative deduplicated catalog (calibrating existing 79 products vs future products first)
      if (rawLiveProducts.length > 0) {
        calibrateExistingVsFutureProducts(rawLiveProducts);
        const builtLive = rawLiveProducts.map(sp => buildProductFromShopify(sp)).filter(Boolean);
        const cleanCatalog = deduplicateCatalog(builtLive);
        if (cleanCatalog.length >= 5) {
          PRODUCTS = cleanCatalog;
        } else {
          PRODUCTS = deduplicateCatalog([...cleanCatalog, ...FALLBACK_PRODUCTS]);
        }
      } else {
        PRODUCTS = deduplicateCatalog(PRODUCTS);
      }



      Object.keys(COLLECTIONS_META).forEach(k => {
        const cnt = PRODUCTS.filter(p => p.collection === k && !window.GEARORBIT_PRODUCT_FILTER.isExcluded(p)).length;
        const el = document.getElementById("count-col-" + k);
        if (el) el.textContent = "View All " + cnt + " Products";
      });


      if (pendingUrlProductId) {
        const foundPending = PRODUCTS.find(p => p.id === pendingUrlProductId || p.shopifyId === pendingUrlProductId || p.templateId === pendingUrlProductId);
        if (foundPending) {
          state.activeProductId = foundPending.id;
          state.activeCollection = foundPending.collection;
        }
      } else {
        const currentMatch = PRODUCTS.find(p => p.id === state.activeProductId || p.shopifyId === state.activeProductId || p.templateId === state.activeProductId) || PRODUCTS[0];
        if (currentMatch) {
          state.activeProductId = currentMatch.id;
          if (state.page === "product" && currentMatch.collection && COLLECTIONS_META[currentMatch.collection]) {
            state.activeCollection = currentMatch.collection;
          }
        }
      }

      liveCatalogSynced = true;
      saveCatalogToSessionCache(PRODUCTS);
      renderCollectionView();
      renderTechHubView();
      if (state.page === "product") {
        openProductPage(state.activeProductId, false, true, true);
      }
    } catch (e) {
      liveCatalogSynced = true;
      PRODUCTS = deduplicateCatalog(PRODUCTS);
      renderCollectionView();
      renderTechHubView();
    }
  }

  function showToast(msg) {
    const t = document.getElementById("toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.remove("hidden");
    setTimeout(() => t.classList.add("hidden"), 2200);
  }

  function buildHistoryState(extra) {
    return Object.assign({
      gearorbit: true,
      page: state.page,
      activeCollection: state.activeCollection,
      activeProductId: state.activeProductId,
      activePolicyKey: state.activePolicyKey,
      activeVariantIdx: state.activeVariantIdx,
      filter: state.filter,
      sort: state.sort,
      lightboxOpen: false,
      drawerOpen: false
    }, extra || {});
  }

  function buildStateUrl(pageName, colKey, prodId) {
    try {
      if (window.location.protocol !== "http:" && window.location.protocol !== "https:") {
        return "";
      }
      const u = new URL(window.location.href);
      const targetPage = pageName || state.page;
      const targetCol = colKey || state.activeCollection;
      const targetProd = prodId || state.activeProductId;
      if (targetPage === "home") {
        if (u.pathname === "/") {
          u.searchParams.delete("view");
          u.searchParams.delete("col");
          u.searchParams.delete("product");
          u.searchParams.delete("policy");
        } else {
          u.searchParams.set("view", "home");
          u.searchParams.delete("col");
          u.searchParams.delete("product");
          u.searchParams.delete("policy");
        }
      } else if (targetPage === "techhub") {
        return "/?view=techhub";
      }
      if (targetPage === "collection") {
        u.searchParams.set("view", "collection");
        u.searchParams.set("col", targetCol);
        u.searchParams.delete("product");
        u.searchParams.delete("policy");
      } else if (targetPage === "product") {
        u.searchParams.set("view", "product");
        u.searchParams.set("col", targetCol);
        u.searchParams.set("product", String(targetProd));
        u.searchParams.delete("policy");
      } else if (targetPage === "page") {
        u.searchParams.set("view", "page");
        u.searchParams.set("policy", state.activePolicyKey || "terms");
        u.searchParams.delete("col");
        u.searchParams.delete("product");
      } else if (targetPage === "giftcard") {
        u.searchParams.set("view", "giftcard");
        u.searchParams.delete("col");
        u.searchParams.delete("product");
        u.searchParams.delete("policy");
      }
      return u.pathname + u.search + u.hash;
    } catch (e) {
      return "";
    }
  }

  function safePushState(stateObj, urlStr) {
    try {
      if (urlStr) {
        window.history.pushState(stateObj, "", urlStr);
      } else {
        window.history.pushState(stateObj, "");
      }
    } catch (e) {
      try {
        window.history.pushState(stateObj, "");
      } catch (e2) {}
    }
  }

  function safeReplaceState(stateObj, urlStr) {
    try {
      if (urlStr) {
        window.history.replaceState(stateObj, "", urlStr);
      } else {
        window.history.replaceState(stateObj, "");
      }
    } catch (e) {
      try {
        window.history.replaceState(stateObj, "");
      } catch (e2) {}
    }
  }

  function recordPageNavigation(pageName) {
    const cur = window.history.state;
    const nextState = buildHistoryState({ page: pageName, lightboxOpen: false, drawerOpen: false });
    const nextUrl = buildStateUrl(pageName, state.activeCollection, state.activeProductId);
    if (
      cur &&
      cur.gearorbit &&
      cur.page === nextState.page &&
      cur.activeCollection === nextState.activeCollection &&
      (nextState.page !== "product" || cur.activeProductId === nextState.activeProductId) &&
      (nextState.page !== "page" || cur.activePolicyKey === nextState.activePolicyKey) &&
      !cur.lightboxOpen &&
      !cur.drawerOpen
    ) {
      safeReplaceState(nextState, nextUrl);
      return;
    }
    safePushState(nextState, nextUrl);
  }

  function openLightbox(imgSrc, caption) {
    const lbImg = document.getElementById("lightbox-img");
    const lbCap = document.getElementById("lightbox-caption");
    const lbMod = document.getElementById("lightbox-modal");
    if (!lbImg || !lbMod) return;
    const wasHidden = lbMod.classList.contains("hidden");
    lbImg.src = imgSrc;
    if (lbCap) lbCap.textContent = caption || "Full HD Product Image";
    lbMod.classList.remove("hidden");
    if (wasHidden) {
      safePushState(buildHistoryState({ lightboxOpen: true }), buildStateUrl(state.page));
    }
  }

  function closeLightboxModal(fromPopState) {
    const lbMod = document.getElementById("lightbox-modal");
    if (!lbMod || lbMod.classList.contains("hidden")) return;
    lbMod.classList.add("hidden");
    if (!fromPopState && window.history.state && window.history.state.lightboxOpen) {
      try { window.history.back(); } catch (e) {}
    }
  }

  function renderCollectionSwitcher() {
    const bar = document.getElementById("collection-switcher-bar");
    if (!bar) return;
    const keys = Object.keys(COLLECTIONS_META).filter(k => k !== "techhub");
    bar.innerHTML = keys.map(key => {
      const meta = COLLECTIONS_META[key];
      const count = PRODUCTS.filter(p => p.collection === key && !window.GEARORBIT_PRODUCT_FILTER.isExcluded(p)).length;
      const active = state.activeCollection === key;
      const countTxt = liveCatalogSynced ? (" (" + count + ")") : "";
      const label = key === "techhub" ? ("⚡ " + meta.title + countTxt) : (meta.title + countTxt);
      return `<button type="button" data-switch-col="${key}"
        class="px-3.5 py-1.5 rounded-full text-xs font-semibold border transition ${active ? 'shadow-sm' : 'opacity-75 hover:opacity-100'}"
        style="background-color: ${active ? state.accent : state.cardBg}; color: ${active ? '#111111' : 'inherit'}; border-color: rgba(197,160,89,${key === 'techhub' ? '0.75' : '0.35'});">
        ${label}
      </button>`;
    }).join("");

    bar.querySelectorAll("[data-switch-col]").forEach(btn => {
      btn.addEventListener("click", () => {
        const nextCol = btn.dataset.switchCol;
        if (nextCol === state.activeCollection && state.filter === "all") return;
        state.activeCollection = nextCol;
        state.filter = "all";
        renderCollectionView();
        applyThemeStyles();
        recordPageNavigation("collection");
      });
    });
  }

  function buildSliderCardHTML(item, isDarkCard) {
    const meta = COLLECTIONS_META[item.collection] || COLLECTIONS_META.smarttech;
    const cardBg = isDarkCard ? "#18181C" : state.cardBg;
    const textCol = isDarkCard ? "#F5F3EF" : "#181715";
    return `
      <div class="go-slider-card store-card rounded-xl overflow-hidden border flex flex-col justify-between cursor-pointer shrink-0"
           style="background-color: ${cardBg}; color: ${textCol}; border-color: rgba(197,160,89,0.3);"
           data-product-id="${item.id}">
        <div class="aspect-square overflow-hidden p-0 relative">
          <img src="${getImg(item.imgKey)}" alt="${item.name}" loading="lazy" loading="lazy" decoding="async" class="w-full h-full object-cover block" />
        </div>
        <div class="p-3 flex flex-col gap-1">
          <span class="text-[9px] uppercase tracking-wider text-[#D4AF37] font-semibold truncate">${meta.title}</span>
          <h4 class="text-xs font-semibold line-clamp-2 min-h-[2rem]">${item.name}</h4>
          <div class="flex items-center justify-between mt-1.5 pt-1.5 border-t border-white/10">
            ${buildRealAndMrpHtml(item.price, false, item.compareAtPrice)}
            <span class="text-[10px] font-bold px-2 py-0.5 rounded-full" style="background-color: ${state.accent}; color: #111111;">View →</span>
          </div>
        </div>
      </div>
    `;
  }

  function bindProductCardsInContainer(container) {
    if (!container) return;
    container.querySelectorAll("[data-product-id]").forEach(card => {
      card.addEventListener("click", () => {
        const pid = parseInt(card.dataset.productId, 10);
        openProductPage(pid, false);
      });
    });
  }

  function renderHomeAndRelatedSliders() {
    PRODUCTS = deduplicateCatalog(PRODUCTS);
    const visibleProducts = PRODUCTS.filter(p => !window.GEARORBIT_PRODUCT_FILTER.isExcluded(p));
    const watchOnlyProducts = visibleProducts.filter(p => p.collection !== "techhub");
    const techHubProducts = visibleProducts.filter(p => p.collection === "techhub");
    const thCountNote = document.getElementById("home-techhub-count-note");
    if (thCountNote) {
      thCountNote.textContent = techHubProducts.length > 0
        ? (techHubProducts.length + " Electronics Available Now")
        : "Dedicated Electronics Catalog";
    }
    const homeTrack = document.getElementById("home-all-products-track");
    if (homeTrack) {
      const isHomeDark = state.preset === "hybrid" || state.preset === "obsidian";
      homeTrack.innerHTML = watchOnlyProducts.map(item => buildSliderCardHTML(item, isHomeDark)).join("");
      bindProductCardsInContainer(homeTrack);
    }

    const relTrack = document.getElementById("related-products-grid");
    if (relTrack) {
      const activeProd = PRODUCTS.find(p => p.id === state.activeProductId || p.shopifyId === state.activeProductId) || PRODUCTS[0];
      const activeCol = (activeProd && activeProd.collection) ? activeProd.collection : (state.activeCollection || "smarttech");
      const colMeta = COLLECTIONS_META[activeCol] || COLLECTIONS_META.smarttech;
      const relHeading = document.getElementById("related-collection-heading");
      if (relHeading) {
        relHeading.textContent = "More in " + colMeta.title;
      }
      const viewAllBtn = document.getElementById("btn-view-all-related-col");
      if (viewAllBtn) {
        viewAllBtn.textContent = "View All " + colMeta.title + " →";
        viewAllBtn.onclick = () => {
          state.activeCollection = activeCol;
          state.filter = "all";
          if (activeCol === "techhub") {
            renderTechHubView();
            switchPage("techhub");
          } else {
            renderCollectionView();
            switchPage("collection");
          }
        };
      }
      const allInCol = visibleProducts.filter(p => p.collection === activeCol);
      const currIdx = allInCol.findIndex(p => activeProd && p.id === activeProd.id);
      const rotatedSameCol = currIdx >= 0
        ? [...allInCol.slice(currIdx + 1), ...allInCol.slice(0, currIdx)]
        : allInCol.filter(p => !activeProd || p.id !== activeProd.id);
      const fourCollectionWatches = (rotatedSameCol.length >= 4 ? rotatedSameCol : [...rotatedSameCol, ...(activeProd && !window.GEARORBIT_PRODUCT_FILTER.isExcluded(activeProd) ? [activeProd] : [])]).slice(0, 4);
      relTrack.innerHTML = fourCollectionWatches.map(item => {
        const itemMeta = COLLECTIONS_META[item.collection] || colMeta;
        return `
          <div class="store-card rounded-xl overflow-hidden border flex flex-col justify-between cursor-pointer hover:shadow-md transition"
               style="background-color: ${state.cardBg}; border-color: rgba(197,160,89,0.28);"
               data-product-id="${item.id}">
            <div class="aspect-square overflow-hidden p-0">
              <img src="${getImg(item.imgKey)}" alt="${item.name}" loading="lazy" loading="lazy" decoding="async" class="w-full h-full object-cover block" />
            </div>
            <div class="p-3 sm:p-3.5 flex flex-col gap-1">
              <span class="text-[10px] uppercase tracking-wider text-[#D4AF37] font-semibold truncate">${itemMeta.title}</span>
              <h4 class="text-xs sm:text-sm font-semibold line-clamp-2 min-h-[2rem]">${item.name}</h4>
              <div class="flex items-center justify-between mt-2 pt-2 border-t border-black/10">
                ${buildRealAndMrpHtml(item.price, false, item.compareAtPrice)}
                <span class="text-[10px] sm:text-[11px] font-semibold px-2.5 py-0.5 rounded-full" style="background-color: ${state.accent}; color: #111111;">View Details</span>
              </div>
            </div>
          </div>
        `;
      }).join("");
      bindProductCardsInContainer(relTrack);
    }
  }

  function scrollSliderByStep(trackEl, dir) {
    if (!trackEl) return;
    const firstCard = trackEl.querySelector(".go-slider-card");
    const step = firstCard ? (firstCard.offsetWidth + 14) : Math.max(200, Math.round(trackEl.clientWidth * 0.5));
    const maxScroll = trackEl.scrollWidth - trackEl.clientWidth;
    if (dir > 0) {
      if (trackEl.scrollLeft >= maxScroll - 12) {
        trackEl.scrollTo({ left: 0, behavior: "smooth" });
      } else {
        trackEl.scrollBy({ left: step, behavior: "smooth" });
      }
    } else {
      if (trackEl.scrollLeft <= 12) {
        trackEl.scrollTo({ left: Math.max(0, maxScroll), behavior: "smooth" });
      } else {
        trackEl.scrollBy({ left: -step, behavior: "smooth" });
      }
    }
  }

  function renderCollectionView() {
    PRODUCTS = deduplicateCatalog(PRODUCTS);
    renderHomeAndRelatedSliders();
    const meta = COLLECTIONS_META[state.activeCollection] || COLLECTIONS_META.smarttech;
    const collectionProducts = PRODUCTS.filter(item => item.collection === state.activeCollection && !window.GEARORBIT_PRODUCT_FILTER.isExcluded(item));
    const totalInCol = collectionProducts.length;
    const bTitle = document.getElementById("collection-banner-title");
    const bBread = document.getElementById("collection-banner-breadcrumb");
    const bSub = document.getElementById("collection-banner-subtitle");
    const bThumb = document.getElementById("collection-hero-thumb");
    if (bTitle) bTitle.textContent = meta.title;
    if (bBread) bBread.textContent = "Home / " + meta.title;
    if (bSub) bSub.textContent = meta.subtitle + " (" + totalInCol + " products)";
    const allFilterChip = document.querySelector('.filter-chip[data-filter="all"]');
    if (allFilterChip) allFilterChip.textContent = "All (" + totalInCol + ")";
    if (bThumb) bThumb.src = getImg(meta.bannerKey);

    renderCollectionSwitcher();

    const grid = document.getElementById("collection-grid");
    if (!grid) return;
    if (!liveCatalogSynced) {
      if (bSub) bSub.textContent = meta.subtitle;
      grid.innerHTML = Array.from({ length: 4 }).map(() => `
        <div class="rounded-xl overflow-hidden border border-amber-500/20 p-3 space-y-2.5 animate-pulse" style="background-color: ${state.cardBg};">
          <div class="aspect-square rounded-lg bg-black/10"></div>
          <div class="h-3 w-3/4 rounded bg-black/10"></div>
          <div class="h-3 w-1/2 rounded bg-black/10"></div>
        </div>
      `).join("");
      return;
    }
    const isTechHubView = state.activeCollection === "techhub";
    const subcatBar = document.getElementById("techhub-subcat-bar");
    if (subcatBar) {
      if (isTechHubView) {
        subcatBar.classList.remove("hidden");
        subcatBar.querySelectorAll(".techhub-sub-chip").forEach(btn => {
          const isAct = (btn.dataset.techSub || "all") === (state.techSubFilter || "all");
          btn.style.backgroundColor = isAct ? state.accent : state.cardBg;
          btn.style.color = isAct ? "#111111" : "inherit";
          btn.style.borderColor = "rgba(197,160,89,0.45)";
        });
      } else {
        subcatBar.classList.add("hidden");
      }
    }

    let list = collectionProducts.slice();
    if (isTechHubView && state.techSubFilter && state.techSubFilter !== "all") {
      list = list.filter(item => getTechHubSubcategory(item) === state.techSubFilter);
    }
    if (state.filter === "under1000") list = list.filter(item => item.price < 1000);
    if (state.filter === "luxury") list = list.filter(item => item.price >= 1000);

    if (state.sort === "low") list.sort((a, b) => a.price - b.price);
    if (state.sort === "high") list.sort((a, b) => b.price - a.price);

    if (list.length === 0) {
      const colSliderTrackEmpty = document.getElementById("collection-auto-slider-track");
      if (colSliderTrackEmpty) colSliderTrackEmpty.innerHTML = "";
      if (isTechHubView && totalInCol === 0) {
        grid.innerHTML = `
          <div class="col-span-full rounded-2xl border border-amber-500/35 p-8 text-center space-y-2.5" style="background-color: ${state.cardBg};">
            <div class="text-2xl">⚡</div>
            <h4 class="serif-heading text-lg font-bold">GearOrbit Tech Hub — Ready for Your Electronics</h4>
            <p class="text-xs opacity-80 max-w-md mx-auto leading-relaxed">
              Add your mobile accessories, tablets, GPS trackers, or laptops to the <strong>Tech Hub</strong> collection (or tag them <strong>tech-hub</strong> / <strong>gadget</strong>) in Shopify Admin and they will automatically appear here — completely separate from your watch collections.
            </p>
          </div>`;
      } else {
        const unitLabel = isTechHubView ? "products" : "watches";
        grid.innerHTML = `<div class="col-span-full text-center py-8 text-xs opacity-75">No ${unitLabel} match this filter in ${meta.title}. <button type="button" id="btn-reset-filter" class="underline font-semibold ml-1">Show all ${totalInCol} ${unitLabel} in ${meta.title}</button></div>`;
        const resetBtn = document.getElementById("btn-reset-filter");
        if (resetBtn) {
          resetBtn.addEventListener("click", () => {
            state.filter = "all";
            state.techSubFilter = "all";
            renderCollectionView();
          });
        }
      }
      return;
    }

    const colSliderTrack = document.getElementById("collection-auto-slider-track");
    if (colSliderTrack) {
      colSliderTrack.innerHTML = list.map(item => buildSliderCardHTML(item, false)).join("");
      bindProductCardsInContainer(colSliderTrack);
    }

    grid.innerHTML = list.map(item => `
      <div class="store-card rounded-xl overflow-hidden border flex flex-col justify-between cursor-pointer"
           style="background-color: ${state.cardBg}; border-color: rgba(197,160,89,0.25);"
           data-product-id="${item.id}">
        <div class="aspect-square overflow-hidden p-0">
          <img src="${getImg(item.imgKey)}" alt="${item.name}" loading="lazy" decoding="async" class="w-full h-full object-cover block" />
        </div>
        <div class="p-3.5 flex flex-col gap-1">
          <span class="text-[10px] uppercase tracking-wider opacity-65">${meta.title}</span>
          <h4 class="text-xs sm:text-sm font-semibold line-clamp-2">${item.name}</h4>
          <div class="flex items-center justify-between mt-2 pt-2 border-t border-black/10">
            ${buildRealAndMrpHtml(item.price, false, item.compareAtPrice)}
            <span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full" style="background-color: ${state.accent}; color: #111111;">View Details</span>
          </div>
        </div>
      </div>
    `).join("");

    grid.querySelectorAll("[data-product-id]").forEach(card => {
      card.addEventListener("click", () => {
        const pid = parseInt(card.dataset.productId, 10);
        openProductPage(pid, false);
      });
    });
  }

  function renderTechHubView() {
    PRODUCTS = deduplicateCatalog(PRODUCTS);
    const allTech = PRODUCTS.filter(item => item.collection === "techhub" && !window.GEARORBIT_PRODUCT_FILTER.isExcluded(item));
    const countEl = document.getElementById("techhub-total-count");
    if (countEl) {
      countEl.textContent = (!liveCatalogSynced && allTech.length === 0) ? "..." : String(allTech.length);
    }

    // Style sub-category chips & show live counts per sub-collection
    const subLabels = {
      all: "All Electronics",
      mobile: "📱 Mobile Accessories",
      gps: "📍 GPS & Trackers",
      audio: "🎬 Projectors & Audio",
      gadgets: "⚡ Smart Gadgets & Cameras"
    };
    document.querySelectorAll(".techhub-sub-chip").forEach(btn => {
      const subK = btn.dataset.techSub || "all";
      const isAct = subK === (state.techSubFilter || "all");
      const subCnt = subK === "all" ? allTech.length : allTech.filter(it => getTechHubSubcategory(it) === subK).length;
      if (subLabels[subK]) {
        btn.textContent = liveCatalogSynced ? (subLabels[subK] + " (" + subCnt + ")") : subLabels[subK];
      }
      btn.style.backgroundColor = isAct ? state.accent : state.cardBg;
      btn.style.color = isAct ? "#111111" : "inherit";
      btn.style.borderColor = "rgba(197,160,89,0.45)";
    });
    document.querySelectorAll(".techhub-price-chip").forEach(btn => {
      const isAct = (btn.dataset.techPrice || "all") === (state.techPriceFilter || "all");
      btn.style.backgroundColor = isAct ? state.accent : state.cardBg;
      btn.style.color = isAct ? "#111111" : "inherit";
      btn.style.borderColor = "rgba(197,160,89,0.45)";
    });

    const grid = document.getElementById("techhub-grid");
    if (!grid) return;

    let list = allTech.slice();
    if (state.techSubFilter && state.techSubFilter !== "all") {
      list = list.filter(item => getTechHubSubcategory(item) === state.techSubFilter);
    }
    if (state.techPriceFilter === "under1000") list = list.filter(item => item.price < 1000);
    if (state.techPriceFilter === "premium") list = list.filter(item => item.price >= 1000);
    if (state.techSort === "low") list.sort((a, b) => a.price - b.price);
    if (state.techSort === "high") list.sort((a, b) => b.price - a.price);

    if (list.length === 0) {
      if (allTech.length === 0 && !liveCatalogSynced) {
        grid.innerHTML = `
          <div class="col-span-full rounded-2xl border border-amber-500/30 p-8 sm:p-10 text-center space-y-2.5" style="background-color: ${state.cardBg};">
            <div class="inline-block w-7 h-7 rounded-full border-2 border-[#C5A059] border-t-transparent animate-spin"></div>
            <p class="text-xs sm:text-sm font-semibold opacity-80">Loading GearOrbit Tech Hub electronics...</p>
          </div>`;
        return;
      }
      if (allTech.length === 0) {
        grid.innerHTML = `
          <div class="col-span-full rounded-2xl border border-amber-500/35 p-8 sm:p-10 text-center space-y-3" style="background-color: ${state.cardBg};">
            <div class="text-3xl">⚡</div>
            <h3 class="serif-heading text-xl font-bold">GearOrbit Tech Hub — Ready for Your Gadgets</h3>
            <p class="text-xs sm:text-sm opacity-80 max-w-lg mx-auto leading-relaxed">
              This is your dedicated standalone electronics page (zero watches mixed in). Add your mobile accessories, tablets, GPS trackers, or laptops to the <strong>Tech Hub</strong> collection (or add tag <strong>tech-hub</strong> / <strong>gadget</strong>) in Shopify Admin and they will automatically appear here.
            </p>
          </div>`;
      } else {
        grid.innerHTML = `<div class="col-span-full text-center py-8 text-xs opacity-75">No gadgets match this filter. <button type="button" id="btn-reset-techhub-filter" class="underline font-semibold ml-1">Show all ${allTech.length} electronics</button></div>`;
        const resetBtn = document.getElementById("btn-reset-techhub-filter");
        if (resetBtn) {
          resetBtn.addEventListener("click", () => {
            state.techSubFilter = "all";
            state.techPriceFilter = "all";
            renderTechHubView();
          });
        }
      }
      return;
    }

    grid.innerHTML = list.map(item => `
      <div class="store-card rounded-xl overflow-hidden border flex flex-col justify-between cursor-pointer"
           style="background-color: ${state.cardBg}; border-color: rgba(197,160,89,0.28);"
           data-product-id="${item.id}">
        <div class="aspect-square overflow-hidden p-0">
          <img src="${getImg(item.imgKey)}" alt="${item.name}" loading="lazy" decoding="async" class="w-full h-full object-cover block" />
        </div>
        <div class="p-3.5 flex flex-col gap-1">
          <span class="text-[10px] uppercase tracking-wider opacity-65">GearOrbit Tech Hub</span>
          <h4 class="text-xs sm:text-sm font-semibold line-clamp-2">${item.name}</h4>
          <div class="flex items-center justify-between mt-2 pt-2 border-t border-black/10">
            ${buildRealAndMrpHtml(item.price, false, item.compareAtPrice)}
            <span class="text-[11px] font-semibold px-2.5 py-0.5 rounded-full" style="background-color: ${state.accent}; color: #111111;">View Details</span>
          </div>
        </div>
      </div>
    `).join("");

    grid.querySelectorAll("[data-product-id]").forEach(card => {
      card.addEventListener("click", () => {
        const pid = parseInt(card.dataset.productId, 10);
        openProductPage(pid, false);
      });
    });
  }

  function computeVisualImageSignature(imgEl) {
    try {
      if (!imgEl || !imgEl.complete || !imgEl.naturalWidth || !imgEl.naturalHeight) return null;
      const canvas = document.createElement("canvas");
      canvas.width = 10;
      canvas.height = 10;
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.drawImage(imgEl, 0, 0, 10, 10);
      const data = ctx.getImageData(0, 0, 10, 10).data;
      let hash = "";
      for (let i = 0; i < data.length; i += 16) {
        const lum = Math.round((data[i] * 0.3 + data[i + 1] * 0.59 + data[i + 2] * 0.11) / 16);
        hash += lum.toString(16);
      }
      return hash;
    } catch (e) {
      return null;
    }
  }

  function buildProductSpecsHTML(prod) {
    // Collect all canonical keys already shown in the Top Variant Gallery so they NEVER repeat in More Photos
    const variantSlides = getAllProductImagesList(prod);
    const seenMoreIds = new Set(variantSlides.map(s => s.canonKey).filter(Boolean));

    const rawMore = Array.isArray(prod.morePhotos) ? prod.morePhotos : [];
    const resolvedMore = [];
    rawMore.map(k => getImg(k)).filter(Boolean).forEach(u => {
      const idKey = extractImageIdentity(u) || u;
      if (!seenMoreIds.has(idKey)) {
        seenMoreIds.add(idKey);
        resolvedMore.push(u);
      }
    });

    const badgeEl = document.getElementById("more-photos-count-badge");
    const jumpEl = document.getElementById("jump-more-photos-count");
    const jumpBtn = document.getElementById("btn-jump-more-photos");
    if (badgeEl) badgeEl.textContent = resolvedMore.length + " HD Photos";
    if (jumpEl) jumpEl.textContent = String(resolvedMore.length);
    const moreSpecItem = document.getElementById("spec-item-morephotos");
    if (moreSpecItem) {
      if (resolvedMore.length > 0) moreSpecItem.classList.remove("hidden");
      else moreSpecItem.classList.add("hidden");
    }
    if (jumpBtn) {
      if (resolvedMore.length > 0) jumpBtn.classList.remove("hidden");
      else jumpBtn.classList.add("hidden");
    }

    const moreListEl = document.getElementById("more-photos-list");
    if (moreListEl) {
      if (resolvedMore.length === 0) {
        moreListEl.innerHTML = `<div class="text-xs opacity-75 py-2">All product photos are displayed in the Variant Gallery above.</div>`;
      } else {
        moreListEl.innerHTML = resolvedMore.map((srcUrl, idx) => `
          <div class="more-photo-slide-card rounded-xl p-0 overflow-hidden border border-amber-500/35 shadow-sm cursor-zoom-in group shrink-0" style="background-color: ${state.cardBg};" data-hd-src="${srcUrl}" data-hd-idx="${idx + 1}">
            <div class="w-full aspect-square overflow-hidden p-0 m-0">
              <img src="${srcUrl}" loading="lazy" decoding="async" alt="${prod.name} - HD Showcase Photo ${idx + 1}" class="w-full h-full object-cover block hd-showcase-img transition-transform duration-300 group-hover:scale-105" />
            </div>
            <div class="flex items-center justify-between px-2.5 py-1.5 text-[10px] text-zinc-700 border-t border-black/10">
              <span class="more-photo-counter-label font-bold text-zinc-900">Photo ${idx + 1}/${resolvedMore.length}</span>
              <span class="font-semibold text-amber-800 group-hover:underline">🔍 Tap HD</span>
            </div>
          </div>
        `).join("");
        moreListEl.scrollLeft = 0;

        // Visual pixel deduplication pass: if CJdropshipping uploaded the same image twice under different random filenames,
        // detect identical pixel signatures on load and remove duplicates automatically!
        const visualSigSet = new Set();
        // Seed visual signatures from Variant Photos first
        variantSlides.forEach(vs => {
          const probe = new Image();
          probe.crossOrigin = "anonymous";
          probe.onload = () => {
            const sig = computeVisualImageSignature(probe);
            if (sig) visualSigSet.add(sig);
          };
          probe.src = vs.url;
        });

        const refreshMorePhotoLabels = () => {
          const remainingCards = Array.from(moreListEl.querySelectorAll(".more-photo-slide-card"));
          const totalRem = remainingCards.length;
          if (badgeEl) badgeEl.textContent = totalRem + " HD Photos";
          if (jumpEl) jumpEl.textContent = String(totalRem);
          remainingCards.forEach((cEl, i) => {
            cEl.dataset.hdIdx = String(i + 1);
            const lbl = cEl.querySelector(".more-photo-counter-label");
            if (lbl) lbl.textContent = "Photo " + (i + 1) + "/" + totalRem;
          });
        };

        moreListEl.querySelectorAll(".more-photo-slide-card").forEach(card => {
          const imgEl = card.querySelector("img");
          if (imgEl) {
            imgEl.addEventListener("load", () => {
              const sig = computeVisualImageSignature(imgEl);
              if (sig) {
                if (visualSigSet.has(sig)) {
                  card.remove();
                  refreshMorePhotoLabels();
                  return;
                }
                visualSigSet.add(sig);
              }
            });
            // Fallback if CORS blocks anonymous canvas on external domain
            imgEl.addEventListener("error", () => {
              if (imgEl.hasAttribute("crossorigin")) {
                imgEl.removeAttribute("crossorigin");
                imgEl.src = card.dataset.hdSrc;
              }
            });
          }
          card.addEventListener("click", () => {
            openLightbox(card.dataset.hdSrc, prod.name + " — HD Photo " + card.dataset.hdIdx);
          });
        });
      }
    }

    const isSmart = prod.collection === "smarttech";
    let features = isSmart ? [
      `<strong>Bluetooth Calling:</strong> Answer and manage calls directly from your wrist, no phone required mid-workout or on the job.`,
      `<strong>Continuous Heart Rate Monitoring:</strong> Real-time tracking throughout your day helps you manage training intensity and avoid overexertion.`,
      `<strong>Fitness Tracking Display:</strong> ${prod.display} logs fitness metrics so you can review performance without digging into an app mid-session.`,
      `<strong>Outdoor-Legible Glass Screen:</strong> Designed to stay clear and readable in bright sunlight — no squinting, no shade-seeking.`,
      `<strong>Flexible Wristband:</strong> ${prod.band} holds up on trail runs, construction sites, and contact sports alike.`,
      `<strong>Notification Management:</strong> Stay on top of texts and alerts without pulling your phone from your pocket.`,
      `<strong>Available Colorways:</strong> ${prod.colors} to suit your style or your sport.`
    ] : [
      `<strong>Signature Dial Craftsmanship:</strong> ${prod.display} engineered for crisp legibility in any lighting.`,
      `<strong>Precision Movement:</strong> ${prod.connectivity} delivers dependable, accurate timekeeping day after day.`,
      `<strong>Comfort-First Strap:</strong> ${prod.band} contours naturally to your wrist for all-day wear.`,
      `<strong>Scratch &amp; Splash Protection:</strong> Hardened mineral crystal glass with ${prod.sensors}.`,
      `<strong>Versatile Styling:</strong> Transitions effortlessly from formal boardroom attire to evening celebrations.`,
      `<strong>Insured Pan-India Delivery:</strong> Shipped in protective GearOrbit packaging with full transit insurance.`,
      `<strong>Available Finishes:</strong> ${prod.colors} to match your wardrobe.`
    ];

    if (prod.rawSpecLines && prod.rawSpecLines.length > 1) {
      const extraLines = prod.rawSpecLines.slice(1, 12).map(l => `<span>${l}</span>`);
      features = [...extraLines, ...features];
    }

    const benefits = isSmart ? [
      `<strong>Hands-Free Connectivity:</strong> Stay connected seamlessly during workouts or busy work shifts without holding your phone.`,
      `<strong>Health Insights:</strong> Keep track of your vitals and heart rate in real time to optimize fitness and recovery.`,
      `<strong>Durable &amp; Weather-Ready:</strong> Built with high-durability materials (${prod.band}) to withstand daily active use, sweat, and outdoor environments.`
    ] : [
      `<strong>Elevated Everyday Presence:</strong> Designed to stand out with luxury detailing and balanced wrist weight.`,
      `<strong>Long-Lasting Reliability:</strong> High-grade movement (${prod.connectivity}) and durable case finishing resist daily wear.`,
      `<strong>Gift-Ready Presentation:</strong> Backed by GearOrbit's 7-day easy replacement & return guarantee and insured doorstep delivery.`
    ];

    const careText = isSmart
      ? `Keeping your GearOrbit smartwatch in top shape is straightforward. After workouts or outdoor shifts, wipe down the ${prod.band.toLowerCase()} and the glass screen with a soft, slightly damp cloth — the band's sweat-resistant material won't degrade from regular cleaning. Avoid submerging the watch or using abrasive cleaners on the screen. For the band clasp and casing edges, a dry microfiber cloth removes grime without scratching. Store it away from extreme heat when not in use.`
      : `Keeping your GearOrbit timepiece in top shape is straightforward. After daily wear, gently wipe the case, crystal, and ${prod.band.toLowerCase()} with a soft, dry microfiber cloth. Avoid exposing leather or specialty straps to prolonged moisture, perfumes, or harsh solvents. Store your watch in a cool, dry place or inside its GearOrbit presentation box when not in use.`;

    const featEl = document.getElementById("spec-list-features");
    const benEl = document.getElementById("spec-list-benefits");
    const techEl = document.getElementById("spec-table-tech");
    const careEl = document.getElementById("spec-text-care");

    if (featEl) featEl.innerHTML = features.map(f => `<li>${f}</li>`).join("");
    if (benEl) benEl.innerHTML = benefits.map(b => `<li>${b}</li>`).join("");

    const colMeta = COLLECTIONS_META[prod.collection] || COLLECTIONS_META.smarttech;
    const techRows = [];
    if (prod.isFutureProduct) {
      techRows.push(["Brand", "GearOrbit"]);
      techRows.push(["Category", prod.category || "Watches in Jewellery"]);
    }
    techRows.push(
      ["Display / Screen", prod.display],
      ["Wristband Material", prod.band],
      ["Connectivity", prod.connectivity],
      ["Sensors & Health", prod.sensors],
      ["Available Colors", prod.colors]
    );
    if (prod.isFutureProduct && Array.isArray(prod.tags) && prod.tags.length > 0) {
      techRows.push(["Selected Tags", prod.tags.join(", ")]);
    }
    if (techEl) {
      techEl.innerHTML = `
        <span id="spec-collection" class="hidden">${colMeta.title}</span>
        <span id="spec-movement" class="hidden">${prod.connectivity}</span>
        <span id="spec-strap" class="hidden">${prod.band}</span>
      ` + techRows.map(([k, v]) => `
        <div class="grid grid-cols-3 p-2.5">
          <span class="font-semibold pr-2">${k}</span>
          <span class="col-span-2 opacity-85">${v}</span>
        </div>
      `).join("");
    }
    if (careEl) careEl.textContent = careText;

    // Guaranteed 7-Day Return Policy & Official Support Email across ALL current & future products
    const returnEl = document.getElementById("panel-return");
    if (returnEl) {
      returnEl.innerHTML = `7-day return &amp; replacement policy for unused items in original condition and packaging with tags attached. Contact <a href="mailto:support@gearorbitindia.com" class="underline font-bold text-amber-800">support@gearorbitindia.com</a> to initiate a return.`;
    }
  }

  function getAllProductImagesList(prod) {
    if (!prod) return [];
    const pool = [];
    const seenKeys = new Set();
    const addImg = (srcUrl, label, variantIdx) => {
      const resolved = getImg(srcUrl);
      if (!resolved) return;
      const canonKey = extractImageIdentity(resolved) || resolved;
      if (seenKeys.has(canonKey)) return;
      seenKeys.add(canonKey);
      pool.push({
        url: resolved,
        canonKey: canonKey,
        label: label || "Variant",
        variantIdx: variantIdx !== undefined ? variantIdx : 0
      });
    };

    // Top Gallery strictly contains ONLY the unique Variant Photos!
    // All remaining non-variant photos stay exclusively in "More Photos" below.
    const variants = Array.isArray(prod.variants) && prod.variants.length > 0
      ? prod.variants
      : [{ title: "Standard", imgKey: prod.imgKey }];
    variants.forEach((v, idx) => {
      if (v && v.imgKey) {
        addImg(v.imgKey, v.title, idx);
      }
    });

    if (pool.length === 0 && prod.imgKey) {
      addImg(prod.imgKey, "Standard", 0);
    }

    return pool;
  }

  function stopProductVideoPlayback() {
    const mainVid = document.getElementById("product-main-video");
    const mainIframe = document.getElementById("product-main-iframe");
    if (mainVid) {
      try { mainVid.pause(); } catch (e) {}
    }
    if (mainIframe) {
      mainIframe.src = "";
    }
  }

  function renderSingleProductGallery(prod, slideDirection) {
    const mainImg = document.getElementById("product-main-img");
    const mainVid = document.getElementById("product-main-video");
    const mainIframe = document.getElementById("product-main-iframe");
    const modeBar = document.getElementById("product-media-mode-bar");
    const btnModeVid = document.getElementById("btn-mode-video");
    const btnModePho = document.getElementById("btn-mode-photos");
    const lblVidCnt = document.getElementById("label-video-count");
    if (!mainImg) return;

    const prodVideos = Array.isArray(prod.videos) ? prod.videos : [];
    const hasVideo = prodVideos.length > 0;
    if (!hasVideo && state.activeMediaMode === "video") {
      state.activeMediaMode = "photo";
    }

    if (modeBar) {
      if (hasVideo) {
        modeBar.classList.remove("hidden");
        if (lblVidCnt) lblVidCnt.textContent = "Video (" + prodVideos.length + ")";
        if (btnModeVid && btnModePho) {
          if (state.activeMediaMode === "video") {
            btnModeVid.className = "px-3 py-1 rounded-full flex items-center gap-1 transition bg-amber-500 text-zinc-950 font-bold";
            btnModePho.className = "px-3 py-1 rounded-full flex items-center gap-1 transition text-zinc-200 hover:text-white";
          } else {
            btnModePho.className = "px-3 py-1 rounded-full flex items-center gap-1 transition bg-amber-500 text-zinc-950 font-bold";
            btnModeVid.className = "px-3 py-1 rounded-full flex items-center gap-1 transition text-zinc-200 hover:text-white";
          }
        }
      } else {
        modeBar.classList.add("hidden");
      }
    }

    const allImages = getAllProductImagesList(prod);
    const totalImgCount = Math.max(1, allImages.length);
    if (state.activeGalleryIdx >= totalImgCount) {
      state.activeGalleryIdx = 0;
    }
    const currentSlide = allImages[state.activeGalleryIdx] || allImages[0] || { url: getImg(prod.imgKey), label: "Watch Photo", variantIdx: 0 };

    const prevArrowBtn = document.getElementById("btn-prev-img");
    const nextArrowBtn = document.getElementById("btn-next-img");

    if (hasVideo && state.activeMediaMode === "video") {
      if (state.activeVideoIdx >= prodVideos.length || state.activeVideoIdx < 0) {
        state.activeVideoIdx = 0;
      }
      const activeVid = prodVideos[state.activeVideoIdx] || prodVideos[0];
      mainImg.classList.add("hidden");
      mainImg.style.setProperty("display", "none", "important");
      if (prodVideos.length > 1) {
        if (prevArrowBtn) prevArrowBtn.classList.remove("hidden");
        if (nextArrowBtn) nextArrowBtn.classList.remove("hidden");
      } else {
        if (prevArrowBtn) prevArrowBtn.classList.add("hidden");
        if (nextArrowBtn) nextArrowBtn.classList.add("hidden");
      }

      if (activeVid.type === "mp4") {
        if (mainIframe) {
          mainIframe.classList.add("hidden");
          mainIframe.style.setProperty("display", "none", "important");
          mainIframe.src = "";
        }
        if (mainVid) {
          mainVid.classList.remove("hidden");
          mainVid.style.setProperty("display", "block", "important");
          if (mainVid.getAttribute("data-loaded-src") !== activeVid.url) {
            mainVid.src = activeVid.url;
            mainVid.setAttribute("data-loaded-src", activeVid.url);
            if (activeVid.poster) mainVid.poster = activeVid.poster;
            else mainVid.poster = currentSlide.url;
            try { mainVid.load(); } catch (e) {}
          }
          mainVid.play().catch(() => {});
        }
      } else {
        if (mainVid) {
          mainVid.classList.add("hidden");
          mainVid.style.setProperty("display", "none", "important");
          try { mainVid.pause(); } catch (e) {}
        }
        if (mainIframe) {
          mainIframe.classList.remove("hidden");
          mainIframe.style.setProperty("display", "block", "important");
          let embedUrl = activeVid.url || "";
          if (activeVid.type === "youtube" && activeVid.externalId) {
            embedUrl = "https://www.youtube.com/embed/" + activeVid.externalId + "?autoplay=1&rel=0";
          } else if (activeVid.type === "vimeo" && activeVid.externalId) {
            embedUrl = "https://player.vimeo.com/video/" + activeVid.externalId + "?autoplay=1";
          }
          if (mainIframe.src !== embedUrl) {
            mainIframe.src = embedUrl;
          }
        }
      }
    } else {
      stopProductVideoPlayback();
      if (prevArrowBtn) prevArrowBtn.classList.remove("hidden");
      if (nextArrowBtn) nextArrowBtn.classList.remove("hidden");
      if (mainVid) {
        mainVid.classList.add("hidden");
        mainVid.style.setProperty("display", "none", "important");
      }
      if (mainIframe) {
        mainIframe.classList.add("hidden");
        mainIframe.style.setProperty("display", "none", "important");
      }
      mainImg.classList.remove("hidden");
      mainImg.style.setProperty("display", "block", "important");
      mainImg.src = currentSlide.url;

      // Apply side-by-side sliding animation
      mainImg.classList.remove("go-slide-next", "go-slide-prev");
      void mainImg.offsetWidth;
      if (slideDirection === "prev") {
        mainImg.classList.add("go-slide-prev");
      } else {
        mainImg.classList.add("go-slide-next");
      }
      mainImg.style.filter = "none";
      mainImg.style.transform = "none";
    }

    // Update active variant index if current image matches a specific variant
    if (currentSlide.variantIdx >= 0) {
      state.activeVariantIdx = currentSlide.variantIdx;
    }
    const variants = Array.isArray(prod.variants) && prod.variants.length > 0 ? prod.variants : [{ title: "Default", imgKey: prod.imgKey }];
    const activeVar = variants[state.activeVariantIdx] || variants[0];



    // Render slide dots
    const dotsWrap = document.getElementById("product-slide-dots");
    if (dotsWrap) {
      if (totalImgCount > 1 && state.activeMediaMode !== "video") {
        dotsWrap.innerHTML = allImages.map((imgItem, idx) => `
          <button type="button" data-slide-dot="${idx}"
            class="h-2 rounded-full transition-all duration-300 ${idx === state.activeGalleryIdx ? 'w-6 bg-amber-400 shadow-sm' : 'w-2 bg-white/60 hover:bg-white'}"
            title="Photo ${idx + 1} of ${totalImgCount}">
          </button>
        `).join("");
        dotsWrap.querySelectorAll("[data-slide-dot]").forEach(dot => {
          dot.addEventListener("click", () => {
            productGalleryPausedUntil = Date.now() + 6500;
            const targetIdx = parseInt(dot.dataset.slideDot, 10);
            const dir = targetIdx >= state.activeGalleryIdx ? "next" : "prev";
            state.activeGalleryIdx = targetIdx;
            state.activeMediaMode = "photo";
            renderSingleProductGallery(prod, dir);
          });
        });
      } else if (hasVideo && prodVideos.length > 1 && state.activeMediaMode === "video") {
        dotsWrap.innerHTML = prodVideos.map((vItem, vIdx) => `
          <button type="button" data-vid-dot="${vIdx}"
            class="h-2 rounded-full transition-all duration-300 ${vIdx === state.activeVideoIdx ? 'w-6 bg-amber-400 shadow-sm' : 'w-2 bg-white/60 hover:bg-white'}"
            title="Video ${vIdx + 1} of ${prodVideos.length}">
          </button>
        `).join("");
        dotsWrap.querySelectorAll("[data-vid-dot]").forEach(dot => {
          dot.addEventListener("click", () => {
            productGalleryPausedUntil = Date.now() + 15000;
            state.activeVideoIdx = parseInt(dot.dataset.vidDot, 10) || 0;
            state.activeMediaMode = "video";
            renderSingleProductGallery(prod);
          });
        });
      } else {
        dotsWrap.innerHTML = "";
      }
    }

    // Colorway dropdown
    const colorSelect = document.getElementById("colorway-select");
    if (colorSelect) {
      if (colorSelect.options.length !== variants.length) {
        colorSelect.innerHTML = variants.map((v, idx) => `<option value="${idx}">${v.title}</option>`).join("");
      }
      colorSelect.value = String(state.activeVariantIdx);
    }

    const vPrice = (activeVar && activeVar.price) ? activeVar.price : prod.price;
    const vCompareAt = (activeVar && activeVar.compareAtPrice !== undefined) ? activeVar.compareAtPrice : (prod.compareAtPrice || null);
    const hasStickyCompare = vCompareAt && Number(vCompareAt) > Number(vPrice) + 0.005;
    const mainPrice = document.getElementById("product-main-price");
    const stickyPrice = document.getElementById("sticky-bar-price");
    const stickyImg = document.getElementById("sticky-bar-img");
    if (mainPrice) mainPrice.innerHTML = buildRealAndMrpHtml(vPrice, true, vCompareAt);
    if (stickyPrice) {
      const stickyDispCompare = hasStickyCompare ? vCompareAt : (Number(vPrice) + 1500);
      stickyPrice.innerHTML = `<span class="font-extrabold">₹${formatInrPrice(vPrice)}</span> <span class="text-[11px] font-medium text-zinc-400 line-through ml-1">₹${formatInrPrice(stickyDispCompare)}</span>`;
    }
    if (stickyImg) {
      stickyImg.src = currentSlide.url;
      stickyImg.style.filter = "none";
    }

    // Variant thumbnails strip
    const thumbStrip = document.getElementById("product-thumb-strip");
    if (thumbStrip) {
      const videoThumbHtml = hasVideo ? prodVideos.map((vidItem, vIdx) => {
        const isVidActive = (state.activeMediaMode === "video" && state.activeVideoIdx === vIdx);
        const vidLabel = prodVideos.length > 1 ? ("▶ Video " + (vIdx + 1)) : "▶ Video";
        return `
        <button type="button" data-play-video-idx="${vIdx}"
          class="flex flex-col items-center gap-1 group focus:outline-none"
          title="Watch ${vidLabel}">
          <span class="w-14 h-14 rounded-full overflow-hidden border-2 transition bg-zinc-950 text-amber-400 p-0.5 flex items-center justify-center relative ${isVidActive ? 'border-amber-500 scale-105 shadow-md ring-2 ring-amber-400/50' : 'border-amber-500/50 opacity-90 hover:opacity-100'}">
            <img src="${(vidItem && vidItem.poster) ? vidItem.poster : currentSlide.url}" alt="${vidLabel}" class="w-full h-full object-cover rounded-full opacity-55" />
            <span class="absolute inset-0 flex items-center justify-center text-base font-bold text-amber-300 drop-shadow">▶</span>
          </span>
          <span class="text-[10px] font-bold text-amber-700 max-w-[68px] truncate ${isVidActive ? 'underline' : ''}">${vidLabel}</span>
        </button>`;
      }).join("") : "";

      thumbStrip.innerHTML = videoThumbHtml + variants.map((v, idx) => {
        const isSelected = (state.activeMediaMode !== "video" && idx === state.activeVariantIdx);
        return `
          <button type="button" data-var-idx="${idx}"
            class="flex flex-col items-center gap-1 group focus:outline-none"
            title="${v.title}">
            <span class="w-14 h-14 rounded-full overflow-hidden border-2 transition p-0 flex items-center justify-center ${isSelected ? 'border-amber-500 scale-105 shadow-md ring-2 ring-amber-400/50' : 'border-black/15 opacity-85 hover:opacity-100'}">
              <img src="${getImg(v.thumbImg || v.imgKey)}" alt="${v.title}" class="w-full h-full object-cover rounded-full block" style="filter: ${v.filter || 'none'};" />
            </span>
            <span class="text-[10px] font-medium max-w-[68px] truncate ${isSelected ? 'font-bold underline text-amber-800' : 'opacity-75'}">${v.title}</span>
          </button>
        `;
      }).join("");

      thumbStrip.querySelectorAll("[data-play-video-idx]").forEach(vidBtn => {
        vidBtn.addEventListener("click", () => {
          productGalleryPausedUntil = Date.now() + 15000;
          state.activeVideoIdx = parseInt(vidBtn.dataset.playVideoIdx, 10) || 0;
          state.activeMediaMode = "video";
          renderSingleProductGallery(prod);
        });
      });

      thumbStrip.querySelectorAll("[data-var-idx]").forEach(btn => {
        btn.addEventListener("click", () => {
          productGalleryPausedUntil = Date.now() + 6500;
          const vIdx = parseInt(btn.dataset.varIdx, 10);
          state.activeMediaMode = "photo";
          state.activeVariantIdx = vIdx;
          // Find corresponding slide index in allImages
          const targetSlideIdx = allImages.findIndex(it => it.variantIdx === vIdx);
          state.activeGalleryIdx = targetSlideIdx >= 0 ? targetSlideIdx : 0;
          renderSingleProductGallery(prod, "next");
        });
      });
    }
  }
  function openProductPage(productId, openMorePhotosByDefault, skipScroll, skipHistory) {
    const prod = PRODUCTS.find(p => p.id === productId || p.shopifyId === productId) || PRODUCTS[1];
    // Navigate to real Shopify /products/<handle> URL so OS 2.0 App Blocks (Doran Reviews, etc.) load per product
    const realHandle = prod && (prod.handle || prod.shopifyHandle);
    if (
      realHandle &&
      !skipHistory &&
      (window.location.protocol === "http:" || window.location.protocol === "https:") &&
      !(window.Shopify && window.Shopify.designMode)
    ) {
      const targetProdPath = "/products/" + encodeURIComponent(realHandle);
      if (window.location.pathname !== targetProdPath) {
        let previewQuery = "";
        try {
          const curParams = new URLSearchParams(window.location.search);
          const keep = new URLSearchParams();
          ["pb", "preview_theme_id"].forEach(k => {
            if (curParams.has(k)) keep.set(k, curParams.get(k));
          });
          const qs = keep.toString();
          if (qs) previewQuery = "?" + qs;
        } catch (e) {}
        const navLoader = document.getElementById("gearorbit-nav-loader");
        if (navLoader) navLoader.classList.remove("hidden");
        window.location.href = targetProdPath + previewQuery;
        return;
      }
    }
    state.activeProductId = prod.id;
    state.activeCollection = prod.collection;
    state.activeVariantIdx = 0;
    state.activeGalleryIdx = 0;
    state.activeVideoIdx = 0;
    state.activeMediaMode = "photo";
    const colMeta = COLLECTIONS_META[prod.collection] || COLLECTIONS_META.smarttech;

    const elBack = document.getElementById("back-collection-name");
    const elPill = document.getElementById("product-collection-pill");
    const elSeries = document.getElementById("product-series-label");
    const elTitle = document.getElementById("product-main-title");
    const elDesc = document.getElementById("product-main-desc");
    const elStickyTitle = document.getElementById("sticky-bar-title");

    if (elBack) elBack.textContent = colMeta.title;
    if (elPill) elPill.textContent = colMeta.title;
    if (elSeries) {
      elSeries.textContent = (prod.collection === "techhub") ? "GearOrbit • Tech Hub" : ("GearOrbit • " + colMeta.title);
    }
    // Prevent 1-second flash of previous product's image while new product image loads
    const mainProdImgEl = document.getElementById("product-main-img");
    if (mainProdImgEl) {
      mainProdImgEl.style.transition = "opacity 0.18s ease";
      mainProdImgEl.style.opacity = "0";
      mainProdImgEl.onload = function () {
        const curSrc = mainProdImgEl.getAttribute("src") || "";
        if (
          mainProdImgEl.naturalWidth > 0 &&
          mainProdImgEl.naturalWidth < 450 &&
          mainProdImgEl.getAttribute("data-hd-probed-for") !== curSrc
        ) {
          mainProdImgEl.setAttribute("data-hd-probed-for", curSrc);
          const curProd = PRODUCTS.find(p => p.id === state.activeProductId);
          const candidates = (curProd && Array.isArray(curProd.morePhotos)) ? curProd.morePhotos.slice(0, 12) : [];
          if (candidates.length > 0) {
            let swapped = false;
            candidates.forEach(rawCand => {
              const candUrl = getImg(rawCand);
              if (!candUrl || candUrl === curSrc) return;
              const probe = new Image();
              probe.onload = function () {
                if (!swapped && probe.naturalWidth >= 500 && probe.naturalHeight >= 500) {
                  swapped = true;
                  if ((mainProdImgEl.getAttribute("src") || "") === curSrc) {
                    mainProdImgEl.style.objectFit = "cover";
                    mainProdImgEl.style.padding = "0";
                    mainProdImgEl.style.backgroundColor = "";
                    mainProdImgEl.src = candUrl;
                  }
                }
              };
              probe.src = candUrl;
            });
          }
        }
        if (mainProdImgEl.naturalWidth > 0 && mainProdImgEl.naturalWidth < 280) {
          mainProdImgEl.style.objectFit = "contain";
          mainProdImgEl.style.padding = "16px";
          mainProdImgEl.style.backgroundColor = "#FFFFFF";
        } else {
          mainProdImgEl.style.objectFit = "cover";
          mainProdImgEl.style.padding = "0";
          mainProdImgEl.style.backgroundColor = "";
        }
        mainProdImgEl.style.opacity = "1";
      };
      mainProdImgEl.onerror = function () { mainProdImgEl.style.opacity = "1"; };
      mainProdImgEl.removeAttribute("src");
    }
    const thumbStripReset = document.getElementById("product-thumb-strip");
    if (thumbStripReset) thumbStripReset.innerHTML = "";
    if (elTitle) elTitle.textContent = prod.name;
    if (elDesc) elDesc.textContent = prod.desc;
    if (elStickyTitle) elStickyTitle.textContent = prod.name;

    const isGiftCardProd = Boolean(prod.isGiftCard || /gift\s*card|e-gift/i.test(prod.name || ""));
    const colorLabel = document.getElementById("colorway-select-label");
    if (colorLabel) {
      colorLabel.textContent = isGiftCardProd ? "Select Gift Card Value (Denomination)" : "Available Color / Variant";
    }
    const gcBox = document.getElementById("gift-card-customizer-box");
    if (gcBox) {
      if (isGiftCardProd) gcBox.classList.remove("hidden");
      else gcBox.classList.add("hidden");
    }

    const variants = prod.variants || [{ title: "Default", imgKey: prod.imgKey, filter: "none" }];
    const colorSelect = document.getElementById("colorway-select");
    if (colorSelect) {
      colorSelect.innerHTML = variants.map((v, idx) => `<option value="${idx}">${v.title}</option>`).join("");
    }

    renderSingleProductGallery(prod);
    buildProductSpecsHTML(prod);

    state.allSpecsExpanded = false;
    ["morephotos", "features", "benefits", "tech", "care", "return", "shipping"].forEach(k => {
      const pEl = document.getElementById("panel-" + k);
      const cEl = document.getElementById("chev-" + k);
      if (!pEl || !cEl) return;
      if (k === "morephotos" && openMorePhotosByDefault) {
        pEl.classList.remove("hidden");
        cEl.classList.add("open");
      } else {
        pEl.classList.add("hidden");
        cEl.classList.remove("open");
      }
    });
    const toggleBtn = document.getElementById("btn-toggle-all-specs");
    if (toggleBtn) toggleBtn.textContent = "Expand All Specs";

    renderHomeAndRelatedSliders();
    switchPage("product", skipScroll, skipHistory);
  }

  function applyThemeStyles() {
    const p = PRESETS.hybrid;
    const frame = document.getElementById("store-frame");
    const homeBody = document.getElementById("home-body-section");
    if (!frame) return;

    const activeBg = (state.page === "home" && state.preset === "hybrid") ? p.homeBg : state.pageBg;
    const activeCard = (state.page === "home" && state.preset === "hybrid") ? p.homeCard : state.cardBg;
    const activeText = (activeBg.toLowerCase() === "#0f0f12") ? "#F5F3EF" : "#181715";

    document.body.style.backgroundColor = activeBg;
    document.body.style.color = activeText;
    frame.style.backgroundColor = activeBg;
    frame.style.color = activeText;
    if (homeBody) {
      homeBody.style.backgroundColor = activeBg;
      homeBody.style.color = activeText;
    }

    document.querySelectorAll(".store-card").forEach(el => {
      if (!el.classList.contains("bg-white")) {
        el.style.backgroundColor = activeCard;
      }
      el.style.borderColor = "rgba(197, 160, 89, 0.28)";
    });
    // Ensure homepage collection card footers maintain rich contrast
    if (state.page === "home") {
      document.querySelectorAll(".collection-card-title").forEach(el => {
        el.style.color = "#D4AF37";
      });
    }

    document.querySelectorAll(".collection-card-title").forEach(el => {
      el.style.color = (activeBg.toLowerCase() === "#0f0f12") ? "#D4AF37" : activeText;
    });

    document.querySelectorAll(".store-btn-primary").forEach(btn => {
      btn.style.backgroundColor = state.accent;
      btn.style.color = "#111111";
      btn.style.border = p.btnBorder;
    });

    document.querySelectorAll(".store-btn-secondary").forEach(btn => {
      btn.style.backgroundColor = "#141416";
      btn.style.color = "#FFFFFF";
      btn.style.border = p.btnBorder;
    });

    document.querySelectorAll(".slider-arrow").forEach(arr => {
      arr.style.backgroundColor = p.arrowBg;
      arr.style.color = p.arrowText;
    });

    const colTitle = document.getElementById("collection-banner-title");
    const colBread = document.getElementById("collection-banner-breadcrumb");
    if (colTitle) colTitle.style.color = p.bannerTitle;
    if (colBread) colBread.style.color = "#D4D4D8";

    const stat100 = document.getElementById("stat-100-heading");
    if (stat100) stat100.style.color = p.statColor;

    renderCollectionView();
  }

  function switchPage(pageName, skipScroll, skipHistory) {
    if (
      pageName === "home" &&
      !skipHistory &&
      (window.location.protocol === "http:" || window.location.protocol === "https:") &&
      !(window.Shopify && window.Shopify.designMode) &&
      window.location.pathname.indexOf("/products/") === 0
    ) {
      window.location.href = "/";
      return;
    }
    if (pageName !== "product") stopProductVideoPlayback();
    state.page = pageName;
    ["home", "collection", "techhub", "product", "page", "giftcard"].forEach(p => {
      const sec = document.getElementById("view-" + p);
      if (sec) {
        if (p === pageName) sec.classList.remove("hidden");
        else sec.classList.add("hidden");
      }
    });
    const natLauncher = document.getElementById("go-native-loyalty-launcher");
    if (natLauncher) {
      if (pageName === "giftcard") {
        natLauncher.classList.add("hidden");
      } else {
        natLauncher.classList.remove("hidden");
      }
    }
    applyThemeStyles();
    try {
      const isTechMode = (pageName === "techhub") || ((pageName === "product" || pageName === "page") && (state.activeCollection === "techhub" || state.isTechHubSession));
      const hdrSub = document.querySelector("#main-store-header .brand-luxury-sub");
      const ftrSub = document.getElementById("footer-brand-subtitle");
      const ftrNews = document.getElementById("footer-newsletter-heading");
      const hdrWatchLink = document.getElementById("btn-header-techhub");
      const floatTechBtn = document.getElementById("gearorbit-floating-techhub");
      if (isTechMode) {
        if (hdrSub) hdrSub.textContent = "ELECTRONICS & GADGETS";
        if (ftrSub) ftrSub.textContent = "ELECTRONICS & GADGETS";
        if (ftrNews) ftrNews.textContent = "join the tech hub circle";
        if (hdrWatchLink) {
          hdrWatchLink.classList.remove("hidden");
          hdrWatchLink.href = ROOT_URL;
          hdrWatchLink.removeAttribute("target");
          hdrWatchLink.innerHTML = "<span>⌚</span><span>Watch Store</span>";
        }
        if (floatTechBtn) floatTechBtn.classList.add("hidden");
      } else {
        if (hdrSub) hdrSub.textContent = "TIMEPIECES • LUXURY";
        if (ftrSub) ftrSub.textContent = "TIMEPIECES • LUXURY";
        if (ftrNews) ftrNews.textContent = "join the smart circle";
        if (hdrWatchLink) hdrWatchLink.classList.add("hidden");
        if (floatTechBtn) {
          floatTechBtn.classList.remove("hidden");
          const floatLbl = document.getElementById("floating-techhub-label");
          const isCompactPage = (pageName === "product" || pageName === "collection");
          if (floatLbl) {
            if (isCompactPage) {
              floatLbl.classList.add("hidden");
              floatTechBtn.style.padding = "8px";
            } else {
              floatLbl.classList.remove("hidden");
              floatTechBtn.style.padding = "";
            }
          }
        }
      }
    } catch (e) {}
    if (!skipHistory) {
      recordPageNavigation(pageName);
    }
    if (!skipScroll) {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }

  function selectPreset(presetKey) {
    state.preset = presetKey;
    const p = PRESETS.hybrid;
    state.pageBg = p.pageBg;
    state.cardBg = p.cardBg;
    state.accent = p.accent;
    applyThemeStyles();
  }


  // Clean Checkout Manager (Purges any old cached promo codes from localStorage)
  try {
    localStorage.removeItem("gearorbit_display_code");
    localStorage.removeItem("gearorbit_active_code");
  } catch (e) {}

  function normalizeGiftOrDiscountCode(raw) {
    return String(raw || "").replace(/[\s\-]+/g, "").trim().toUpperCase();
  }
  function getSavedDisplayCode() { return ""; }
  function getSavedRedeemCode() { return ""; }
  async function saveAndBindRedeemCode() { return ""; }
  function getCheckoutUrlWithCode() { return "/checkout"; }
  function syncCheckoutLinksWithCode() {
    const chkBtn = document.getElementById("btn-cart-drawer-checkout");
    if (chkBtn) chkBtn.setAttribute("href", "/checkout");
  }

  function isGiftCardCartItem(item) {
    if (!item) return false;
    const t = String(item.product_title || item.title || "").toLowerCase();
    const tp = String(item.product_type || "").toLowerCase();
    return Boolean(item.gift_card || t.includes("gift card") || t.includes("e-gift") || tp.includes("gift card"));
  }

  function setCartDrawerNotice(msg, isError) {
    const noticeEl = document.getElementById("cart-drawer-notice");
    if (!noticeEl) return;
    if (!msg) {
      noticeEl.textContent = "";
      noticeEl.classList.add("hidden");
      return;
    }
    noticeEl.textContent = msg;
    noticeEl.classList.remove("hidden");
    if (isError) {
      noticeEl.className = "mb-4 p-3 rounded-xl border border-red-400/50 bg-red-500/15 text-red-200 text-xs leading-relaxed";
    } else {
      noticeEl.className = "mb-4 p-3 rounded-xl border border-amber-400/50 bg-amber-500/15 text-amber-200 text-xs leading-relaxed";
    }
  }

  function updateCartBadge(countVal) {
    const safeCount = Math.max(0, parseInt(countVal, 10) || 0);
    state.cartCount = safeCount;
    const badge = document.getElementById("cart-badge");
    if (badge) badge.textContent = String(safeCount);
  }

  async function fetchLiveShopifyCart() {
    try {
      const res = await fetch(CART_JS_URL, { headers: { "Accept": "application/json" } });
      if (res.ok) {
        const cartData = await res.json();
        if (cartData && typeof cartData.item_count === "number") {
          updateCartBadge(cartData.item_count);
          return cartData;
        }
      }
    } catch (e) {}
    return (CTX && CTX.cartJson) ? CTX.cartJson : null;
  }

  let isCartMutating = false;
  async function updateCartItemQuantity(lineKey, newQty, rowEl) {
    if (isCartMutating || !lineKey) return;
    const safeQty = Math.max(0, parseInt(newQty, 10) || 0);
    isCartMutating = true;
    const rowBtns = rowEl ? Array.from(rowEl.querySelectorAll("button")) : [];
    rowBtns.forEach(b => { b.disabled = true; b.classList.add("opacity-50"); });
    setCartDrawerNotice("", false);

    try {
      const res = await fetch(CART_CHANGE_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify({ id: lineKey, quantity: safeQty })
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        const errMsg = (data && (data.description || data.message)) || "Unable to update item quantity. Please try again.";
        setCartDrawerNotice(errMsg, true);
        showToast(errMsg);
        await fetchLiveShopifyCart();
        return;
      }
      if (data && typeof data.item_count === "number") {
        updateCartBadge(data.item_count);
      }
      await openCartDrawer();
    } catch (e) {
      const netMsg = "Network error while updating your cart. Please check your connection and try again.";
      setCartDrawerNotice(netMsg, true);
      showToast(netMsg);
    } finally {
      isCartMutating = false;
      rowBtns.forEach(b => { b.disabled = false; b.classList.remove("opacity-50"); });
    }
  }

  let lastFocusedBeforeModal = null;

  async function openCartDrawer(noticeMsg, isErrorNotice) {
    const modal = document.getElementById("cart-drawer-modal");
    const listEl = document.getElementById("cart-drawer-items-list");
    const countEl = document.getElementById("cart-drawer-item-count");
    const totalEl = document.getElementById("cart-drawer-total-price");
    if (!modal) {
      window.location.href = CART_URL;
      return;
    }

    if (modal.classList.contains("hidden")) {
      lastFocusedBeforeModal = document.activeElement;
    }
    modal.classList.remove("hidden");
    const closeBtn = document.getElementById("btn-close-cart-drawer");
    if (closeBtn) closeBtn.focus();

    if (noticeMsg !== undefined) {
      setCartDrawerNotice(noticeMsg, Boolean(isErrorNotice));
    }
    if (listEl) {
      listEl.innerHTML = '<div class="text-center py-8 text-xs text-zinc-400">Loading your shopping cart...</div>';
    }

    const cart = await fetchLiveShopifyCart();
    const items = (cart && Array.isArray(cart.items)) ? cart.items : [];
    const count = (cart && typeof cart.item_count === "number") ? cart.item_count : state.cartCount;
    const totalPrice = (cart && typeof cart.total_price === "number")
      ? (normalizeShopifyMoney(cart.total_price) || 0)
      : 0;
    const cartAlreadyDiscounted = Boolean(cart && typeof cart.total_discount === "number" && cart.total_discount > 0);
    let finalDisplayTotal = totalPrice;
    let originalSubtotal = totalPrice;
    if (cartAlreadyDiscounted) {
      const discAmt = normalizeShopifyMoney(cart.total_discount) || 0;
      originalSubtotal = totalPrice + discAmt;
      finalDisplayTotal = totalPrice;
    }

    if (countEl) countEl.textContent = count + (count === 1 ? " item" : " items");
    if (totalEl) {
      if (finalDisplayTotal < originalSubtotal) {
        totalEl.innerHTML = `<span class="line-through text-zinc-500 text-xs mr-1.5">₹${formatInrPrice(originalSubtotal)}</span><span>₹${formatInrPrice(finalDisplayTotal)}</span>`;
      } else {
        totalEl.textContent = "₹" + formatInrPrice(finalDisplayTotal);
      }
    }
    syncCheckoutLinksWithCode();

    if (items.length === 0) {
      if (listEl) {
        listEl.innerHTML = `
          <div class="text-center py-10 space-y-3">
            <div class="text-3xl">🛍️</div>
            <p class="text-sm font-semibold">Your cart is empty</p>
            <p class="text-xs text-zinc-400">Discover our luxury collection of mechanical &amp; smart timepieces.</p>
            <button type="button" id="btn-drawer-continue-shop" class="mt-2 px-5 py-2 rounded-full text-xs font-bold bg-[#C5A059] text-zinc-950 shadow">
              Explore Watches →
            </button>
          </div>
        `;
        const cBtn = document.getElementById("btn-drawer-continue-shop");
        if (cBtn) {
          cBtn.addEventListener("click", () => {
            closeCartDrawer();
            switchPage("collection");
          });
        }
      }
      return;
    }

    if (listEl) {
      listEl.innerHTML = items.map(item => {
        const pPrice = (typeof item.final_price === "number" ? normalizeShopifyMoney(item.final_price) : normalizeShopifyMoney(item.price)) || 0;
        const lPrice = (typeof item.final_line_price === "number" ? normalizeShopifyMoney(item.final_line_price) : normalizeShopifyMoney(item.line_price)) || (pPrice * item.quantity);
        const imgSrc = (item.image && (item.image.src || item.image)) || getImg("st_1");
        const vTitle = (item.variant_title && item.variant_title !== "Default Title") ? item.variant_title : "";
        return `
          <div class="py-3 flex items-center justify-between gap-3 text-xs" data-line-key="${item.key || item.id}">
            <div class="flex items-center gap-3 min-w-0 flex-1">
              <div class="w-14 h-14 rounded-lg bg-white p-1 border border-white/10 shrink-0 flex items-center justify-center overflow-hidden">
                <img src="${toHDShopifyUrl(imgSrc)}" alt="${item.title}" class="w-full h-full object-contain" />
              </div>
              <div class="min-w-0">
                <h4 class="font-bold text-white truncate text-xs">${item.product_title || item.title}</h4>
                ${vTitle ? `<p class="text-[10px] text-zinc-400 truncate">Option: <span class="text-amber-300">${vTitle}</span></p>` : ''}
                <p class="text-xs font-bold text-[#D4AF37] mt-0.5">₹${formatInrPrice(pPrice)}</p>
              </div>
            </div>
            <div class="flex flex-col items-end gap-1.5 shrink-0">
              <div class="flex items-center rounded-full border border-white/20 bg-zinc-900 px-1.5 py-0.5 text-xs">
                <button type="button" data-qty-change="-1" aria-label="Decrease quantity" class="w-5 h-5 flex items-center justify-center font-bold text-zinc-300 hover:text-white">−</button>
                <span class="px-2 text-[11px] font-bold text-white" data-line-qty>${item.quantity}</span>
                <button type="button" data-qty-change="1" aria-label="Increase quantity" class="w-5 h-5 flex items-center justify-center font-bold text-zinc-300 hover:text-white">+</button>
              </div>
              <div class="flex items-center gap-2 text-[10px]">
                <span class="font-bold text-white">₹${formatInrPrice(lPrice)}</span>
                <button type="button" data-qty-change="remove" aria-label="Remove item" class="text-red-400 hover:underline">✕</button>
              </div>
            </div>
          </div>
        `;
      }).join("");

      listEl.querySelectorAll("[data-line-key]").forEach(row => {
        const key = row.dataset.lineKey;
        const qSpan = row.querySelector("[data-line-qty]");
        const curQ = parseInt(qSpan ? qSpan.textContent : "1", 10) || 1;
        row.querySelectorAll("[data-qty-change]").forEach(btn => {
          btn.addEventListener("click", () => {
            const action = btn.dataset.qtyChange;
            if (action === "remove") {
              updateCartItemQuantity(key, 0, row);
            } else if (action === "1") {
              updateCartItemQuantity(key, curQ + 1, row);
            } else if (action === "-1") {
              updateCartItemQuantity(key, Math.max(0, curQ - 1), row);
            }
          });
        });
      });
    }
  }

  function closeCartDrawer() {
    const modal = document.getElementById("cart-drawer-modal");
    if (modal) modal.classList.add("hidden");
    if (lastFocusedBeforeModal && typeof lastFocusedBeforeModal.focus === "function") {
      try { lastFocusedBeforeModal.focus(); } catch (e) {}
      lastFocusedBeforeModal = null;
    }
  }

  let isAddingToCart = false;
  async function handleAddCart(buyNow) {
    if (isAddingToCart) return;

    // 1. Validate selected product, variant, availability, and quantity (NEVER fall back to PRODUCTS[1]!)
    const prod = PRODUCTS.find(p => p.id === state.activeProductId || p.shopifyId === state.activeProductId);
    if (!prod) {
      showToast("Could not identify the selected product. Please refresh and try again.");
      return;
    }
    const activeVar = Array.isArray(prod.variants) ? prod.variants[state.activeVariantIdx] : null;
    if (!activeVar || !activeVar.id) {
      showToast("This option is currently unavailable for online checkout. Please select another option or refresh.");
      return;
    }
    if (activeVar.available === false) {
      showToast("Sorry, this variant is currently sold out. Please select another option.");
      return;
    }
    const requestedQty = parseInt(state.qty, 10);
    if (!isFinite(requestedQty) || requestedQty < 1) {
      showToast("Please select a valid quantity (at least 1).");
      return;
    }

    const vLabel = activeVar.title ? (" (" + activeVar.title + ")") : "";
    const isGiftCardProd = Boolean(prod.isGiftCard || /gift\s*card|e-gift/i.test(prod.name || ""));
    const lineProperties = {};
    if (isGiftCardProd) {
      const rName = (document.getElementById("gc-recipient-name")?.value || "").trim();
      const rEmail = (document.getElementById("gc-recipient-email")?.value || "").trim();
      const sName = (document.getElementById("gc-sender-name")?.value || "").trim();
      const gMsg = (document.getElementById("gc-custom-message")?.value || "").trim();
      if (rName) lineProperties["Recipient Name"] = rName;
      if (rEmail) {
        lineProperties["Recipient Email"] = rEmail;
        lineProperties["__shopify_send_gift_card_to_recipient"] = "on";
      }
      if (sName) lineProperties["Sender Name"] = sName;
      if (gMsg) lineProperties["Gift Message"] = gMsg;
    }

    const btnAdd = document.getElementById("btn-add-cart");
    const btnBuy = document.getElementById("btn-buy-now");
    const btnStickyAdd = document.getElementById("btn-sticky-add");
    const actionBtns = [btnAdd, btnBuy, btnStickyAdd].filter(Boolean);
    const savedLabels = actionBtns.map(b => b.textContent);

    isAddingToCart = true;
    actionBtns.forEach(b => {
      b.disabled = true;
      b.classList.add("opacity-60", "cursor-not-allowed");
    });
    if (buyNow && btnBuy) btnBuy.textContent = "Processing...";
    else if (!buyNow && btnAdd) btnAdd.textContent = "Adding...";

    try {
      const payload = {
        items: [
          Object.keys(lineProperties).length > 0
            ? { id: activeVar.id, quantity: requestedQty, properties: lineProperties }
            : { id: activeVar.id, quantity: requestedQty }
        ]
      };

      const res = await fetch(CART_ADD_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => null);

      if (!res.ok) {
        const errMsg = (data && (data.description || data.message)) || "Unable to add this item to your cart. Please try again.";
        showToast(errMsg);
        return;
      }

      // Refresh authoritative cart state from server AFTER confirmed add
      const liveCart = await fetchLiveShopifyCart();
      const cartItems = (liveCart && Array.isArray(liveCart.items)) ? liveCart.items : [];
      const hasGiftCardInCart = cartItems.some(isGiftCardCartItem);
      const hasRegularInCart = cartItems.some(it => !isGiftCardCartItem(it));

      if (buyNow) {
        // Non-destructive handling for mixed gift-card + regular-product carts (NEVER silently remove items)
        if (hasGiftCardInCart && hasRegularInCart) {
          showToast("Added to cart! Please review your mixed gift-card & product bag.");
          await openCartDrawer(
            "Your cart contains both a gift card and regular items. All items have been kept in your bag—please review before checkout, or remove an item manually if your payment option requires separate orders.",
            false
          );
          return;
        }
        window.location.href = getCheckoutUrlWithCode();
        return;
      }

      showToast("Added " + prod.name + vLabel + " to cart!");
      await openCartDrawer("", false);
    } catch (e) {
      showToast("Network error while adding to cart. Please check your connection and try again.");
    } finally {
      isAddingToCart = false;
      actionBtns.forEach((b, idx) => {
        b.disabled = false;
        b.classList.remove("opacity-60", "cursor-not-allowed");
        b.textContent = savedLabels[idx];
      });
    }
  }

  document.addEventListener("DOMContentLoaded", function() {
    const staticImgMap = {
      "img-col-smarttech": "smarttech",
      "img-col-luxe": "luxe",
      "img-col-sport": "sport",
      "img-col-couple": "couple",
      "img-col-women": "women",
      "img-col-men": "men",
      "img-col-classic": "classic"
    };
    Object.entries(staticImgMap).forEach(([elId, key]) => {
      const el = document.getElementById(elId);
      if (el && getImg(key)) el.src = getImg(key);
    });

    const badge = document.getElementById("cart-badge");
    if (badge) badge.textContent = state.cartCount;

    // Mobile Menu Drawer handlers
    const mobDrawer = document.getElementById("mobile-nav-drawer");
    const btnCloseDrawer = document.getElementById("btn-close-drawer");
    const mobMenu = document.getElementById("btn-mobile-menu");
    if (mobMenu && mobDrawer) {
      mobMenu.addEventListener("click", () => mobDrawer.classList.remove("hidden"));
    }
    if (btnCloseDrawer && mobDrawer) {
      btnCloseDrawer.addEventListener("click", () => mobDrawer.classList.add("hidden"));
      mobDrawer.addEventListener("click", (e) => {
        if (e.target.id === "mobile-nav-drawer") mobDrawer.classList.add("hidden");
      });
    }
    document.querySelectorAll("[data-drawer-nav]").forEach(btn => {
      btn.addEventListener("click", () => {
        if (mobDrawer) mobDrawer.classList.add("hidden");
        const target = btn.dataset.drawerNav;
        if (target === "techhub") {
          openTechHubCollection();
        } else if (target === "home") {
          switchPage("home");
        } else {
          state.activeCollection = target;
          state.filter = "all";
          switchPage("collection");
        }
      });
    });

    const btnCloseLb = document.getElementById("btn-close-lightbox");
    const lbModal = document.getElementById("lightbox-modal");
    const zoomTrig = document.getElementById("main-img-zoom-trigger");
    if (btnCloseLb && lbModal) {
      btnCloseLb.addEventListener("click", () => closeLightboxModal(false));
      lbModal.addEventListener("click", (e) => {
        if (e.target.id === "lightbox-modal") closeLightboxModal(false);
      });
    }
    if (zoomTrig) {
      zoomTrig.addEventListener("click", (e) => {
        if (state.activeMediaMode === "video") return;
        if (e && e.target && e.target.closest && e.target.closest("video, iframe")) return;
        const src = document.getElementById("product-main-img").src;
        const title = document.getElementById("product-main-title").textContent;
        openLightbox(src, title);
      });
    }

    const jumpBtn = document.getElementById("btn-jump-more-photos");
    if (jumpBtn) {
      jumpBtn.addEventListener("click", () => {
        const panel = document.getElementById("panel-morephotos");
        const chev = document.getElementById("chev-morephotos");
        if (panel) panel.classList.remove("hidden");
        if (chev) chev.classList.add("open");
        const anchor = document.getElementById("specs-section-anchor");
        if (anchor) anchor.scrollIntoView({ behavior: "smooth" });
      });
    }

    const colorSelect = document.getElementById("colorway-select");
    if (colorSelect) {
      colorSelect.addEventListener("change", (e) => {
        const prod = PRODUCTS.find(p => p.id === state.activeProductId) || PRODUCTS[1];
        state.activeMediaMode = "photo";
        state.activeVariantIdx = parseInt(e.target.value, 10) || 0;
        const allImgs = getAllProductImagesList(prod);
        const tIdx = allImgs.findIndex(it => it.variantIdx === state.activeVariantIdx);
        state.activeGalleryIdx = tIdx >= 0 ? tIdx : 0;
        renderSingleProductGallery(prod, "next");
        const activeVar = (prod.variants || [])[state.activeVariantIdx];
        if (activeVar) showToast("Variant selected: " + activeVar.title);
      });
    }

    document.querySelectorAll(".spec-dropdown-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        const key = btn.dataset.spec;
        const panel = document.getElementById("panel-" + key);
        const chev = document.getElementById("chev-" + key);
        if (!panel || !chev) return;
        const isHidden = panel.classList.contains("hidden");
        if (isHidden) {
          panel.classList.remove("hidden");
          chev.classList.add("open");
        } else {
          panel.classList.add("hidden");
          chev.classList.remove("open");
        }
      });
    });

    const toggleAllBtn = document.getElementById("btn-toggle-all-specs");
    if (toggleAllBtn) {
      toggleAllBtn.addEventListener("click", () => {
        state.allSpecsExpanded = !state.allSpecsExpanded;
        ["morephotos", "features", "benefits", "tech", "care", "return", "shipping"].forEach(k => {
          const panel = document.getElementById("panel-" + k);
          const chev = document.getElementById("chev-" + k);
          if (!panel || !chev) return;
          if (state.allSpecsExpanded) {
            panel.classList.remove("hidden");
            chev.classList.add("open");
          } else {
            panel.classList.add("hidden");
            chev.classList.remove("open");
          }
        });
        toggleAllBtn.textContent = state.allSpecsExpanded ? "Collapse All Specs" : "Expand All Specs";
      });
    }

    const logoHome = document.getElementById("btn-logo-home");
    function openTechHubCollection() {
      state.activeCollection = "techhub";
      state.techSubFilter = "all";
      state.techPriceFilter = "all";
      renderTechHubView();
      switchPage("techhub");
    }

    document.querySelectorAll(".techhub-price-chip").forEach(btn => {
      btn.addEventListener("click", () => {
        state.techPriceFilter = btn.dataset.techPrice || "all";
        renderTechHubView();
      });
    });
    const thSort = document.getElementById("techhub-sort-select");
    if (thSort) {
      thSort.addEventListener("change", () => {
        state.techSort = thSort.value || "featured";
        renderTechHubView();
      });
    }
    // Header & Homepage Tech Hub links use native <a href="/?view=techhub" target="_blank"> to open a new browser tab
    document.querySelectorAll(".techhub-sub-chip").forEach(btn => {
      btn.addEventListener("click", () => {
        state.techSubFilter = btn.dataset.techSub || "all";
        renderTechHubView();
      });
    });
    const hdrSearch = document.getElementById("btn-header-search");
    const hdrCart = document.getElementById("btn-header-cart");
    // 3-Poster Auto-Sliding Hero Banner controls
    // 3-Slide Auto-Sliding Luxury Electronics Poster Carousel (Homepage & Tech Hub Page)
    (function initTechHubPosters() {
      const homeImg = document.getElementById("home-techhub-slide-img");
      const pageImg = document.getElementById("page-techhub-slide-img");
      const homeDots = Array.from(document.querySelectorAll("[data-th-home-dot]"));
      const pageDots = Array.from(document.querySelectorAll("[data-th-page-dot]"));
      const btnPrev = document.getElementById("btn-th-home-prev");
      const btnNext = document.getElementById("btn-th-home-next");
      let thIdx = 0;

      function getSlidesFor(imgEl) {
        if (!imgEl) return [];
        return [imgEl.dataset.slide0, imgEl.dataset.slide1, imgEl.dataset.slide2].filter(Boolean);
      }
      function updateDots(dots, activeI) {
        dots.forEach((d, idx) => {
          if (idx === activeI) {
            d.className = "w-5 h-1.5 rounded-full bg-[#D4AF37] transition-all";
          } else {
            d.className = "w-1.5 h-1.5 rounded-full bg-white/50 transition-all";
          }
        });
      }
      function setSlide(nextI) {
        thIdx = ((nextI % 3) + 3) % 3;
        [homeImg, pageImg].forEach(imgEl => {
          const sl = getSlidesFor(imgEl);
          if (imgEl && sl[thIdx]) {
            imgEl.style.opacity = "0.35";
            imgEl.src = sl[thIdx];
            setTimeout(() => { imgEl.style.opacity = "1"; }, 120);
          }
        });
        updateDots(homeDots, thIdx);
        updateDots(pageDots, thIdx);
      }
      homeDots.forEach(d => d.addEventListener("click", () => setSlide(parseInt(d.dataset.thHomeDot, 10) || 0)));
      pageDots.forEach(d => d.addEventListener("click", () => setSlide(parseInt(d.dataset.thPageDot, 10) || 0)));
      if (btnPrev) btnPrev.addEventListener("click", () => setSlide(thIdx - 1));
      if (btnNext) btnNext.addEventListener("click", () => setSlide(thIdx + 1));
      if (homeImg || pageImg) {
        setInterval(() => setSlide(thIdx + 1), 4200);
      }
    })();

    const btnHeroPrev = document.getElementById("btn-hero-prev");
    const btnHeroNext = document.getElementById("btn-hero-next");
    const heroContainer = document.getElementById("hero-slider-container");

    if (btnHeroPrev) {
      btnHeroPrev.addEventListener("click", () => {
        heroPausedUntil = Date.now() + 7000;
        setHeroSlide(activeHeroIdx - 1, "prev");
      });
    }
    if (btnHeroNext) {
      btnHeroNext.addEventListener("click", () => {
        heroPausedUntil = Date.now() + 7000;
        setHeroSlide(activeHeroIdx + 1, "next");
      });
    }
    document.querySelectorAll("[data-hero-dot]").forEach(dot => {
      dot.addEventListener("click", () => {
        heroPausedUntil = Date.now() + 7000;
        const target = parseInt(dot.dataset.heroDot, 10);
        setHeroSlide(target, target >= activeHeroIdx ? "next" : "prev");
      });
    });
    if (heroContainer) {
      heroContainer.addEventListener("mouseenter", () => { heroPausedUntil = Date.now() + 10000; });
      heroContainer.addEventListener("touchstart", () => { heroPausedUntil = Date.now() + 10000; }, { passive: true });
    }

    // Auto-slide Hero Banners every 3.5 seconds when on homepage
    setInterval(() => {
      const now = Date.now();
      if (state.page === "home" && now >= heroPausedUntil) {
        setHeroSlide(activeHeroIdx + 1, "next");
      }
    }, 3500);

    setHeroSlide(0);

    const heroExp = document.getElementById("btn-hero-explore");
    const backHome = document.getElementById("btn-back-home-collections");
    const backCol = document.getElementById("btn-back-to-collection");

    if (logoHome) logoHome.addEventListener("click", () => switchPage("home"));
    const searchModal = document.getElementById("search-modal");
    const searchInput = document.getElementById("search-modal-input");
    const searchClearBtn = document.getElementById("btn-clear-search-input");
    const searchCloseBtn = document.getElementById("btn-close-search-modal");
    const searchResultsList = document.getElementById("search-results-list");
    const searchResultsCount = document.getElementById("search-results-count");
    const searchViewAllBtn = document.getElementById("btn-search-view-all-col");

    function renderSearchModalResults(queryText) {
      if (!searchResultsList) return;
      PRODUCTS = deduplicateCatalog(PRODUCTS);
      const q = String(queryText || "").trim().toLowerCase();
      if (searchClearBtn) {
        if (q.length > 0) searchClearBtn.classList.remove("hidden");
        else searchClearBtn.classList.add("hidden");
      }
      const isTechSearch = (state.page === "techhub") || (state.page === "product" && state.activeCollection === "techhub");
      const scopedCatalog = PRODUCTS.filter(item => !window.GEARORBIT_PRODUCT_FILTER.isExcluded(item) &&
        (isTechSearch ? item.collection === "techhub" : item.collection !== "techhub"));
      let matched = scopedCatalog;
      if (q.length > 0) {
        matched = scopedCatalog.filter(item => {
          const colMeta = COLLECTIONS_META[item.collection] || COLLECTIONS_META.smarttech;
          const tagStr = Array.isArray(item.tags) ? item.tags.join(" ") : "";
          const hay = (item.name + " " + (item.desc || "") + " " + item.collection + " " + colMeta.title + " " + (item.category || "") + " " + tagStr + " " + String(item.price)).toLowerCase();
          return hay.includes(q);
        });
      }
      const displayList = matched.slice(0, 16);
      const itemNoun = isTechSearch ? "electronic" : "timepiece";
      if (searchResultsCount) {
        searchResultsCount.textContent = q.length > 0
          ? `Found ${matched.length} ${itemNoun}${matched.length === 1 ? "" : "s"} for "${queryText.trim()}"`
          : `Showing ${displayList.length} of ${scopedCatalog.length} available ${itemNoun}s`;
      }
      if (displayList.length === 0) {
        const emptyTitle = isTechSearch ? `No electronics found matching "${queryText}"` : `No watches found matching "${queryText}"`;
        const emptyHint = isTechSearch ? "Try searching for Projector, Speaker, Tracker, Tablet, Laptop, or Charger." : "Try searching for Smartwatch, Mechanical, Luxe, Couple, Women, Men, or Sport.";
        const resetLabel = isTechSearch ? "Show All Electronics" : "Show All Watches";
        searchResultsList.innerHTML = `
          <div class="col-span-full text-center py-8 px-4 rounded-2xl bg-white/5 border border-white/10">
            <p class="text-sm font-bold text-white mb-1">${emptyTitle}</p>
            <p class="text-xs text-zinc-400 mb-3">${emptyHint}</p>
            <button type="button" id="btn-reset-search-modal" class="px-4 py-1.5 rounded-full text-xs font-bold bg-[#C5A059] text-zinc-950">${resetLabel}</button>
          </div>
        `;
        const resetBtn = document.getElementById("btn-reset-search-modal");
        if (resetBtn) {
          resetBtn.addEventListener("click", () => {
            if (searchInput) searchInput.value = "";
            renderSearchModalResults("");
          });
        }
        return;
      }
      searchResultsList.innerHTML = displayList.map(item => {
        const colMeta = COLLECTIONS_META[item.collection] || COLLECTIONS_META.smarttech;
        return `
          <div class="flex items-center gap-3 p-2.5 rounded-2xl bg-[#1A1A22] hover:bg-[#22222C] border border-amber-500/25 hover:border-amber-500/60 cursor-pointer transition" data-search-product-id="${item.id}">
            <div class="w-16 h-16 rounded-xl p-0 shrink-0 flex items-center justify-center overflow-hidden">
              <img src="${getImg(item.imgKey)}" alt="${item.name}" loading="lazy" loading="lazy" decoding="async" class="w-full h-full object-cover block" />
            </div>
            <div class="min-w-0 flex-1">
              <span class="text-[9px] uppercase tracking-wider text-[#D4AF37] font-bold block truncate">${colMeta.title}</span>
              <h4 class="text-xs font-bold text-white line-clamp-2 leading-snug">${item.name}</h4>
              <div class="flex items-center justify-between mt-1.5">
                <span class="inline-flex items-baseline gap-1.5 flex-wrap"><span class="text-xs font-extrabold text-amber-300">₹${formatInrPrice(item.price)}</span><span class="text-[10px] font-medium text-zinc-400 line-through">₹${formatInrPrice((item.compareAtPrice && Number(item.compareAtPrice) > Number(item.price) + 0.005) ? item.compareAtPrice : (Number(item.price) + 1500))}</span></span>
                <span class="text-[10px] font-bold px-2.5 py-0.5 rounded-full bg-[#C5A059] text-zinc-950">View →</span>
              </div>
            </div>
          </div>
        `;
      }).join("");

      searchResultsList.querySelectorAll("[data-search-product-id]").forEach(card => {
        card.addEventListener("click", () => {
          const pid = parseInt(card.dataset.searchProductId, 10);
          if (searchModal) searchModal.classList.add("hidden");
          openProductPage(pid, false);
        });
      });
    }

    function openSearchModal() {
      if (!searchModal) {
        switchPage("collection");
        return;
      }
      searchModal.classList.remove("hidden");
      renderSearchModalResults(searchInput ? searchInput.value : "");
      if (searchInput) {
        setTimeout(() => searchInput.focus(), 60);
      }
    }

    function closeSearchModal() {
      if (searchModal) searchModal.classList.add("hidden");
    }

    if (hdrSearch) {
      hdrSearch.addEventListener("click", openSearchModal);
    }
    if (searchCloseBtn) {
      searchCloseBtn.addEventListener("click", closeSearchModal);
    }
    if (searchModal) {
      searchModal.addEventListener("click", (e) => {
        if (e.target.id === "search-modal") closeSearchModal();
      });
    }
    if (searchInput) {
      searchInput.addEventListener("input", (e) => {
        renderSearchModalResults(e.target.value);
      });
      searchInput.addEventListener("keydown", (e) => {
        if (e.key === "Escape") closeSearchModal();
      });
    }
    if (searchClearBtn && searchInput) {
      searchClearBtn.addEventListener("click", () => {
        searchInput.value = "";
        renderSearchModalResults("");
        searchInput.focus();
      });
    }
    document.querySelectorAll("[data-search-tag]").forEach(tagBtn => {
      tagBtn.addEventListener("click", () => {
        const tagVal = tagBtn.dataset.searchTag || "";
        if (searchInput) searchInput.value = tagVal;
        renderSearchModalResults(tagVal);
      });
    });
    if (searchViewAllBtn) {
      searchViewAllBtn.addEventListener("click", () => {
        closeSearchModal();
        state.filter = "all";
        switchPage("collection");
      });
    }

    if (hdrCart) hdrCart.addEventListener("click", () => {
      openCartDrawer();
    });

    const btnCloseCartDrawer = document.getElementById("btn-close-cart-drawer");
    const cartDrawerModal = document.getElementById("cart-drawer-modal");
    if (btnCloseCartDrawer) {
      btnCloseCartDrawer.addEventListener("click", closeCartDrawer);
    }
    if (cartDrawerModal) {
      cartDrawerModal.addEventListener("click", (e) => {
        if (e.target.id === "cart-drawer-modal") closeCartDrawer();
      });
    }
    if (heroExp) heroExp.addEventListener("click", () => {
      state.activeCollection = "smarttech";
      state.filter = "all";
      switchPage("collection");
    });
    if (backHome) backHome.addEventListener("click", () => switchPage("home"));
    if (backCol) backCol.addEventListener("click", () => switchPage("collection"));

    document.querySelectorAll("[data-goto]").forEach(el => {
      el.addEventListener("click", (e) => {
        if (el.tagName === "A") e.preventDefault();
        if (el.dataset.collection) {
          state.activeCollection = el.dataset.collection;
          state.filter = "all";
        }
        switchPage("collection");
      });
    });

    document.querySelectorAll(".faq-toggle").forEach(btn => {
      btn.addEventListener("click", () => {
        const faqId = btn.dataset.faq;
        const ans = document.getElementById("faq-ans-" + faqId);
        const icon = document.getElementById("faq-icon-" + faqId);
        if (ans) {
          const isHidden = ans.classList.toggle("hidden");
          if (icon) {
            if (isHidden) icon.classList.remove("rotate-180");
            else icon.classList.add("rotate-180");
          }
        }
      });
    });

    document.querySelectorAll(".filter-chip").forEach(chip => {
      chip.addEventListener("click", () => {
        state.filter = chip.dataset.filter;
        renderCollectionView();
      });
    });

    const sortSel = document.getElementById("sort-select");
    if (sortSel) {
      sortSel.addEventListener("change", (e) => {
        state.sort = e.target.value;
        renderCollectionView();
      });
    }

    const qMinus = document.getElementById("btn-qty-minus");
    const qPlus = document.getElementById("btn-qty-plus");
    const qVal = document.getElementById("qty-value");
    if (qMinus && qVal) {
      qMinus.addEventListener("click", () => {
        state.qty = Math.max(1, state.qty - 1);
        qVal.textContent = state.qty;
      });
    }
    if (qPlus && qVal) {
      qPlus.addEventListener("click", () => {
        state.qty += 1;
        qVal.textContent = state.qty;
      });
    }

    const btnAdd = document.getElementById("btn-add-cart");
    const btnStickyAdd = document.getElementById("btn-sticky-add");
    const btnBuy = document.getElementById("btn-buy-now");
    if (btnAdd) btnAdd.addEventListener("click", () => handleAddCart(false));
    if (btnStickyAdd) btnStickyAdd.addEventListener("click", () => handleAddCart(false));
    if (btnBuy) btnBuy.addEventListener("click", () => handleAddCart(true));

    const prevImg = document.getElementById("btn-prev-img");
    const nextImg = document.getElementById("btn-next-img");
    if (prevImg) {
      prevImg.addEventListener("click", () => {
        productGalleryPausedUntil = Date.now() + 12000;
        const prod = PRODUCTS.find(p => p.id === state.activeProductId) || PRODUCTS[0];
        const vids = Array.isArray(prod.videos) ? prod.videos : [];
        if (state.activeMediaMode === "video" && vids.length > 1) {
          state.activeVideoIdx = (state.activeVideoIdx - 1 + vids.length) % vids.length;
          renderSingleProductGallery(prod, "prev");
          return;
        }
        const allImgs = getAllProductImagesList(prod);
        const total = Math.max(1, allImgs.length);
        state.activeMediaMode = "photo";
        state.activeGalleryIdx = (state.activeGalleryIdx - 1 + total) % total;
        renderSingleProductGallery(prod, "prev");
      });
    }
    if (nextImg) {
      nextImg.addEventListener("click", () => {
        productGalleryPausedUntil = Date.now() + 12000;
        const prod = PRODUCTS.find(p => p.id === state.activeProductId) || PRODUCTS[0];
        const vids = Array.isArray(prod.videos) ? prod.videos : [];
        if (state.activeMediaMode === "video" && vids.length > 1) {
          state.activeVideoIdx = (state.activeVideoIdx + 1) % vids.length;
          renderSingleProductGallery(prod, "next");
          return;
        }
        const allImgs = getAllProductImagesList(prod);
        const total = Math.max(1, allImgs.length);
        state.activeMediaMode = "photo";
        state.activeGalleryIdx = (state.activeGalleryIdx + 1) % total;
        renderSingleProductGallery(prod, "next");
      });
    }

    const newsletterForm = document.getElementById("gearorbit-newsletter-form");
    if (newsletterForm) {
      newsletterForm.addEventListener("submit", (e) => {
        const emailInput = document.getElementById("gearorbit-newsletter-email");
        const errEl = document.getElementById("gearorbit-newsletter-client-error");
        const val = (emailInput ? emailInput.value : "").trim();
        const isValidEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val);
        if (!isValidEmail) {
          e.preventDefault();
          if (errEl) {
            errEl.textContent = "Please enter a valid email address (for example, name@example.com).";
            errEl.classList.remove("hidden");
          }
          if (emailInput) {
            emailInput.setAttribute("aria-invalid", "true");
            emailInput.focus();
          }
          return;
        }
        if (errEl) {
          errEl.textContent = "";
          errEl.classList.add("hidden");
        }
        if (emailInput) emailInput.removeAttribute("aria-invalid");
      });
    }



    // Accessible Escape-to-close for all dialogs & drawers
    document.addEventListener("keydown", (e) => {
      if (e.key !== "Escape") return;
      const cartMod = document.getElementById("cart-drawer-modal");
      if (cartMod && !cartMod.classList.contains("hidden")) {
        closeCartDrawer();
        return;
      }
      const searchMod = document.getElementById("search-modal");
      if (searchMod && !searchMod.classList.contains("hidden")) {
        searchMod.classList.add("hidden");
        const hdrSearchBtn = document.getElementById("btn-header-search");
        if (hdrSearchBtn) hdrSearchBtn.focus();
        return;
      }
      const lbMod = document.getElementById("lightbox-modal");
      if (lbMod && !lbMod.classList.contains("hidden")) {
        closeLightboxModal(false);
        return;
      }
      const mobDrw = document.getElementById("mobile-nav-drawer");
      if (mobDrw && !mobDrw.classList.contains("hidden")) {
        mobDrw.classList.add("hidden");
        const mobMenuBtn = document.getElementById("btn-mobile-menu");
        if (mobMenuBtn) mobMenuBtn.focus();
      }
    });

    // Global event delegation for any "Submit A Ticket" link anywhere in the store
    document.addEventListener("click", (e) => {
      const tktLink = e.target.closest('[data-open-ticket="true"], [data-policy-page="ticket"], a[href*="submit-a-ticket"], a[href*="submit-ticket"]');
      if (tktLink) {
        e.preventDefault();
        if (mobDrawer) mobDrawer.classList.add("hidden");
        openPolicyPage("ticket", false, false);
      }
    });

    // Policy page link handlers (Footer, Drawer Menu & Quick Switcher)
    const backFromPage = document.getElementById("btn-back-from-page");
    if (backFromPage) {
      backFromPage.addEventListener("click", () => switchPage("home"));
    }
    document.querySelectorAll("[data-policy-page]").forEach(link => {
      link.addEventListener("click", (e) => {
        e.preventDefault();
        if (mobDrawer) mobDrawer.classList.add("hidden");
        const pKey = link.dataset.policyPage;
        openPolicyPage(pKey, false, false);
      });
    });

    // Initialize clean production storefront view without pushing intermediate history states
    const framePreset = document.getElementById("store-frame")?.dataset?.sectionPreset;
    state.preset = "hybrid";
    openProductPage(state.activeProductId, false, true, true);
    selectPreset("hybrid");
    if (initialPage === "page") {
      openPolicyPage(state.activePolicyKey, true, true);
    } else if (initialPage === "giftcard") {
      switchPage("home", true, true);
    } else if (initialPage === "techhub") {
      renderTechHubView();
      switchPage("techhub", true, true);
      // Brand the standalone Tech Hub browser tab cleanly
      try {
        document.title = "GearOrbit Tech Hub — Electronics & Smart Gadgets";
        const hdrSub = document.querySelector("#main-store-header .brand-luxury-sub");
        if (hdrSub) hdrSub.textContent = "ELECTRONICS & GADGETS";
        const hdrLink = document.getElementById("btn-header-techhub");
        if (hdrLink) {
          hdrLink.classList.remove("hidden");
          hdrLink.href = "/";
          hdrLink.removeAttribute("target");
          hdrLink.innerHTML = "<span>⌚</span><span>Watch Store</span>";
          hdrLink.title = "Return to GearOrbit Watch Store";
        }
        const floatBtn = document.getElementById("gearorbit-floating-techhub");
        if (floatBtn) {
          floatBtn.classList.add("hidden");
        }
      } catch (e) {}
    } else if (initialPage !== "product") {
      switchPage(initialPage, true, true);
    }

    // Seed initial browser history stack so Back button always navigates inside the store first
    const existingHist = window.history.state;
    if (!existingHist || !existingHist.gearorbit) {
      if (initialPage === "techhub") {
        safeReplaceState(buildHistoryState({ page: "techhub" }), "/?view=techhub");
      } else if (initialPage === "home") {
        safeReplaceState(buildHistoryState({ page: "home" }), state.isTechHubSession ? "/?view=techhub" : buildStateUrl("home"));
      } else if (initialPage === "collection") {
        safeReplaceState(buildHistoryState({ page: "home" }), buildStateUrl("home"));
        safePushState(buildHistoryState({ page: "collection" }), buildStateUrl("collection"));
      } else if (initialPage === "product") {
        if (state.activeCollection === "techhub") {
          safeReplaceState(buildHistoryState({ page: "techhub", activeCollection: "techhub" }), "/?view=techhub");
          safePushState(buildHistoryState({ page: "product", activeCollection: "techhub" }), buildStateUrl("product"));
        } else {
          safeReplaceState(buildHistoryState({ page: "home" }), buildStateUrl("home"));
          safePushState(buildHistoryState({ page: "collection" }), buildStateUrl("collection"));
          safePushState(buildHistoryState({ page: "product" }), buildStateUrl("product"));
        }
      } else if (initialPage === "page") {
        safeReplaceState(buildHistoryState({ page: "home" }), buildStateUrl("home"));
        safePushState(buildHistoryState({ page: "page" }), buildStateUrl("page"));
      }
    }

    // Listen to browser/mobile Back & Forward buttons (popstate)
    window.addEventListener("popstate", function(e) {
      const st = e.state;
      const lbMod = document.getElementById("lightbox-modal");
      const mobDrw = document.getElementById("mobile-nav-drawer");

      if (lbMod && (!st || !st.lightboxOpen)) {
        lbMod.classList.add("hidden");
      }
      if (mobDrw && (!st || !st.drawerOpen)) {
        mobDrw.classList.add("hidden");
      }

      if (st && st.gearorbit) {
        if (st.activeCollection && COLLECTIONS_META[st.activeCollection]) {
          state.activeCollection = st.activeCollection;
        }
        state.filter = st.filter || "all";
        state.sort = st.sort || "featured";

        if (st.page === "product") {
          const targetPid = st.activeProductId || state.activeProductId;
          openProductPage(targetPid, false, false, true);
        } else if (st.page === "techhub") {
          if (document.getElementById("go-app-home-shell")) {
            switchPage("home", false, true);
          } else {
            renderTechHubView();
            switchPage("techhub", false, true);
          }
        } else if (st.page === "collection") {
          renderCollectionView();
          switchPage("collection", false, true);
        } else if (st.page === "page") {
          openPolicyPage(st.activePolicyKey || state.activePolicyKey || "terms", false, true);
        } else {
          switchPage("home", false, true);
        }
      } else {
        switchPage("home", false, true);
      }
    });

    // Bind Prev/Next buttons & Pause-on-Interaction for all Side-by-Side Auto-Sliders
    const sliderPairs = [
      ["btn-home-slider-prev", "btn-home-slider-next", "home-all-products-track"],
      ["btn-col-slider-prev", "btn-col-slider-next", "collection-auto-slider-track"],
      ["btn-rel-slider-prev", "btn-rel-slider-next", "related-products-grid"]
    ];
    sliderPairs.forEach(([prevId, nextId, trackId]) => {
      const pBtn = document.getElementById(prevId);
      const nBtn = document.getElementById(nextId);
      const trk = document.getElementById(trackId);
      if (pBtn && trk) {
        pBtn.addEventListener("click", () => {
          trk.dataset.pausedUntil = String(Date.now() + 5000);
          scrollSliderByStep(trk, -1);
        });
      }
      if (nBtn && trk) {
        nBtn.addEventListener("click", () => {
          trk.dataset.pausedUntil = String(Date.now() + 5000);
          scrollSliderByStep(trk, 1);
        });
      }
      if (trk) {
        const pauseTrack = () => {
          trk.dataset.pausedUntil = String(Date.now() + 4500);
        };
        trk.addEventListener("touchstart", pauseTrack, { passive: true });
        trk.addEventListener("touchend", pauseTrack, { passive: true });
        trk.addEventListener("mouseenter", () => { trk.dataset.hovered = "1"; });
        trk.addEventListener("mouseleave", () => { trk.dataset.hovered = "0"; });
      }
    });


    // Side-by-side auto-sliding & prev/next controls for Product Page "More Photos" section
    const morePrevBtn = document.getElementById("btn-morephotos-prev");
    const moreNextBtn = document.getElementById("btn-morephotos-next");
    const moreTrackEl = document.getElementById("more-photos-list");
    let morePhotosPausedUntil = 0;

    function stepMorePhotosSlider(dir) {
      if (!moreTrackEl) return;
      const firstCard = moreTrackEl.querySelector(".more-photo-slide-card");
      const step = firstCard ? (firstCard.offsetWidth + 12) : 220;
      const maxScroll = moreTrackEl.scrollWidth - moreTrackEl.clientWidth;
      if (maxScroll <= 4) return;
      if (dir > 0) {
        if (moreTrackEl.scrollLeft >= maxScroll - 10) {
          moreTrackEl.scrollTo({ left: 0, behavior: "smooth" });
        } else {
          moreTrackEl.scrollBy({ left: step, behavior: "smooth" });
        }
      } else {
        if (moreTrackEl.scrollLeft <= 10) {
          moreTrackEl.scrollTo({ left: Math.max(0, maxScroll), behavior: "smooth" });
        } else {
          moreTrackEl.scrollBy({ left: -step, behavior: "smooth" });
        }
      }
    }

    if (morePrevBtn) {
      morePrevBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        morePhotosPausedUntil = Date.now() + 5500;
        stepMorePhotosSlider(-1);
      });
    }
    if (moreNextBtn) {
      moreNextBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        morePhotosPausedUntil = Date.now() + 5500;
        stepMorePhotosSlider(1);
      });
    }
    if (moreTrackEl) {
      moreTrackEl.addEventListener("touchstart", () => { morePhotosPausedUntil = Date.now() + 5500; }, { passive: true });
      moreTrackEl.addEventListener("mouseenter", () => { morePhotosPausedUntil = Date.now() + 5500; });
    }

    setInterval(() => {
      if (state.page !== "product") return;
      const panelMore = document.getElementById("panel-morephotos");
      if (!panelMore || panelMore.classList.contains("hidden")) return;
      if (Date.now() < morePhotosPausedUntil) return;
      stepMorePhotosSlider(1);
    }, 2600);

    // Pause product main photo auto-slide briefly when user manually clicks variant or arrow
    let productGalleryPausedUntil = 0;
    ["btn-prev-img", "btn-next-img", "product-thumb-strip", "colorway-select"].forEach(id => {
      const el = document.getElementById(id);
      if (el) {
        el.addEventListener("click", () => { productGalleryPausedUntil = Date.now() + 7000; });
        el.addEventListener("touchstart", () => { productGalleryPausedUntil = Date.now() + 7000; }, { passive: true });
      }
    });

    // Universal Product Page Image Auto-Slider (Auto-slides all available images side-by-side for current & future products)
    const galleryCard = document.querySelector("#view-product .store-card");
    if (galleryCard) {
      galleryCard.addEventListener("mouseenter", () => { productGalleryPausedUntil = Date.now() + 10000; });
      galleryCard.addEventListener("touchstart", () => { productGalleryPausedUntil = Date.now() + 10000; }, { passive: true });
    }

    setInterval(() => {
      const now = Date.now();
      // Only auto-slide when on a Product Page, in photo mode, and not paused by user touch/click
      if (state.page === "product" && state.activeMediaMode !== "video" && now >= productGalleryPausedUntil) {
        const lbMod = document.getElementById("lightbox-modal");
        if (!lbMod || lbMod.classList.contains("hidden")) {
          const prod = PRODUCTS.find(p => p.id === state.activeProductId) || PRODUCTS[0];
          if (prod) {
            const allImgs = getAllProductImagesList(prod);
            if (allImgs.length > 1) {
              state.activeGalleryIdx = (state.activeGalleryIdx + 1) % allImgs.length;
              renderSingleProductGallery(prod, "next");
            }
          }
        }
      }
    }, 2800);



    trySyncLiveShopifyProducts();
  });
})();
