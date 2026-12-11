/* ===== State ===== */
let filamentColors = [];
let products = [];
let cart = JSON.parse(localStorage.getItem("nexaprint-cart")) || [];
let currentFilter = "all";
let selectedProduct = null;
let selectedColor = null;
let selectedSecondary = null;
let quotePrimaryColor = null;
let quoteSecondaryColor = null;

/* ===== DOM ===== */
const productGrid = document.getElementById("productGrid");
const cartBtn = document.getElementById("cartBtn");
const cartDrawer = document.getElementById("cartDrawer");
const cartOverlay = document.getElementById("cartOverlay");
const closeCart = document.getElementById("closeCart");
const cartItems = document.getElementById("cartItems");
const cartCount = document.getElementById("cartCount");
const cartTotal = document.getElementById("cartTotal");
const checkoutBtn = document.getElementById("checkoutBtn");
const toast = document.getElementById("toast");
const menuBtn = document.getElementById("menuBtn");
const nav = document.getElementById("nav");
const filterBtns = document.querySelectorAll(".filter-btn");

const productModal = document.getElementById("productModal");
const modalOverlay = document.getElementById("modalOverlay");
const modalClose = document.getElementById("modalClose");
const modalEmoji = document.getElementById("modalEmoji");
const modalImage = document.getElementById("modalImage");
const modalTitle = document.getElementById("modalTitle");
const modalDesc = document.getElementById("modalDesc");
const modalPrice = document.getElementById("modalPrice");
const colorOptions = document.getElementById("colorOptions");
const modalAddBtn = document.getElementById("modalAddBtn");
const selectedColorLabel = document.getElementById("selectedColorLabel");

async function loadProducts() {
  try {
    const res = await fetch("products.json?t=" + Date.now());
    if (!res.ok) throw new Error("Could not load products.json");
    const data = await res.json();
    filamentColors = data.colors || [];
    products = data.products || [];
    renderProducts();
    updateCartUI();
    renderQuoteColorPickers();
  } catch (err) {
    console.error(err);
    if (productGrid) {
      productGrid.innerHTML = `<p style="grid-column:1/-1;text-align:center;color:#ff6b6b;padding:2rem;">Could not load products.json<br><small style="color:#8b9bb4">Make sure the file is in the same folder as index.html</small></p>`;
    }
    renderQuoteColorPickers();
  }
}

function renderProducts() {
  if (!productGrid) return;
  const list = currentFilter === "all" ? products : products.filter(p => p.category === currentFilter);
  if (!list.length) {
    productGrid.innerHTML = `<p style="grid-column:1/-1;text-align:center;color:#8b9bb4;padding:2rem;">No products in this category yet.</p>`;
    return;
  }
  productGrid.innerHTML = list.map(p => {
    const img = (p.images && p.images[0]) || p.image || "";
    const media = img
      ? `<img class="product-photo" src="${img}" alt="${p.title}">`
      : `<span class="product-emoji">${p.emoji || "📦"}</span>`;
    return `<div class="product-card" data-id="${p.id}">
      <div class="product-image">${p.badge ? `<span class="product-badge">${p.badge}</span>` : ""}${media}</div>
      <div class="product-body">
        <div class="product-category">${p.categoryLabel || p.category || ""}</div>
        <div class="product-title">${p.title}</div>
        <div class="product-desc">${p.description || ""}</div>
        <div class="product-colors-preview">
          ${(p.colors || []).slice(0, 6).map(cid => {
            const c = filamentColors.find(x => x.id === cid) || { hex: "#888" };
            return `<span class="color-dot" style="background:${c.hex}"></span>`;
          }).join("")}
        </div>
        <div class="product-footer">
          <span class="product-price">$${Number(p.price).toFixed(2)}</span>
          <button class="add-btn" data-id="${p.id}">Choose</button>
        </div>
      </div>
    </div>`;
  }).join("");
  productGrid.querySelectorAll(".add-btn").forEach(btn => {
    btn.addEventListener("click", () => openProductModal(Number(btn.dataset.id) || btn.dataset.id));
  });
}

