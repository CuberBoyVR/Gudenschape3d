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

function showToast(msg) {
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2200);
}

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
        <div class="product-desc">${(p.description || "").slice(0, 100)}${(p.description || "").length > 100 ? "…" : ""}</div>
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
    btn.addEventListener("click", () => openProductModal(btn.dataset.id));
  });
}

function openProductModal(id) {
  selectedProduct = products.find(p => String(p.id) === String(id));
  if (!selectedProduct) return;
  const imgs = selectedProduct.images && selectedProduct.images.length
    ? selectedProduct.images
    : (selectedProduct.image ? [selectedProduct.image] : []);
  const thumbsEl = document.getElementById("modalThumbs");
  if (imgs.length) {
    modalImage.style.display = "block";
    modalImage.src = imgs[0];
    modalEmoji.style.display = "none";
    if (thumbsEl) {
      if (imgs.length > 1) {
        thumbsEl.style.display = "flex";
        thumbsEl.innerHTML = imgs.map((src, i) =>
          `<button type="button" class="modal-thumb ${i === 0 ? "active" : ""}" data-src="${src}"><img src="${src}" alt=""></button>`
        ).join("");
        thumbsEl.querySelectorAll(".modal-thumb").forEach(btn => {
          btn.onclick = () => {
            modalImage.src = btn.dataset.src;
            thumbsEl.querySelectorAll(".modal-thumb").forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
          };
        });
      } else {
        thumbsEl.style.display = "none";
        thumbsEl.innerHTML = "";
      }
    }
  } else {
    modalImage.style.display = "none";
    modalEmoji.style.display = "block";
    modalEmoji.textContent = selectedProduct.emoji || "📦";
    if (thumbsEl) { thumbsEl.style.display = "none"; thumbsEl.innerHTML = ""; }
  }
  modalTitle.textContent = selectedProduct.title;
  modalDesc.textContent = selectedProduct.description || "";
  modalPrice.textContent = `$${Number(selectedProduct.price).toFixed(2)}`;
  const available = (selectedProduct.colors || []).map(cid => filamentColors.find(c => c.id === cid)).filter(Boolean);
  const first = available.find(c => !c.outOfStock) || available[0];
  selectedColor = first ? first.id : null;
  selectedSecondary = null;
  renderModalColors();
  const sec = document.getElementById("secondaryColorSection");
  if (sec) sec.style.display = (selectedProduct.secondaryColors && selectedProduct.secondaryColors.length) ? "block" : "none";
  productModal.classList.add("open");
  modalOverlay.classList.add("open");
  document.body.style.overflow = "hidden";
}

function renderModalColors() {
  if (!colorOptions || !selectedProduct) return;
  const ids = selectedProduct.colors || [];
  colorOptions.innerHTML = ids.map(cid => {
    const c = filamentColors.find(x => x.id === cid);
    if (!c) return "";
    const oos = !!c.outOfStock;
    return `<button type="button" class="color-swatch ${selectedColor === c.id ? "active" : ""} ${oos ? "oos" : ""}" style="background:${c.hex}" data-id="${c.id}" title="${c.name}${oos ? " (Out of stock)" : ""}" ${oos ? "disabled" : ""}></button>`;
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
      btn.onclick = () => {
        selectedSecondary = selectedSecondary === btn.dataset.id ? null : btn.dataset.id;
        renderModalColors();
      };
    });
    const s = filamentColors.find(c => c.id === selectedSecondary);
    if (secLab) secLab.textContent = s ? s.name : "None";
  }
}

function closeProductModal() {
  productModal.classList.remove("open");
  modalOverlay.classList.remove("open");
  document.body.style.overflow = "";
}

function saveCart() {
  localStorage.setItem("nexaprint-cart", JSON.stringify(cart));
}

