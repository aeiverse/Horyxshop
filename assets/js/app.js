/* HORYX · Tienda de preventa */
(function () {
  "use strict";

  const CFG = window.HORYX_CONFIG || {};
  const CART_KEY = "horyx_cart_v1";
  const MAX_PHOTOS = 4;

  // ---------- Estado ----------
  const state = {
    products: clone(CFG.products || {}),
    materials: clone(CFG.materials || {}),
    recipes: clone(CFG.recipes || {}),
    settings: {
      mode: CFG.mode || "preventa",
      deliveryDate: CFG.deliveryDate || "18 de diciembre",
      turnaround: CFG.turnaround || "5 a 7 días hábiles",
      paymentUrl: CFG.paymentUrl || "",
      whatsapp: CFG.whatsapp || "",
      localCity: (CFG.shipping && CFG.shipping.localCity) || "Manizales",
      localCost: (CFG.shipping && CFG.shipping.localCost) || 0,
      shippingNote: (CFG.shipping && CFG.shipping.note) || "",
      lowStock: CFG.lowStockThreshold || 5
    },
    cart: loadCart(),
    braceletChoice: "Pulsera 3 dijes",
    photos: []
  };

  // Tarjetas del catálogo (textos de la web)
  const CARDS = [
    {
      key: "collar",
      title: "Collar",
      codes: ["Collar"],
      desc: "Cadena delicada de acero inoxidable con un dije personalizado con el retrato de tu mascota.",
      label: "Collar HORYX con el retrato de una mascota"
    },
    {
      key: "set",
      title: "Set Recuerdo",
      codes: ["Set Recuerdo"],
      featured: true,
      badge: "El más elegido",
      desc: "Conjunto de collar con cadena delicada de acero inoxidable y pulsera tejida, con un dije personalizado con el retrato de tu mascota.",
      label: "Set Recuerdo: collar y pulsera HORYX"
    },
    {
      key: "pulsera",
      title: "Pulsera",
      codes: ["Pulsera 1 dije", "Pulsera 2 dijes", "Pulsera 3 dijes"],
      options: ["1 dije", "2 dijes", "3 dijes"],
      desc: "Pulsera tejida con hasta tres dijes personalizados con el retrato de tu mascota. Puedes elegir entre varias fotos del mismo o uno por cada mascota.",
      label: "Pulsera HORYX tejida con dijes"
    }
  ];

  // Foto de cada producto
  const IMG = {
    "Collar": "assets/img/collar.webp",
    "Set Recuerdo": "assets/img/set-recuerdo.webp",
    "Pulsera 1 dije": "assets/img/pulsera-1-dije.webp",
    "Pulsera 2 dijes": "assets/img/pulsera-2-dijes.webp",
    "Pulsera 3 dijes": "assets/img/pulsera-3-dijes.webp"
  };


  const SHORT = {
    "Collar": "Collar · 1 dije",
    "Pulsera 1 dije": "Pulsera · 1 dije",
    "Pulsera 2 dijes": "Pulsera · 2 dijes",
    "Pulsera 3 dijes": "Pulsera · 3 dijes",
    "Set Recuerdo": "Set Recuerdo"
  };
  const DIJES = { "Collar": 1, "Pulsera 1 dije": 1, "Pulsera 2 dijes": 2, "Pulsera 3 dijes": 3, "Set Recuerdo": 2 };

  const DEPARTAMENTOS = ["Amazonas", "Antioquia", "Arauca", "Atlántico", "Bogotá D.C.", "Bolívar", "Boyacá", "Caldas", "Caquetá", "Casanare", "Cauca", "Cesar", "Chocó", "Córdoba", "Cundinamarca", "Guainía", "Guaviare", "Huila", "La Guajira", "Magdalena", "Meta", "Nariño", "Norte de Santander", "Putumayo", "Quindío", "Risaralda", "San Andrés y Providencia", "Santander", "Sucre", "Tolima", "Valle del Cauca", "Vaupés", "Vichada"];

  // ---------- Utilidades ----------
  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.from((root || document).querySelectorAll(sel)); }
  function money(n) { return "$" + Math.round(n || 0).toLocaleString("es-CO"); }
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c])); }
  function price(code) { return (state.products[code] && Number(state.products[code].price)) || 0; }
  function toast(msg) {
    const t = $("#toast"); t.textContent = msg; t.classList.add("show");
    clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove("show"), 3200);
  }
  function loadCart() {
    try { return JSON.parse(localStorage.getItem(CART_KEY)) || {}; } catch (e) { return {}; }
  }
  function saveCart() {
    try { localStorage.setItem(CART_KEY, JSON.stringify(state.cart)); } catch (e) { /* sin almacenamiento */ }
  }
  function cartCount() { return Object.values(state.cart).reduce((a, b) => a + b, 0); }
  function subtotal(cart) { return Object.entries(cart || state.cart).reduce((s, [c, q]) => s + price(c) * q, 0); }
  function norm(t) { return String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim(); }
  // Envío: siempre pago contraentrega (no se suma al total). Manizales tiene valor fijo; el resto depende del destino.
  function shippingFor(city) {
    if (!city) return null;
    const local = norm(state.settings.localCity);
    if (local && norm(city).includes(local)) return { cost: 0, local: true, label: `${money(state.settings.localCost)} · pago contraentrega` };
    return { cost: 0, local: false, label: "Pago contraentrega" };
  }
  function shippingSummary() { return `pago contraentrega. ${state.settings.localCity}: ${money(state.settings.localCost)}. Resto del país: según el destino`; }
  function hasBracelet(cart) { return Object.keys(cart || state.cart).some(c => c !== "Collar"); }
  function isPreorder() { return state.settings.mode !== "tienda"; }

  // ---------- Disponibilidad ----------
  // Cuántas unidades más de `code` se pueden agregar dado el carrito `cart`.
  function remaining(code, cart) {
    cart = cart || state.cart;
    const p = state.products[code];
    if (!p || p.active === false) return 0;
    let cap = Math.max(0, Number(p.available || 0) - (cart[code] || 0));
    const recipe = state.recipes[code];
    if (recipe && Object.keys(state.materials).length) {
      const used = materialUse(cart);
      for (const [mat, per] of Object.entries(recipe)) {
        if (!per) continue;
        const left = Number(state.materials[mat] || 0) - (used[mat] || 0);
        cap = Math.min(cap, Math.floor(left / per));
      }
    }
    return Math.max(0, cap);
  }
  function materialUse(cart) {
    const used = {};
    for (const [code, qty] of Object.entries(cart)) {
      const r = state.recipes[code] || {};
      for (const [mat, per] of Object.entries(r)) used[mat] = (used[mat] || 0) + per * qty;
    }
    return used;
  }
  function stockOf(code) { return remaining(code, {}); }
  function cartFeasible(cart) {
    const used = materialUse(cart);
    for (const [mat, u] of Object.entries(used)) if (u > Number(state.materials[mat] || 0)) return false;
    for (const [code, q] of Object.entries(cart)) {
      const p = state.products[code];
      if (!p || p.active === false || q > Number(p.available || 0)) return false;
    }
    return true;
  }
  function allSoldOut() { return Object.keys(state.products).every(c => stockOf(c) <= 0); }

  // ---------- Catálogo remoto ----------
  async function loadCatalog() {
    if (!CFG.appsScriptUrl) return;
    try {
      const res = await fetch(CFG.appsScriptUrl + "?action=catalog&t=" + Date.now());
      const data = await res.json();
      applyCatalog(data);
    } catch (e) {
      console.warn("No se pudo leer el catálogo, usando datos de respaldo.", e);
    }
  }
  function applyCatalog(data) {
    if (!data || !data.ok) return;
    if (data.products) {
      for (const [code, p] of Object.entries(data.products)) {
        state.products[code] = Object.assign({}, state.products[code] || {}, p);
      }
    }
    if (data.materials) state.materials = data.materials;
    if (data.recipes) state.recipes = data.recipes;
    const s = data.settings || {};
    if (s.modo) state.settings.mode = String(s.modo).toLowerCase();
    if (s.fecha_entrega) state.settings.deliveryDate = s.fecha_entrega;
    if (s.tiempo_produccion) state.settings.turnaround = s.tiempo_produccion;
    if (s.enlace_pago) state.settings.paymentUrl = s.enlace_pago;
    if (s.whatsapp) state.settings.whatsapp = String(s.whatsapp).replace(/\D/g, "");
    if (s.envio_ciudad_local) state.settings.localCity = String(s.envio_ciudad_local);
    if (s.envio_costo_local !== undefined && s.envio_costo_local !== "") state.settings.localCost = Number(s.envio_costo_local) || 0;
    if (s.envio_nota) state.settings.shippingNote = s.envio_nota;
    if (s.mostrar_quedan_desde) state.settings.lowStock = Number(s.mostrar_quedan_desde) || state.settings.lowStock;
    clampCart();
    renderAll();
  }
  function clampCart() {
    // Si el stock bajó mientras el cliente tenía cosas en la bolsa, ajustamos.
    let changed = false;
    for (const code of Object.keys(state.cart)) {
      if (!state.products[code]) { delete state.cart[code]; changed = true; }
    }
    while (!cartFeasible(state.cart) && cartCount() > 0) {
      const last = Object.keys(state.cart).pop();
      state.cart[last]--; if (state.cart[last] <= 0) delete state.cart[last];
      changed = true;
    }
    if (changed) { saveCart(); toast("Actualizamos tu bolsa según las unidades disponibles."); }
  }

  // ---------- Textos según modo ----------
  function applyModeTexts() {
    const d = state.settings.deliveryDate;
    if (isPreorder()) {
      setAnnounce(`Preventa de Navidad · Unidades limitadas · Entregas desde el ${d}`);
      $("#products-lead").textContent = `Pedidos de Navidad abiertos. Reserva hoy y recibe tu pieza a partir del ${d}.`;
      $("#how-delivery").textContent = `Realizamos los despachos a partir del ${d}.`;
      $("#faq-delivery").textContent = `Esta es una preventa: empezamos a despachar el ${d}, en el orden en que se confirmaron los pagos.`;
      $("#terms-text").textContent = `Entiendo que es una preventa y mi pedido se despacha a partir del ${d}, una vez confirmado el pago.`;
    } else {
      const t = state.settings.turnaround;
      setAnnounce(`Hecho a mano · Listo en ${t} · Envíos a toda Colombia`);
      $("#products-lead").textContent = `Cada pieza se hace por encargo y está lista en ${t}.`;
      $("#how-delivery").textContent = `Tu pieza está lista en ${t} y la enviamos a toda Colombia.`;
      $("#faq-delivery").textContent = `Cada pieza se hace por encargo. Está lista en ${t} después de confirmar el pago y la foto.`;
      $("#terms-text").textContent = `Entiendo que mi pieza se elabora por encargo y está lista en ${t} después de confirmado el pago.`;
      $("#how-title").textContent = "Cómo funciona";
    }
    $("#ship-local-city").textContent = state.settings.localCity;
    $("#ship-local-cost").textContent = money(state.settings.localCost);
  }

  // ---------- Banner superior (marquesina) ----------
  function setAnnounce(text) {
    const box = $("#announce"), track = $("#announce-track");
    if (track._text === text) return;
    track._text = text;
    box.setAttribute("aria-label", text);
    const parts = text.split(" · ");
    const group = parts.map(p => `<span>${esc(p)}</span>`).join("");
    // Dos mitades idénticas: la animación se mueve -50% y repite sin saltos.
    const reps = 4;
    track.innerHTML = group.repeat(reps * 2);
  }

  // ---------- Productos ----------
  function stockNote(n) {
    if (n <= 0) return { cls: "out", text: isPreorder() ? "Agotado · Nueva producción pronto" : "Agotado por ahora" };
    if (n <= state.settings.lowStock) return { cls: "low", text: n === 1 ? "Queda 1 unidad" : `Quedan ${n} unidades` };
    return { cls: "", text: isPreorder() ? "Disponible en preventa" : "Disponible" };
  }

  function mediaHtml(card, code) {
    return IMG[code] ? `<img src="${IMG[code]}" alt="${esc(card.label)}" loading="lazy">` : "";
  }

  // Datos estructurados para Google: precio y disponibilidad reales de cada pieza.
  // Mantiene los datos estructurados (Google / buscadores con IA) iguales a lo que se ve en la página.
  function updateStructuredData() {
    const S = "https://schema.org/";
    const el = $("#ld-productos");
    if (el) try {
      const data = JSON.parse(el.textContent);
      data["@graph"].forEach(prod => {
        const code = prod.sku, o = prod.offers;
        if (!state.products[code]) return;
        o.availability = stockOf(code) <= 0 ? S + "OutOfStock" : (isPreorder() ? S + "PreOrder" : S + "InStock");
        if (price(code)) o.price = String(price(code));
        if (Array.isArray(o.priceSpecification)) {
          const old = price("Collar") + price("Pulsera 1 dije");
          o.priceSpecification[0].price = o.price;
          if (old > price(code)) o.priceSpecification[1].price = String(old); else delete o.priceSpecification;
        }
      });
      el.textContent = JSON.stringify(data);
    } catch (e) { /* sin datos estructurados */ }
    const faq = $("#ld-faq");
    if (faq) try {
      const data = JSON.parse(faq.textContent);
      data.mainEntity = $$("#preguntas details").map(d => ({
        "@type": "Question",
        name: $("summary", d).textContent.trim(),
        acceptedAnswer: { "@type": "Answer", text: $$("p, li", d).map(x => x.textContent.trim()).filter(Boolean).join(" ") }
      }));
      faq.textContent = JSON.stringify(data);
    } catch (e) { /* sin datos estructurados */ }
  }

  function renderProducts() {
    const grid = $("#product-grid");
    grid.innerHTML = CARDS.map(card => {
      const visible = card.codes.filter(c => state.products[c] && state.products[c].active !== false);
      if (!visible.length) return "";
      let code = card.codes[0];
      if (card.key === "pulsera") {
        if (!visible.includes(state.braceletChoice)) state.braceletChoice = visible[visible.length - 1];
        code = state.braceletChoice;
      }
      const n = remaining(code);
      const cardOut = card.codes.every(c => stockOf(c) <= 0);
      let note = stockNote(cardOut ? 0 : stockOf(code));
      if (!cardOut && n <= 0 && stockOf(code) > 0) note = { cls: "low", text: "Sin más unidades con lo que ya tienes en tu bolsa" };
      let priceHtml = `<span class="price">${money(price(code))}</span>`;
      if (card.key === "set") {
        const separate = price("Collar") + price("Pulsera 1 dije");
        const save = separate - price(code);
        if (save > 0) priceHtml += `<span class="price-old">${money(separate)}</span><span class="saving">Ahorras ${money(save)}</span>`;
      }
      if (card.key === "pulsera") {
        const extra = price("Pulsera 2 dijes") - price("Pulsera 1 dije");
        if (extra > 0) priceHtml += `<span class="saving">+${money(extra)} por dije adicional</span>`;
      }
      const options = card.options ? `<div class="options" role="group" aria-label="Número de dijes">${card.codes.map((c, k) => {
        if (!state.products[c] || state.products[c].active === false) return "";
        const out = stockOf(c) <= 0;
        return `<button type="button" data-choose="${esc(c)}" class="${c === code ? "selected" : ""}" ${out ? "disabled" : ""} aria-pressed="${c === code}">${esc(card.options[k])}<small>${money(price(c))}</small></button>`;
      }).join("")}</div>` : "";
      const btn = cardOut
        ? `<button class="btn btn-outline block" data-waitlist="${esc(card.title)}">Dejar mis datos</button>`
        : `<button class="btn ${card.featured ? "btn-gold" : "btn-dark"} block" data-add="${esc(code)}" ${n <= 0 ? "disabled" : ""}>${n <= 0 ? "Sin más unidades" : (isPreorder() ? "Reservar" : "Agregar a la bolsa")}</button>`;
      const badge = cardOut ? `<span class="product-badge">Agotado</span>` : (card.badge ? `<span class="product-badge">${esc(card.badge)}</span>` : "");
      return `<article class="product ${card.featured ? "featured" : ""} ${cardOut ? "is-out" : ""}" data-card="${card.key}">
        ${badge}
        <div class="media-ph" data-label="${esc(card.label)}">${mediaHtml(card, code)}</div>
        <div class="product-body">
          <h3>${esc(card.title)}</h3>
          <div class="price-row">${priceHtml}</div>
          <p class="product-desc">${esc(card.desc)}</p>
          ${options}
          ${card.key === "pulsera" ? `<p class="thread-note">Hilo delgado o grueso, en negro, rojo o rosado. Lo eliges al reservar.</p>` : ""}
          <p class="stock-note ${note.cls}">${esc(note.text)}</p>
          ${btn}
        </div>
      </article>`;
    }).join("");
    updateStructuredData();
    const soldOut = allSoldOut();
    $("#soldout-banner").hidden = !soldOut;
    if (soldOut) $("#products-lead").textContent = "Las unidades de esta producción se agotaron. Déjanos tus datos y te contactamos para tomar tu pedido.";
  }

  // ---------- Analítica (Google Tag Manager · dataLayer, formato GA4) ----------
  // Sin datos personales: solo piezas, cantidades, valores y número de pedido.
  function gaItems(cart) {
    return Object.entries(cart).map(([code, qty]) => ({
      item_id: code, item_name: code, item_brand: "HORYX",
      item_category: code === "Collar" ? "Collares" : code === "Set Recuerdo" ? "Sets" : "Pulseras",
      price: price(code), quantity: qty
    }));
  }
  function track(event, params, cart) {
    try {
      const dl = (window.dataLayer = window.dataLayer || []);
      if (cart) {
        const items = gaItems(cart);
        dl.push({ ecommerce: null });
        dl.push(Object.assign({ event, ecommerce: Object.assign({ currency: "COP", value: items.reduce((s, i) => s + i.price * i.quantity, 0), items }, params || {}) }));
      } else {
        dl.push(Object.assign({ event }, params || {}));
      }
    } catch (_) {}
  }

  // ---------- Carrito ----------
  function addToCart(code, qty) {
    qty = qty || 1;
    if (remaining(code) < qty) { toast("No quedan más unidades disponibles de esta pieza."); return false; }
    state.cart[code] = (state.cart[code] || 0) + qty;
    saveCart(); renderAll();
    track("add_to_cart", null, { [code]: qty });
    return true;
  }
  function setQty(code, qty) {
    const before = state.cart[code] || 0;
    if (qty <= 0) delete state.cart[code];
    else {
      const max = (state.cart[code] || 0) + remaining(code);
      state.cart[code] = Math.min(qty, max);
      if (qty > max) toast("No quedan más unidades disponibles.");
    }
    saveCart(); renderAll();
    const after = state.cart[code] || 0;
    if (after > before) track("add_to_cart", null, { [code]: after - before });
    else if (after < before) track("remove_from_cart", null, { [code]: before - after });
  }

  // Sugerencia del set (collar + pulsera de 1 dije): siempre intentamos mover al cliente hacia el Set Recuerdo.
  function bundleSuggestion() {
    const SET = "Set Recuerdo", P1 = "Pulsera 1 dije";
    if (!state.products[SET] || state.products[SET].active === false) return null;
    const hasCollar = !!state.cart["Collar"], hasP1 = !!state.cart[P1];
    const hasOtherBracelet = !!(state.cart["Pulsera 2 dijes"] || state.cart["Pulsera 3 dijes"]);
    let remove;
    if (hasCollar && hasP1) remove = ["Collar", P1];
    else if (hasCollar && !hasOtherBracelet) remove = ["Collar"];
    else if (hasP1) remove = [P1];
    else return null;

    const next = Object.assign({}, state.cart);
    remove.forEach(c => { next[c]--; if (next[c] <= 0) delete next[c]; });
    next[SET] = (next[SET] || 0) + 1;
    if (!cartFeasible(next)) return null;

    const before = remove.reduce((s, c) => s + price(c), 0);
    const diff = price(SET) - before;
    const separate = price("Collar") + price(P1);
    let msg;
    if (remove.length === 2) {
      if (diff >= 0) return null;
      msg = `Tu collar y tu pulsera juntos como Set Recuerdo te cuestan ${money(-diff)} menos.`;
    } else {
      if (diff <= 0) return null;
      const which = remove[0] === "Collar" ? "la pulsera" : "el collar";
      msg = `Agrega ${which} por solo ${money(diff)} más con el Set Recuerdo. Por separado costaría ${money(separate)}.`;
    }
    return { next, msg };
  }

  function renderCart() {
    $("#cart-count").textContent = cartCount();
    $("#cart-open").setAttribute("aria-label", `Abrir tu bolsa (${cartCount()} ${cartCount() === 1 ? "pieza" : "piezas"})`);
    const body = $("#cart-body"), foot = $("#cart-foot");
    const entries = Object.entries(state.cart);
    if (!entries.length) {
      body.innerHTML = `<p class="empty">Tu bolsa está vacía.</p>`;
      foot.innerHTML = `<a href="#piezas" class="btn btn-dark block" data-close-cart>Ver las piezas</a>`;
      return;
    }
    const lines = entries.map(([code, qty]) => `
      <div class="line">
        <div class="line-thumb"${IMG[code] ? ` style="background-image:url('${IMG[code]}')"` : ""}></div>
        <div>
          <h4>${esc(SHORT[code] || code)}</h4>
          <p class="meta">${money(price(code))} c/u</p>
          <div class="qty">
            <button data-qty="${esc(code)}" data-d="-1" aria-label="Quitar uno">−</button>
            <span>${qty}</span>
            <button data-qty="${esc(code)}" data-d="1" aria-label="Agregar uno" ${remaining(code) <= 0 ? "disabled" : ""}>+</button>
          </div>
        </div>
        <div>
          <div class="line-price">${money(price(code) * qty)}</div>
          <button class="remove" data-remove="${esc(code)}">Quitar</button>
        </div>
      </div>`).join("");
    const sug = bundleSuggestion();
    const upsell = sug ? `<div class="upsell">
        <p class="eyebrow gold">Te recomendamos</p>
        <p>${esc(sug.msg)}</p>
        <button class="btn btn-gold" data-apply-bundle>Cambiar al Set Recuerdo</button>
      </div>` : "";
    body.innerHTML = lines + upsell;
    body._suggestion = sug;
    const sub = subtotal();
    foot.innerHTML = `
      <div class="totals">
        <span class="grand">Subtotal</span><span class="grand">${money(sub)}</span>
        <span class="note">Envío: ${esc(shippingSummary())}.</span>
        ${isPreorder() ? `<span class="note">Preventa: entregas a partir del ${esc(state.settings.deliveryDate)}.</span>` : ""}
      </div>
      <button class="btn btn-dark block" id="go-checkout">${isPreorder() ? "Continuar con la reserva" : "Continuar"}</button>`;
  }

  function openCart() {
    $("#drawer").classList.add("open"); $("#drawer").setAttribute("aria-hidden", "false"); $("#drawer").inert = false;
    $("#scrim").hidden = false; document.body.style.overflow = "hidden";
    track("view_cart", null, state.cart);
  }
  function closeCart() {
    $("#drawer").classList.remove("open"); $("#drawer").setAttribute("aria-hidden", "true"); $("#drawer").inert = true;
    $("#scrim").hidden = true; document.body.style.overflow = "";
  }

  // ---------- Checkout ----------
  function openModal(id) { $(id).hidden = false; document.body.style.overflow = "hidden"; }
  function closeModal(el) { el.hidden = true; document.body.style.overflow = ""; }

  function openCheckout() {
    if (!cartCount()) return;
    closeCart();
    $("#checkout-form-view").hidden = false;
    $("#checkout-done-view").hidden = true;
    renderCheckoutSummary();
    const totalDijes = Object.entries(state.cart).reduce((s, [c, q]) => s + (DIJES[c] || 1) * q, 0);
    $("#photo-hint").textContent = `Tu pedido lleva ${totalDijes} ${totalDijes === 1 ? "dije" : "dijes"}. Puedes subir hasta ${MAX_PHOTOS} fotos.`;
    $("#form-error").textContent = "";
    $("#hilo-field").hidden = !hasBracelet();
    openModal("#checkout");
    track("begin_checkout", null, state.cart);
  }
  function renderCheckoutSummary() {
    const sub = subtotal(), ship = shippingFor($("#ciudad") && $("#ciudad").value);
    $("#checkout-summary").innerHTML = Object.entries(state.cart).map(([c, q]) =>
      `<div><span>${q} × ${esc(SHORT[c] || c)}</span><span>${money(price(c) * q)}</span></div>`).join("") +
      `<div><span>Envío</span><span>${ship ? esc(ship.label) : "Según tu ciudad"}</span></div>` +
      `<div class="sum-total"><span>Total</span><span>${money(sub + (ship ? ship.cost : 0))}</span></div>`;
    $("#ship-note").textContent = !ship || !ship.local
      ? `El envío es pago contraentrega: lo pagas al recibir tu paquete. ${state.settings.localCity}: ${money(state.settings.localCost)}. Resto del país: la tarifa depende del destino.`
      : `Envío en ${state.settings.localCity}: ${money(state.settings.localCost)}, pago contraentrega: lo pagas al recibir tu paquete.`;
  }

  async function compressImage(file) {
    const url = URL.createObjectURL(file);
    try {
      const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = url; });
      const max = 1600, scale = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * scale); c.height = Math.round(img.height * scale);
      c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      const dataUrl = c.toDataURL("image/jpeg", 0.86);
      return { name: file.name.replace(/\.[^.]+$/, "") + ".jpg", mime: "image/jpeg", data: dataUrl.split(",")[1], preview: dataUrl };
    } finally { URL.revokeObjectURL(url); }
  }

  async function onPhotos(e) {
    const files = Array.from(e.target.files || []).slice(0, MAX_PHOTOS);
    if ((e.target.files || []).length > MAX_PHOTOS) toast(`Puedes subir hasta ${MAX_PHOTOS} fotos.`);
    state.photos = [];
    $("#photo-previews").innerHTML = "";
    for (const f of files) {
      try {
        const p = await compressImage(f);
        state.photos.push(p);
        $("#photo-previews").insertAdjacentHTML("beforeend", `<img src="${p.preview}" alt="">`);
      } catch (err) { toast("No pudimos leer una de las fotos."); }
    }
  }

  function formData(form) {
    const f = new FormData(form), o = {};
    for (const [k, v] of f.entries()) if (typeof v === "string") o[k] = v.trim();
    return o;
  }

  async function submitOrder(e) {
    e.preventDefault();
    const form = e.target, err = $("#form-error");
    err.textContent = "";
    if (!form.checkValidity()) {
      const bad = form.querySelector(":invalid");
      err.textContent = bad && bad.name === "acepto" ? "Por favor confirma que entiendes las condiciones." : "Revisa los campos marcados: faltan datos.";
      bad && bad.focus();
      return;
    }
    if (!cartFeasible(state.cart)) { err.textContent = "Algunas piezas ya no están disponibles. Revisa tu bolsa."; return; }
    const d = formData(form);
    const order = {
      type: "order",
      items: Object.entries(state.cart).map(([code, qty]) => ({ code, qty })),
      customer: { nombre: d.nombre, celular: d.celular, correo: d.correo, cedula: d.cedula, departamento: d.departamento, ciudad: d.ciudad, direccion: d.direccion },
      mascota: d.mascota,
      hilo: hasBracelet() ? `${d.hilo} · ${d.grosor}` : "",
      notas: d.notas,
      photos: state.photos.map(p => ({ name: p.name, mime: p.mime, data: p.data })),
      clientTotal: subtotal(),
      origen: location.href
    };
    const btn = $("#submit-btn");
    btn.disabled = true; btn.textContent = "Registrando tu reserva…";
    try {
      let result;
      if (CFG.appsScriptUrl) {
        const res = await fetch(CFG.appsScriptUrl, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(order) });
        result = await res.json();
        if (!result.ok) {
          if (result.catalog) applyCatalog(result.catalog);
          throw new Error(result.error || "No pudimos registrar tu pedido.");
        }
      } else {
        result = { ok: true, orderId: "HX-" + Date.now().toString().slice(-6), total: order.clientTotal, offline: true };
      }
      showDone(result, order);
      // "purchase" = reserva registrada; el pago por Nequi se confirma después por WhatsApp.
      track("purchase", { transaction_id: String(result.orderId), shipping: 0 }, Object.assign({}, state.cart));
      state.cart = {}; saveCart(); state.photos = [];
      form.reset(); $("#photo-previews").innerHTML = "";
      renderAll();
      if (CFG.appsScriptUrl) loadCatalog();
    } catch (ex) {
      err.textContent = ex.message + " Si el problema sigue, escríbenos por WhatsApp.";
    } finally {
      btn.disabled = false; btn.textContent = "Confirmar reserva";
    }
  }

  // Enlace de pago Nequi/Wompi de cada producto: hoja (columna "Enlace de pago") > config.js > enlace general.
  function payLink(code) {
    const p = state.products[code] || {};
    return p.payUrl || (CFG.payLinks && CFG.payLinks[code]) || state.settings.paymentUrl || "";
  }

  function waLink(text) {
    const n = state.settings.whatsapp;
    return n ? `https://wa.me/${n}?text=${encodeURIComponent(text)}` : "";
  }

  function showDone(result, order) {
    // El total a pagar online son solo las piezas: el envío siempre es contraentrega.
    const total = order.clientTotal;
    const ship = shippingFor(order.customer.ciudad) || { local: false };
    const lines = order.items.map(i => `${i.qty} × ${SHORT[i.code] || i.code}`).join("\n");
    const msg = `Hola HORYX, acabo de hacer mi reserva.\nPedido: ${result.orderId}\n${lines}\nTotal: ${money(total)}\nMascota: ${order.mascota}\n${order.hilo ? "Hilo: " + order.hilo + "\n" : ""}Nombre: ${order.customer.nombre}\n` +
      (result.offline ? `Ciudad: ${order.customer.ciudad}, ${order.customer.departamento}\nDirección: ${order.customer.direccion}\nCorreo: ${order.customer.correo}\nNotas: ${order.notas || "-"}\nTe envío las fotos de mi mascota y el comprobante de pago.` : "Te envío el comprobante de pago.");
    const wa = waLink(msg);
    let missing = false;
    const payButtons = order.items.map(i => {
      const url = payLink(i.code);
      if (!url) { missing = true; return ""; }
      const times = i.qty > 1 ? ` · ${i.qty} veces` : "";
      return `<a class="btn btn-gold block" href="${esc(url)}" target="_blank" rel="noopener" data-pay="${esc(i.code)}" data-order="${esc(result.orderId)}">Pagar ${esc(SHORT[i.code] || i.code)} · ${money(price(i.code))}${times}</a>`;
    }).join("");
    $("#checkout-form-view").hidden = true;
    const v = $("#checkout-done-view");
    v.hidden = false;
    v.innerHTML = `<div class="done">
      <p class="eyebrow gold">Reserva registrada</p>
      <h2>Gracias, ${esc(order.customer.nombre.split(" ")[0])}</h2>
      <p class="muted">Tu número de pedido es</p>
      <p class="order-id">${esc(result.orderId)}</p>
      <ol class="steps-list">
        <li>Paga cada pieza con su botón de Nequi. ${missing ? "Te enviamos por WhatsApp el enlace de las piezas que no tienen botón." : ""}</li>
        <li>Envíanos los comprobantes por WhatsApp con tu número de pedido <strong>${esc(result.orderId)}</strong>${result.offline ? " y las fotos de tu mascota" : ""}.</li>
        <li>${ship.local ? `El envío en ${esc(state.settings.localCity)} (${money(state.settings.localCost)}) es pago contraentrega: lo pagas al recibir tu paquete.` : "El envío es pago contraentrega: lo pagas al recibir tu paquete, según la tarifa de tu destino."}</li>
        <li>${isPreorder() ? `Tu reserva queda confirmada con el pago. Entregas a partir del ${esc(state.settings.deliveryDate)}.` : `Tu pieza estará lista en ${esc(state.settings.turnaround)}.`}</li>
      </ol>
      <div class="actions">
        ${payButtons}
        ${wa ? `<a class="btn btn-outline block" href="${esc(wa)}" target="_blank" rel="noopener">Enviar comprobante por WhatsApp</a>` : ""}
      </div>
    </div>`;
  }

  // ---------- Lista de espera ----------
  function openWaitlist(product) {
    const f = $("#waitlist-form");
    f.reset(); f.producto.value = product || "";
    $("#waitlist-error").textContent = "";
    $("#waitlist-product").textContent = product && product !== "Todos" ? `${product} · agotado por ahora` : "Agotado por ahora";
    openModal("#waitlist");
  }
  async function submitWaitlist(e) {
    e.preventDefault();
    const form = e.target, err = $("#waitlist-error"), btn = $("#waitlist-btn");
    err.textContent = "";
    if (!form.checkValidity()) { err.textContent = "Escribe tu nombre y tu celular."; return; }
    const d = formData(form);
    const payload = { type: "waitlist", nombre: d.nombre, celular: d.celular, correo: d.correo, ciudad: d.ciudad, notas: d.notas, producto: d.producto, origen: location.href };
    btn.disabled = true;
    try {
      if (CFG.appsScriptUrl) {
        const res = await fetch(CFG.appsScriptUrl, { method: "POST", headers: { "Content-Type": "text/plain;charset=utf-8" }, body: JSON.stringify(payload) });
        const r = await res.json();
        if (!r.ok) throw new Error(r.error || "");
      } else {
        const wa = waLink(`Hola HORYX, quiero apartar un pedido (${d.producto}). Soy ${d.nombre}. ${d.notas || ""}`);
        if (wa) window.open(wa, "_blank");
      }
      closeModal($("#waitlist"));
      track("generate_lead", { lead_source: "lista_de_espera", producto: d.producto || "Todos" });
      toast("Listo. Te contactaremos para tomar tu pedido y confirmarte la fecha de entrega.");
    } catch (ex) {
      err.textContent = "No pudimos guardar tus datos. Intenta de nuevo o escríbenos por WhatsApp.";
    } finally { btn.disabled = false; }
  }

  // ---------- Render general ----------
  function renderFooter() {
    const links = [];
    if (state.settings.whatsapp) links.push(`<a href="https://wa.me/${esc(state.settings.whatsapp)}" target="_blank" rel="noopener">WhatsApp</a>`);
    if (CFG.instagram) links.push(`<a href="https://instagram.com/${esc(CFG.instagram.replace("@", ""))}" target="_blank" rel="noopener">Instagram</a>`);
    if (CFG.email) links.push(`<a href="mailto:${esc(CFG.email)}">Correo</a>`);
    $("#footer-links").innerHTML = links.join("");
  }
  function renderAll() {
    applyModeTexts();
    renderProducts();
    renderCart();
    renderFooter();
    const wa = $("#wa-float");
    if (wa) { wa.hidden = !state.settings.whatsapp; wa.href = waLink("Hola HORYX, quiero información sobre las piezas."); }
  }

  // ---------- Eventos ----------
  function bind() {
    $("#departamento").innerHTML = `<option value="">Selecciona</option>` + DEPARTAMENTOS.map(d => `<option>${d}</option>`).join("");

    document.addEventListener("click", e => {
      const t = e.target.closest("button, a");
      if (!t) return;
      if (t.dataset.pay) track("click_pagar", { producto: t.dataset.pay, transaction_id: t.dataset.order, value: price(t.dataset.pay), currency: "COP" });
      else if (/^https:\/\/wa\.me\//.test(t.getAttribute("href") || "")) track("click_whatsapp", { ubicacion: t.id === "wa-float" ? "boton_flotante" : "confirmacion_pedido" });
      if (t.dataset.add) {
        if (addToCart(t.dataset.add)) { openCart(); }
      } else if (t.dataset.choose) {
        state.braceletChoice = t.dataset.choose; renderProducts();
      } else if (t.dataset.qty) {
        setQty(t.dataset.qty, (state.cart[t.dataset.qty] || 0) + Number(t.dataset.d));
      } else if (t.dataset.remove) {
        setQty(t.dataset.remove, 0);
      } else if (t.hasAttribute("data-apply-bundle")) {
        const sug = $("#cart-body")._suggestion;
        if (sug) { state.cart = sug.next; saveCart(); renderAll(); toast("Cambiamos tus piezas por el Set Recuerdo."); }
      } else if (t.dataset.waitlist) {
        openWaitlist(t.dataset.waitlist);
      } else if (t.id === "go-checkout") {
        openCheckout();
      } else if (t.hasAttribute("data-close-cart")) {
        closeCart();
      } else if (t.hasAttribute("data-close")) {
        closeModal(t.closest(".modal"));
      }
    });
    $("#cart-open").addEventListener("click", openCart);
    const menuBtn = $("#menu-btn"), nav = $("#nav");
    const setMenu = open => { nav.classList.toggle("open", open); menuBtn.setAttribute("aria-expanded", String(open)); menuBtn.setAttribute("aria-label", open ? "Cerrar menú" : "Abrir menú"); };
    menuBtn.addEventListener("click", () => setMenu(!nav.classList.contains("open")));
    $$("a", nav).forEach(a => a.addEventListener("click", () => setMenu(false)));
    $("#cart-close").addEventListener("click", closeCart);
    $("#scrim").addEventListener("click", closeCart);
    $$(".modal").forEach(m => m.addEventListener("click", e => { if (e.target === m) closeModal(m); }));
    document.addEventListener("keydown", e => {
      if (e.key !== "Escape") return;
      closeCart(); $$(".modal").forEach(m => { if (!m.hidden) closeModal(m); });
    });
    $("#photos").addEventListener("change", onPhotos);
    $("#ciudad").addEventListener("input", renderCheckoutSummary);
    $("#checkout-form").addEventListener("submit", submitOrder);
    $("#waitlist-form").addEventListener("submit", submitWaitlist);
  }

  // ---------- Enlaces directos (anuncios) ----------
  // horyxshop.com/?ir=piezas            -> abre en la sección de piezas
  // horyxshop.com/?producto=set-recuerdo -> abre en esa pieza (y elige la pulsera correcta)
  // Funciona aunque Meta/Google agreguen parámetros utm_ al enlace.
  function deepLink() {
    const q = new URLSearchParams(location.search);
    const SLUGS = { "collar": "Collar", "set-recuerdo": "Set Recuerdo", "pulsera": "Pulsera 3 dijes",
      "pulsera-1-dije": "Pulsera 1 dije", "pulsera-2-dijes": "Pulsera 2 dijes", "pulsera-3-dijes": "Pulsera 3 dijes" };
    const code = SLUGS[(q.get("producto") || "").toLowerCase()];
    const ir = (q.get("ir") || "").toLowerCase();
    if (!code && ir !== "piezas" && location.hash !== "#piezas") return;
    if (code && code.startsWith("Pulsera") && state.products[code]) { state.braceletChoice = code; renderProducts(); }
    const card = code ? CARDS.find(c => c.codes.includes(code)) : null;
    const target = () => (card && $(`[data-card="${card.key}"]`)) || $("#piezas h2") || $("#piezas");
    const go = () => { const t = target(); if (t) t.scrollIntoView({ behavior: "auto", block: "start" }); };
    go();
    // Las fuentes y las imágenes pueden mover un poco la página: se ajusta al terminar de cargar,
    // salvo que la persona ya se haya desplazado por su cuenta.
    let moved = false;
    const stop = () => { moved = true; };
    ["wheel", "touchstart", "keydown"].forEach(ev => window.addEventListener(ev, stop, { once: true, passive: true }));
    window.addEventListener("load", () => { if (!moved) go(); }, { once: true });
  }

  bind();
  clampCart();
  renderAll();
  deepLink();
  loadCatalog();
})();