function openProductModal(id) {
  selectedProduct = products.find(p => String(p.id) === String(id));
  if (!selectedProduct) return;
  const imgs = selectedProduct.images && selectedProduct.images.length ? selectedProduct.images : (selectedProduct.image ? [selectedProduct.image] : []);
  if (imgs.length) {
    modalImage.style.display = "block"; modalImage.src = imgs[0]; modalEmoji.style.display = "none";
  } else {
    modalImage.style.display = "none"; modalEmoji.style.display = "block"; modalEmoji.textContent = selectedProduct.emoji || "📦";
  }
  modalTitle.textContent = selectedProduct.title;
  modalDesc.textContent = selectedProduct.description || "";
  modalPrice.textContent = "$" + Number(selectedProduct.price).toFixed(2);
  const available = (selectedProduct.colors || []).map(cid => filamentColors.find(c => c.id === cid)).filter(Boolean);
  const first = available.find(c => !c.outOfStock) || available[0];
  selectedColor = first ? first.id : null;
  selectedSecondary = null;
  renderModalColors();
  const sec = document.getElementById("secondaryColorSection");
  if (sec) sec.style.display = (selectedProduct.secondaryColors && selectedProduct.secondaryColors.length) ? "block" : "none";
  productModal.classList.add("open"); modalOverlay.classList.add("open");
}

function renderModalColors() {
  if (!colorOptions || !selectedProduct) return;
  const ids = selectedProduct.colors || [];
  colorOptions.innerHTML = ids.map(cid => {
    const c = filamentColors.find(x => x.id === cid);
    if (!c) return "";
    const oos = !!c.outOfStock;
    return `<button type="button" class="color-swatch ${selectedColor === c.id ? "active" : ""} ${oos ? "oos" : ""}" style="background:${c.hex}" data-id="${c.id}" ${oos ? "disabled" : ""}></button>`;
  }).join("");
  colorOptions.querySelectorAll(".color-swatch:not(.oos)").forEach(btn => {
    btn.onclick = () => { selectedColor = btn.dataset.id; renderModalColors(); };
  });
  const lab = filamentColors.find(c => c.id === selectedColor);
  if (selectedColorLabel) selectedColorLabel.textContent = lab ? lab.name : "—";
  const secBox = document.getElementById("secondaryColorOptions");
  const secLab = document.getElementById("selectedSecondaryLabel");
  if (secBox && selectedProduct.secondaryColors) {
    secBox.innerHTML = selectedProduct.secondaryColors.map(cid => {
      const c = filamentColors.find(x => x.id === cid);
      if (!c) return "";
      const oos = !!c.outOfStock;
      return `<button type="button" class="color-swatch ${selectedSecondary === c.id ? "active" : ""} ${oos ? "oos" : ""}" style="background:${c.hex}" data-id="${c.id}" ${oos ? "disabled" : ""}></button>`;
    }).join("");
    secBox.querySelectorAll(".color-swatch:not(.oos)").forEach(btn => {
      btn.onclick = () => { selectedSecondary = selectedSecondary === btn.dataset.id ? null : btn.dataset.id; renderModalColors(); };
    });
    const s = filamentColors.find(c => c.id === selectedSecondary);
    if (secLab) secLab.textContent = s ? s.name : "None";
  }
}

function closeModal() {
  productModal.classList.remove("open"); modalOverlay.classList.remove("open");
}
if (modalClose) modalClose.onclick = closeModal;
if (modalOverlay) modalOverlay.onclick = closeModal;

if (modalAddBtn) modalAddBtn.onclick = () => {
  if (!selectedProduct || !selectedColor) return;
  const color = filamentColors.find(c => c.id === selectedColor);
  if (!color || color.outOfStock) { showToast("That color is out of stock"); return; }
  let secondaryName = null, secondaryHex = null;
  if (selectedSecondary) {
    const s = filamentColors.find(c => c.id === selectedSecondary);
    if (s && !s.outOfStock) { secondaryName = s.name; secondaryHex = s.hex; }
  }
  cart.push({
    id: selectedProduct.id, title: selectedProduct.title, price: selectedProduct.price,
    emoji: selectedProduct.emoji, image: (selectedProduct.images && selectedProduct.images[0]) || selectedProduct.image || "",
    colorId: selectedColor, colorName: color.name, colorHex: color.hex,
    secondaryName, secondaryHex, qty: 1
  });
  localStorage.setItem("nexaprint-cart", JSON.stringify(cart));
  updateCartUI(); closeModal();
  showToast(`${selectedProduct.title} (${secondaryName ? color.name + " + " + secondaryName : color.name}) added to cart`);
};