function addToCartWithColor() {
  if (!selectedProduct || !selectedColor) {
    showToast("Please select a color");
    return;
  }
  const color = filamentColors.find(c => c.id === selectedColor);
  if (!color || color.outOfStock) {
    showToast("That color is out of stock");
    return;
  }
  let secondaryName = null, secondaryHex = null, secondaryId = null;
  if (selectedSecondary) {
    const s = filamentColors.find(c => c.id === selectedSecondary);
    if (s && !s.outOfStock) {
      secondaryName = s.name;
      secondaryHex = s.hex;
      secondaryId = s.id;
    }
  }
  const cartKey = secondaryId
    ? `${selectedProduct.id}-${selectedColor}-${secondaryId}`
    : `${selectedProduct.id}-${selectedColor}`;
  const existing = cart.find(item => item.cartKey === cartKey);
  if (existing) {
    existing.qty += 1;
  } else {
    cart.push({
      cartKey,
      id: selectedProduct.id,
      title: selectedProduct.title,
      price: selectedProduct.price,
      emoji: selectedProduct.emoji,
      image: (selectedProduct.images && selectedProduct.images[0]) || selectedProduct.image || "",
      colorId: selectedColor,
      colorName: color.name,
      colorHex: color.hex,
      secondaryName,
      secondaryHex,
      qty: 1
    });
  }
  saveCart();
  updateCartUI();
  closeProductModal();
  const colorText = secondaryName ? `${color.name} + ${secondaryName}` : color.name;
  showToast(`${selectedProduct.title} (${colorText}) added to cart`);
}

function removeFromCart(cartKey) {
  cart = cart.filter(item => item.cartKey !== cartKey);
  saveCart();
  updateCartUI();
}

function changeQty(cartKey, delta) {
  const item = cart.find(i => i.cartKey === cartKey);
  if (!item) return;
  item.qty += delta;
  if (item.qty <= 0) removeFromCart(cartKey);
  else { saveCart(); updateCartUI(); }
}

function updateCartUI() {
  const totalItems = cart.reduce((sum, i) => sum + i.qty, 0);
  if (cartCount) cartCount.textContent = totalItems;
  if (!cartItems) return;
  if (cart.length === 0) {
    cartItems.innerHTML = `<p class="cart-empty">Your cart is empty</p>`;
  } else {
    cartItems.innerHTML = cart.map(item => `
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
            <button class="qty-btn" data-action="dec" data-key="${item.cartKey}">−</button>
            <span>${item.qty}</span>
            <button class="qty-btn" data-action="inc" data-key="${item.cartKey}">+</button>
            <button class="remove-btn" data-key="${item.cartKey}">Remove</button>
          </div>
        </div>
      </div>`).join("");
    cartItems.querySelectorAll(".qty-btn").forEach(btn => {
      btn.onclick = () => changeQty(btn.dataset.key, btn.dataset.action === "inc" ? 1 : -1);
    });
    cartItems.querySelectorAll(".remove-btn").forEach(btn => {
      btn.onclick = () => removeFromCart(btn.dataset.key);
    });
  }
  const total = cart.reduce((sum, i) => sum + i.price * i.qty, 0);
  if (cartTotal) cartTotal.textContent = `$${total.toFixed(2)}`;
}

function openCart() {
  cartDrawer.classList.add("open");
  cartOverlay.classList.add("open");
}
function closeCartDrawer() {
  cartDrawer.classList.remove("open");
  cartOverlay.classList.remove("open");
}

/* ===== Quote color pickers ===== */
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

/* ===== Quote form ===== */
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
  const message =
    `Custom quote request\n\nUsername: ${username}\nName: ${name}\nEmail: ${email}\nColors: ${colorLine}\n\nDescription:\n${description}\n\nFile links:\n${fileLinks || "No links provided"}`;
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
    } else { showToast("Could not send. Please try again or email us."); }
  } catch (err) {
    console.error(err); showToast("Could not send. Please try again or email us.");
  } finally {
    if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = "Request Quote"; }
  }
});

/* ===== Checkout Modal + Auth choice ===== */
const checkoutModal = document.getElementById("checkoutModal");
const checkoutOverlay = document.getElementById("checkoutOverlay");
const checkoutClose = document.getElementById("checkoutClose");
const checkoutForm = document.getElementById("checkoutForm");
const checkoutSummary = document.getElementById("checkoutSummary");
const checkoutSub = document.getElementById("checkoutSub");
const successModal = document.getElementById("successModal");
const successOverlay = document.getElementById("successOverlay");
const successClose = document.getElementById("successClose");
const successTitle = document.getElementById("successTitle");
const successMessage = document.getElementById("successMessage");