function updateCartUI() {
  const totalQty = cart.reduce((s, i) => s + i.qty, 0);
  const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
  if (cartCount) cartCount.textContent = totalQty;
  if (cartTotal) cartTotal.textContent = "$" + total.toFixed(2);
  if (!cartItems) return;
  if (!cart.length) { cartItems.innerHTML = `<div class="cart-empty">Your cart is empty</div>`; return; }
  cartItems.innerHTML = cart.map((item, idx) => `
    <div class="cart-item">
      <div class="cart-item-img">${item.image ? `<img src="${item.image}" alt="">` : (item.emoji || "📦")}</div>
      <div class="cart-item-info">
        <div class="cart-item-title">${item.title}</div>
        <div class="cart-item-meta">
          <span class="cart-color-dot" style="background:${item.colorHex}"></span>
          ${item.secondaryHex ? `<span class="cart-color-dot" style="background:${item.secondaryHex}"></span>` : ""}
          ${item.secondaryName ? item.colorName + " + " + item.secondaryName : item.colorName} · $${Number(item.price).toFixed(2)}
        </div>
        <div class="cart-item-actions">
          <button class="qty-btn" data-act="-" data-i="${idx}">−</button>
          <span>${item.qty}</span>
          <button class="qty-btn" data-act="+" data-i="${idx}">+</button>
          <button class="remove-btn" data-i="${idx}">Remove</button>
        </div>
      </div>
    </div>`).join("");
  cartItems.querySelectorAll(".qty-btn").forEach(b => b.onclick = () => {
    const i = Number(b.dataset.i); if (b.dataset.act === "+") cart[i].qty++; else cart[i].qty = Math.max(1, cart[i].qty - 1);
    localStorage.setItem("nexaprint-cart", JSON.stringify(cart)); updateCartUI();
  });
  cartItems.querySelectorAll(".remove-btn").forEach(b => b.onclick = () => {
    cart.splice(Number(b.dataset.i), 1); localStorage.setItem("nexaprint-cart", JSON.stringify(cart)); updateCartUI();
  });
}

function openCart() { cartDrawer.classList.add("open"); cartOverlay.classList.add("open"); }
function closeCartDrawer() { cartDrawer.classList.remove("open"); cartOverlay.classList.remove("open"); }
if (cartBtn) cartBtn.onclick = openCart;
if (closeCart) closeCart.onclick = closeCartDrawer;
if (cartOverlay) cartOverlay.onclick = closeCartDrawer;
if (menuBtn && nav) menuBtn.onclick = () => nav.classList.toggle("open");
filterBtns.forEach(btn => btn.onclick = () => {
  filterBtns.forEach(b => b.classList.remove("active")); btn.classList.add("active");
  currentFilter = btn.dataset.filter; renderProducts();
});

function showToast(msg) {
  if (!toast) return; toast.textContent = msg; toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2200);
}

function openSuccessModal(title, message) {
  const t = document.getElementById("successTitle");
  const m = document.getElementById("successMessage");
  if (t) t.textContent = title; if (m) m.textContent = message;
  document.getElementById("successModal")?.classList.add("open");
  document.getElementById("successOverlay")?.classList.add("open");
}
document.getElementById("successClose")?.addEventListener("click", () => {
  document.getElementById("successModal")?.classList.remove("open");
  document.getElementById("successOverlay")?.classList.remove("open");
});