const authChoiceModal = document.getElementById("authChoiceModal");
const authChoiceOverlay = document.getElementById("authChoiceOverlay");
const authChoiceClose = document.getElementById("authChoiceClose");
const authChoiceStep = document.getElementById("authChoiceStep");
const authInlineStep = document.getElementById("authInlineStep");
const choiceAccount = document.getElementById("choiceAccount");
const choiceGuest = document.getElementById("choiceGuest");
const authBackToChoice = document.getElementById("authBackToChoice");
const authInlineForm = document.getElementById("authInlineForm");
const authInlineError = document.getElementById("authInlineError");
const authTabLogin = document.getElementById("authTabLogin");
const authTabRegister = document.getElementById("authTabRegister");
const authInlineUserLabel = document.getElementById("authInlineUserLabel");
const authInlineEmailGroup = document.getElementById("authInlineEmailGroup");
const authInlineSubmit = document.getElementById("authInlineSubmit");
const authInlineTitle = document.getElementById("authInlineTitle");

let authInlineMode = "login";

function openAuthChoiceModal() {
  if (cart.length === 0) {
    showToast("Your cart is empty");
    return;
  }
  const session = (typeof npCurrentUser === "function" && npCurrentUser()) || null;
  if (session) {
    openCheckoutModal();
    return;
  }
  if (authChoiceStep) authChoiceStep.style.display = "";
  if (authInlineStep) authInlineStep.style.display = "none";
  if (authInlineForm) authInlineForm.reset();
  if (authInlineError) authInlineError.style.display = "none";
  setAuthInlineMode("login");
  authChoiceModal.classList.add("open");
  authChoiceOverlay.classList.add("open");
  document.body.style.overflow = "hidden";
  closeCartDrawer();
}

function closeAuthChoiceModal() {
  if (authChoiceModal) authChoiceModal.classList.remove("open");
  if (authChoiceOverlay) authChoiceOverlay.classList.remove("open");
  document.body.style.overflow = "";
}

function setAuthInlineMode(mode) {
  authInlineMode = mode;
  if (authTabLogin) authTabLogin.classList.toggle("active", mode === "login");
  if (authTabRegister) authTabRegister.classList.toggle("active", mode === "register");
  if (authInlineEmailGroup) authInlineEmailGroup.style.display = mode === "register" ? "block" : "none";
  const emailInput = document.getElementById("authInlineEmail");
  if (emailInput) emailInput.required = mode === "register";
  if (authInlineUserLabel) authInlineUserLabel.textContent = mode === "login" ? "Username or email" : "Username";
  const userInput = document.getElementById("authInlineUser");
  if (userInput) userInput.placeholder = mode === "login" ? "Username or email" : "Choose a username";
  const passInput = document.getElementById("authInlinePass");
  if (passInput) passInput.autocomplete = mode === "login" ? "current-password" : "new-password";
  if (authInlineTitle) authInlineTitle.textContent = mode === "login" ? "Sign in" : "Create account";
  if (authInlineSubmit) authInlineSubmit.textContent = mode === "login" ? "Log in & continue" : "Create account & continue";
  if (authInlineError) authInlineError.style.display = "none";
}

function openCheckoutModal() {
  if (cart.length === 0) {
    showToast("Your cart is empty");
    return;
  }
  const total = cart.reduce((sum, i) => sum + i.price * i.qty, 0);
  const count = cart.reduce((sum, i) => sum + i.qty, 0);
  if (checkoutSummary) {
    checkoutSummary.innerHTML = `<strong>${count} item${count === 1 ? "" : "s"}</strong> · Total <strong>$${total.toFixed(2)}</strong>`;
  }
  if (checkoutForm) checkoutForm.reset();
  const session = (typeof npCurrentUser === "function" && npCurrentUser()) || null;
  if (checkoutSub) {
    checkoutSub.textContent = session
      ? `Signed in as ${session.username}. Enter your name to place the order — you'll be able to track it on your Account page.`
      : "Enter your name to place the order. We'll email you to arrange payment and shipping.";
  }
  closeAuthChoiceModal();
  checkoutModal.classList.add("open");
  checkoutOverlay.classList.add("open");
  document.body.style.overflow = "hidden";
  closeCartDrawer();
}