function renderQuoteColorPickers() {
  const primaryBox = document.getElementById("quoteColorOptions");
  const secondaryBox = document.getElementById("quoteSecondaryOptions");
  const primaryLabel = document.getElementById("quoteColorLabel");
  const secondaryLabel = document.getElementById("quoteSecondaryLabel");
  if (!primaryBox || !secondaryBox) return;
  const colors = filamentColors.length ? filamentColors : [
    { id: "yellow", name: "Yellow", hex: "#f5d000" },
    { id: "red", name: "Red", hex: "#e63939", outOfStock: true },
    { id: "green", name: "Green", hex: "#2f9e44" },
    { id: "clear", name: "Clear", hex: "#d8eef5" },
    { id: "gold", name: "Gold", hex: "#e6a817" },
    { id: "blue", name: "Blue", hex: "#2b6cb0" },
    { id: "black", name: "Black", hex: "#1a1a1a" },
    { id: "orange", name: "Orange", hex: "#f76707" },
    { id: "white", name: "White", hex: "#f5f5f5" }
  ];
  if (!quotePrimaryColor) {
    const first = colors.find(c => !c.outOfStock) || colors[0];
    if (first) quotePrimaryColor = first.id;
  }
  function paint(box, selectedId, isSecondary) {
    box.innerHTML = colors.map(c => {
      const oos = !!c.outOfStock;
      const active = selectedId === c.id;
      return `<button type="button" class="color-swatch ${active ? "active" : ""} ${oos ? "oos" : ""}" style="--swatch-color:${c.hex};background:${c.hex}" data-id="${c.id}" title="${c.name}${oos ? " (Out of stock)" : ""}" ${oos ? "disabled" : ""}></button>`;
    }).join("");
    box.querySelectorAll(".color-swatch:not(.oos)").forEach(btn => {
      btn.addEventListener("click", () => {
        if (isSecondary) quoteSecondaryColor = quoteSecondaryColor === btn.dataset.id ? null : btn.dataset.id;
        else quotePrimaryColor = btn.dataset.id;
        renderQuoteColorPickers();
      });
    });
  }
  paint(primaryBox, quotePrimaryColor, false);
  paint(secondaryBox, quoteSecondaryColor, true);
  const p = colors.find(c => c.id === quotePrimaryColor);
  const s = colors.find(c => c.id === quoteSecondaryColor);
  if (primaryLabel) primaryLabel.textContent = p ? p.name : "None selected";
  if (secondaryLabel) secondaryLabel.textContent = s ? s.name : "None";
}

document.getElementById("quoteForm")?.addEventListener("submit", async e => {
  e.preventDefault();
  const form = e.target;
  const name = form.querySelector("#name")?.value?.trim() || "";
  const email = form.querySelector("#email")?.value?.trim() || "";
  const description = form.querySelector("#description")?.value?.trim() || "";
  const fileLinks = form.querySelector("#fileLinks")?.value?.trim() || "";
  if (!name || !email || !description) { showToast("Please fill in name, email, and description"); return; }
  const submitBtn = form.querySelector('button[type="submit"]');
  if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = "Sending..."; }
  const session = (typeof npCurrentUser === "function" && npCurrentUser()) || null;
  const username = session ? session.username : "guest";
  const colorsList = filamentColors.length ? filamentColors : [];
  const primary = colorsList.find(c => c.id === quotePrimaryColor);
  const secondary = colorsList.find(c => c.id === quoteSecondaryColor);
  const colorLine = primary ? (secondary ? primary.name + " + " + secondary.name : primary.name) : "Not specified";
  const message = `Custom quote request\n\nUsername: ${username}\nName: ${name}\nEmail: ${email}\nColors: ${colorLine}\n\nDescription:\n${description}\n\nFile links:\n${fileLinks || "No links provided"}`;
  try {
    let savedOrder = null;
    if (typeof npCreateOrder === "function") {
      savedOrder = await npCreateOrder({
        username, customerName: name, email, type: "custom", items: [], total: 0,
        notes: fileLinks || "",
        message: description + (colorLine !== "Not specified" ? "\nColors: " + colorLine : "")
      });
    }
    const res = await fetch("https://api.web3forms.com/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({
        access_key: "cdf3cecf-fa99-4d0a-b716-c5fac7258b18",
        subject: `NexaPrint Custom Quote - ${username} - ${name}`,
        from_name: "NexaPrint Shop", name, email, username,
        order_id: savedOrder ? savedOrder.id : "", message, colors: colorLine,
        file_links: fileLinks || "none"
      })
    });
    const data = await res.json();
    if (data.success) {
      form.reset(); quotePrimaryColor = null; quoteSecondaryColor = null; renderQuoteColorPickers();
      openSuccessModal("Quote request received!", "Thanks! We've received your custom print request and will reply within 24 hours with a quote.");
    } else { showToast("Could not send. Please try again or email us."); console.error(data); }
  } catch (err) {
    console.error(err); showToast("Could not send. Please try again or email us.");
  } finally {
    if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = "Request Quote"; }
  }
});