function closeCheckoutModal() {
  checkoutModal.classList.remove("open");
  checkoutOverlay.classList.remove("open");
  document.body.style.overflow = "";
}

function openSuccessModal(title, message) {
  if (successTitle) successTitle.textContent = title;
  if (successMessage) successMessage.textContent = message;
  successModal.classList.add("open");
  successOverlay.classList.add("open");
  document.body.style.overflow = "hidden";
}

function closeSuccessModal() {
  successModal.classList.remove("open");
  successOverlay.classList.remove("open");
  document.body.style.overflow = "";
}

if (checkoutBtn) checkoutBtn.addEventListener("click", openAuthChoiceModal);
if (checkoutClose) checkoutClose.addEventListener("click", closeCheckoutModal);
if (checkoutOverlay) checkoutOverlay.addEventListener("click", closeCheckoutModal);
if (successClose) successClose.addEventListener("click", closeSuccessModal);
if (successOverlay) successOverlay.addEventListener("click", closeSuccessModal);

if (authChoiceClose) authChoiceClose.addEventListener("click", closeAuthChoiceModal);
if (authChoiceOverlay) authChoiceOverlay.addEventListener("click", closeAuthChoiceModal);
if (choiceGuest) choiceGuest.addEventListener("click", openCheckoutModal);
if (choiceAccount) choiceAccount.addEventListener("click", () => {
  if (authChoiceStep) authChoiceStep.style.display = "none";
  if (authInlineStep) authInlineStep.style.display = "";
  setAuthInlineMode("login");
});
if (authBackToChoice) authBackToChoice.addEventListener("click", () => {
  if (authInlineStep) authInlineStep.style.display = "none";
  if (authChoiceStep) authChoiceStep.style.display = "";
  if (authInlineError) authInlineError.style.display = "none";
});
if (authTabLogin) authTabLogin.addEventListener("click", () => setAuthInlineMode("login"));
if (authTabRegister) authTabRegister.addEventListener("click", () => setAuthInlineMode("register"));

if (authInlineForm) authInlineForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const username = document.getElementById("authInlineUser")?.value?.trim() || "";
  const password = document.getElementById("authInlinePass")?.value || "";
  const email = document.getElementById("authInlineEmail")?.value?.trim() || "";
  if (authInlineError) authInlineError.style.display = "none";
  if (authInlineSubmit) {
    authInlineSubmit.disabled = true;
    authInlineSubmit.textContent = authInlineMode === "login" ? "Signing in..." : "Creating...";
  }
  try {
    if (typeof npLogin !== "function" || typeof npRegister !== "function") {
      throw new Error("Auth not available");
    }
    const result = authInlineMode === "login"
      ? await npLogin(username, password)
      : await npRegister(username, password, email);
    if (!result || !result.ok) {
      if (authInlineError) {
        authInlineError.textContent = (result && result.error) || "Something went wrong";
        authInlineError.style.display = "block";
      }
      return;
    }
    showToast(authInlineMode === "login" ? "Signed in" : "Account created");
    openCheckoutModal();
  } catch (err) {
    if (authInlineError) {
      authInlineError.textContent = err.message || "Something went wrong";
      authInlineError.style.display = "block";
    }
  } finally {
    if (authInlineSubmit) {
      authInlineSubmit.disabled = false;
      authInlineSubmit.textContent = authInlineMode === "login" ? "Log in & continue" : "Create account & continue";
    }
  }
});