document.getElementById("checkoutBtn")?.addEventListener("click", () => {
  if (!cart.length) { showToast("Cart is empty"); return; }
  closeCartDrawer();
  const sum = document.getElementById("checkoutSummary");
  if (sum) {
    const lines = cart.map(i => {
      const colors = i.secondaryName ? i.colorName + " + " + i.secondaryName : i.colorName;
      return `• ${i.title} (${colors}) × ${i.qty} = $${(i.price * i.qty).toFixed(2)}`;
    });
    const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
    sum.innerHTML = lines.join("<br>") + `<br><br><strong>Total: $${total.toFixed(2)}</strong>`;
  }
  document.getElementById("checkoutModal")?.classList.add("open");
  document.getElementById("checkoutOverlay")?.classList.add("open");
});
document.getElementById("checkoutClose")?.addEventListener("click", () => {
  document.getElementById("checkoutModal")?.classList.remove("open");
  document.getElementById("checkoutOverlay")?.classList.remove("open");
});
document.getElementById("checkoutOverlay")?.addEventListener("click", () => {
  document.getElementById("checkoutModal")?.classList.remove("open");
  document.getElementById("checkoutOverlay")?.classList.remove("open");
});

document.getElementById("checkoutForm")?.addEventListener("submit", async e => {
  e.preventDefault();
  const first = document.getElementById("checkoutFirst")?.value?.trim() || "";
  const last = document.getElementById("checkoutLast")?.value?.trim() || "";
  const note = document.getElementById("checkoutNote")?.value?.trim() || "";
  if (!first || !last) { showToast("Enter first and last name"); return; }
  const fullName = first + " " + last;
  const session = (typeof npCurrentUser === "function" && npCurrentUser()) || null;
  const username = session ? session.username : "guest";
  const total = cart.reduce((s, i) => s + i.price * i.qty, 0);
  const lines = cart.map(i => {
    const colors = i.secondaryName ? i.colorName + " + " + i.secondaryName : i.colorName;
    return `• ${i.title} (${colors}) × ${i.qty} = $${(i.price * i.qty).toFixed(2)}`;
  }).join("\n");
  const message = `Shop order\n\nUsername: ${username}\nCustomer: ${fullName}\n\nItems:\n${lines}\n\nTotal: $${total.toFixed(2)}\n\nNotes: ${note || "none"}`;
  const btn = document.getElementById("checkoutSubmit");
  if (btn) { btn.disabled = true; btn.textContent = "Sending..."; }
  try {
    let savedOrder = null;
    if (typeof npCreateOrder === "function") {
      savedOrder = await npCreateOrder({
        username, customerName: fullName, email: session?.email || "",
        type: "shop", items: cart.map(i => ({ title: i.title, qty: i.qty, price: i.price, colorName: i.colorName, secondaryName: i.secondaryName })),
        total, notes: note, message: lines
      });
    }
    const res = await fetch("https://api.web3forms.com/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({
        access_key: "cdf3cecf-fa99-4d0a-b716-c5fac7258b18",
        subject: `NexaPrint Order - ${username} - ${fullName}`,
        from_name: "NexaPrint Shop", name: fullName, username,
        order_id: savedOrder ? savedOrder.id : "", message, total: total.toFixed(2)
      })
    });
    const data = await res.json();
    if (data.success) {
      cart = []; localStorage.setItem("nexaprint-cart", JSON.stringify(cart)); updateCartUI();
      document.getElementById("checkoutModal")?.classList.remove("open");
      document.getElementById("checkoutOverlay")?.classList.remove("open");
      document.getElementById("checkoutForm")?.reset();
      openSuccessModal("Order received!", "Thanks! We've got your order and will contact you soon to confirm payment and shipping.");
    } else showToast("Could not send order. Try again.");
  } catch (err) {
    console.error(err); showToast("Could not send order. Try again.");
  } finally {
    if (btn) { btn.disabled = false; btn.textContent = "Place Order"; }
  }
});

document.getElementById("contactForm")?.addEventListener("submit", e => {
  e.preventDefault(); showToast("Message sent (demo)"); e.target.reset();
});

loadProducts();