/* ===== Checkout submit ===== */
if (checkoutForm) checkoutForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const firstName = document.getElementById("checkoutFirst")?.value?.trim() || "";
  const lastName = document.getElementById("checkoutLast")?.value?.trim() || "";
  const note = document.getElementById("checkoutNote")?.value?.trim() || "";
  if (!firstName || !lastName) return;
  const name = `${firstName} ${lastName}`;
  const lines = cart.map(item => {
    const colors = item.secondaryName ? `${item.colorName} + ${item.secondaryName}` : item.colorName;
    return `• ${item.title} (${colors}) × ${item.qty} = $${(item.price * item.qty).toFixed(2)}`;
  });
  const total = cart.reduce((sum, i) => sum + i.price * i.qty, 0);
  const session = (typeof npCurrentUser === "function" && npCurrentUser()) || null;
  const username = session ? session.username : "guest";
  const summary =
    `SHOP ORDER\n\n` +
    `Username: ${username}\n` +
    `Customer: ${name}\n\n` +
    `Items:\n${lines.join("\n")}\n\n` +
    `TOTAL: $${total.toFixed(2)}\n` +
    (note ? `\nNotes: ${note}\n` : "") +
    `\nPlease contact the customer to arrange payment and shipping.`;
  const submitBtn = document.getElementById("checkoutSubmit");
  if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = "Sending..."; }
  try {
    let savedOrder = null;
    if (typeof npCreateOrder === "function") {
      savedOrder = await npCreateOrder({
        username,
        customerName: name,
        email: session?.email || "",
        type: "shop",
        items: cart.map(i => ({
          title: i.title,
          qty: i.qty,
          price: i.price,
          colorName: i.colorName,
          secondaryName: i.secondaryName || null
        })),
        total,
        notes: note
      });
    }
    const res = await fetch("https://api.web3forms.com/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({
        access_key: "cdf3cecf-fa99-4d0a-b716-c5fac7258b18",
        subject: `NexaPrint Shop Order - $${total.toFixed(2)} - ${username} - ${name}`,
        from_name: "NexaPrint Shop",
        name: name,
        email: session?.email || "order@nexaprint.local",
        username: username,
        order_id: savedOrder ? savedOrder.id : "",
        message: summary,
        total: `$${total.toFixed(2)}`
      })
    });
    const data = await res.json();
    if (data.success) {
      cart = [];
      saveCart();
      updateCartUI();
      closeCheckoutModal();
      const trackNote = session
        ? " Track it anytime on your Account page."
        : " Create an account next time to track order progress.";
      openSuccessModal(
        "Order received!",
        `Thanks ${firstName}! We've got your order and will contact you soon to confirm payment and shipping.${trackNote}`
      );
    } else {
      showToast("Could not send order. Please try again.");
    }
  } catch (err) {
    console.error(err);
    showToast("Could not send order. Please try again.");
  } finally {
    if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = "Place Order"; }
  }
});

/* ===== Contact form ===== */
document.getElementById("contactForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = document.getElementById("c-name")?.value?.trim() || "";
  const email = document.getElementById("c-email")?.value?.trim() || "";
  const message = document.getElementById("c-message")?.value?.trim() || "";
  if (!name || !email || !message) return;
  try {
    const res = await fetch("https://api.web3forms.com/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({
        access_key: "cdf3cecf-fa99-4d0a-b716-c5fac7258b18",
        subject: `NexaPrint Contact - ${name}`,
        from_name: "NexaPrint Contact",
        name, email, message
      })
    });
    const data = await res.json();
    if (data.success) {
      showToast("Message sent. We'll get back to you soon.");
      e.target.reset();
    } else showToast("Could not send. Please try again.");
  } catch {
    showToast("Could not send. Please try again.");
  }
});

/* ===== Mobile Menu ===== */
if (menuBtn && nav) {
  menuBtn.addEventListener("click", () => nav.classList.toggle("open"));
  nav.querySelectorAll("a").forEach(link => {
    link.addEventListener("click", () => nav.classList.remove("open"));
  });
}

/* ===== Event Listeners ===== */
if (cartBtn) cartBtn.addEventListener("click", openCart);
if (closeCart) closeCart.addEventListener("click", closeCartDrawer);
if (cartOverlay) cartOverlay.addEventListener("click", closeCartDrawer);
if (modalClose) modalClose.addEventListener("click", closeProductModal);
if (modalOverlay) modalOverlay.addEventListener("click", closeProductModal);
if (modalAddBtn) modalAddBtn.addEventListener("click", addToCartWithColor);

filterBtns.forEach(btn => {
  btn.addEventListener("click", () => {
    filterBtns.forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    currentFilter = btn.dataset.filter;
    renderProducts();
  });
});

/* ===== Init ===== */
loadProducts();
updateCartUI();
