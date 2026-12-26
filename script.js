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
    if (productGrid) productGrid.innerHTML = `<p style="grid-column:1/-1;text-align:center;color:#ff6b6b;padding:2rem;">Could not load products.json</p>`;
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
    const media = img ? `<img class="product-photo" src="${img}" alt="${p.title}">` : `<span class="product-emoji">${p.emoji || "📦"}</span>`;
    return `<div class="product-card" data-id="${p.id}"><div class="product-image">${p.badge ? `<span class="product-badge">${p.badge}</span>` : ""}${media}</div><div class="product-body"><div class="product-category">${p.categoryLabel || p.category || ""}</div><div class="product-title">${p.title}</div><div class="product-desc">${(p.description || "").slice(0, 100)}</div><div class="product-footer"><span class="product-price">$${Number(p.price).toFixed(2)}</span><button class="add-btn" data-id="${p.id}">Choose</button></div></div></div>`;
  }).join("");
  productGrid.querySelectorAll(".add-btn").forEach(btn => btn.addEventListener("click", () => openProductModal(btn.dataset.id)));
}

function openProductModal(id) {
  selectedProduct = products.find(p => String(p.id) === String(id));
  if (!selectedProduct) return;
  const imgs = selectedProduct.images && selectedProduct.images.length ? selectedProduct.images : (selectedProduct.image ? [selectedProduct.image] : []);
  if (imgs.length) { modalImage.style.display = "block"; modalImage.src = imgs[0]; modalEmoji.style.display = "none"; }
  else { modalImage.style.display = "none"; modalEmoji.style.display = "block"; modalEmoji.textContent = selectedProduct.emoji || "📦"; }
  modalTitle.textContent = selectedProduct.title;
  modalDesc.textContent = selectedProduct.description || "";
  modalPrice.textContent = `$${Number(selectedProduct.price).toFixed(2)}`;
  const available = (selectedProduct.colors || []).map(cid => filamentColors.find(c => c.id === cid)).filter(Boolean);
  selectedColor = (available.find(c => !c.outOfStock) || available[0] || {}).id || null;
  selectedSecondary = null;
  renderModalColors();
  const sec = document.getElementById("secondaryColorSection");
  if (sec) sec.style.display = (selectedProduct.secondaryColors && selectedProduct.secondaryColors.length) ? "block" : "none";
  productModal.classList.add("open"); modalOverlay.classList.add("open"); document.body.style.overflow = "hidden";
}

function renderModalColors() {
  if (!colorOptions || !selectedProduct) return;
  colorOptions.innerHTML = (selectedProduct.colors || []).map(cid => {
    const c = filamentColors.find(x => x.id === cid); if (!c) return "";
    const oos = !!c.outOfStock;
    return `<button type="button" class="color-swatch ${selectedColor === c.id ? "active" : ""} ${oos ? "oos" : ""}" style="background:${c.hex}" data-id="${c.id}" ${oos ? "disabled" : ""}></button>`;
  }).join("");
  colorOptions.querySelectorAll(".color-swatch:not(.oos)").forEach(btn => { btn.onclick = () => { selectedColor = btn.dataset.id; renderModalColors(); }; });
  const lab = filamentColors.find(c => c.id === selectedColor);
  if (selectedColorLabel) selectedColorLabel.textContent = lab ? lab.name : "—";
  const secBox = document.getElementById("secondaryColorOptions");
  const secLab = document.getElementById("selectedSecondaryLabel");
  if (secBox && selectedProduct.secondaryColors) {
    secBox.innerHTML = selectedProduct.secondaryColors.map(cid => {
      const c = filamentColors.find(x => x.id === cid); if (!c) return "";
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

function closeProductModal() { productModal.classList.remove("open"); modalOverlay.classList.remove("open"); document.body.style.overflow = ""; }
function saveCart() { localStorage.setItem("nexaprint-cart", JSON.stringify(cart)); }

function addToCartWithColor() {
  if (!selectedProduct || !selectedColor) { showToast("Please select a color"); return; }
  const color = filamentColors.find(c => c.id === selectedColor);
  if (!color || color.outOfStock) { showToast("That color is out of stock"); return; }
  let secondaryName = null, secondaryHex = null, secondaryId = null;
  if (selectedSecondary) {
    const s = filamentColors.find(c => c.id === selectedSecondary);
    if (s && !s.outOfStock) { secondaryName = s.name; secondaryHex = s.hex; secondaryId = s.id; }
  }
  const cartKey = secondaryId ? `${selectedProduct.id}-${selectedColor}-${secondaryId}` : `${selectedProduct.id}-${selectedColor}`;
  const existing = cart.find(item => item.cartKey === cartKey);
  if (existing) existing.qty += 1;
  else cart.push({ cartKey, id: selectedProduct.id, title: selectedProduct.title, price: selectedProduct.price, emoji: selectedProduct.emoji, image: (selectedProduct.images && selectedProduct.images[0]) || selectedProduct.image || "", colorId: selectedColor, colorName: color.name, colorHex: color.hex, secondaryName, secondaryHex, qty: 1 });
  saveCart(); updateCartUI(); closeProductModal();
  showToast(`${selectedProduct.title} added to cart`);
}

function removeFromCart(cartKey) { cart = cart.filter(item => item.cartKey !== cartKey); saveCart(); updateCartUI(); }
function changeQty(cartKey, delta) {
  const item = cart.find(i => i.cartKey === cartKey); if (!item) return;
  item.qty += delta; if (item.qty <= 0) removeFromCart(cartKey); else { saveCart(); updateCartUI(); }
}

function updateCartUI() {
  const totalItems = cart.reduce((sum, i) => sum + i.qty, 0);
  if (cartCount) cartCount.textContent = totalItems;
  if (!cartItems) return;
  if (!cart.length) cartItems.innerHTML = `<p class="cart-empty">Your cart is empty</p>`;
  else {
    cartItems.innerHTML = cart.map(item => `<div class="cart-item"><div class="cart-item-img">${item.image ? `<img src="${item.image}" alt="">` : (item.emoji || "📦")}</div><div class="cart-item-info"><div class="cart-item-title">${item.title}</div><div class="cart-item-meta"><span class="cart-color-dot" style="background:${item.colorHex}"></span>${item.secondaryName ? item.colorName + " + " + item.secondaryName : item.colorName}</div><div class="cart-item-actions"><button class="qty-btn" data-action="dec" data-key="${item.cartKey}">−</button><span>${item.qty}</span><button class="qty-btn" data-action="inc" data-key="${item.cartKey}">+</button><button class="remove-btn" data-key="${item.cartKey}">Remove</button></div></div></div>`).join("");
    cartItems.querySelectorAll(".qty-btn").forEach(btn => btn.onclick = () => changeQty(btn.dataset.key, btn.dataset.action === "inc" ? 1 : -1));
    cartItems.querySelectorAll(".remove-btn").forEach(btn => btn.onclick = () => removeFromCart(btn.dataset.key));
  }
  if (cartTotal) cartTotal.textContent = `$${cart.reduce((s, i) => s + i.price * i.qty, 0).toFixed(2)}`;
}

function openCart() { cartDrawer.classList.add("open"); cartOverlay.classList.add("open"); }
function closeCartDrawer() { cartDrawer.classList.remove("open"); cartOverlay.classList.remove("open"); }

function renderQuoteColorPickers() {
  const primaryBox = document.getElementById("quoteColorOptions");
  const secondaryBox = document.getElementById("quoteSecondaryOptions");
  if (!primaryBox || !secondaryBox) return;
  const colors = filamentColors.length ? filamentColors : [{ id: "black", name: "Black", hex: "#1a1a1a" }];
  if (!quotePrimaryColor) { const first = colors.find(c => !c.outOfStock) || colors[0]; if (first) quotePrimaryColor = first.id; }
  function paint(box, selectedId, isSecondary) {
    box.innerHTML = colors.map(c => `<button type="button" class="color-swatch ${selectedId === c.id ? "active" : ""} ${c.outOfStock ? "oos" : ""}" style="background:${c.hex}" data-id="${c.id}" ${c.outOfStock ? "disabled" : ""}></button>`).join("");
    box.querySelectorAll(".color-swatch:not(.oos)").forEach(btn => btn.addEventListener("click", () => {
      if (isSecondary) quoteSecondaryColor = quoteSecondaryColor === btn.dataset.id ? null : btn.dataset.id;
      else quotePrimaryColor = btn.dataset.id;
      renderQuoteColorPickers();
    }));
  }
  paint(primaryBox, quotePrimaryColor, false);
  paint(secondaryBox, quoteSecondaryColor, true);
  const p = colors.find(c => c.id === quotePrimaryColor);
  const s = colors.find(c => c.id === quoteSecondaryColor);
  const pl = document.getElementById("quoteColorLabel"); const sl = document.getElementById("quoteSecondaryLabel");
  if (pl) pl.textContent = p ? p.name : "None selected";
  if (sl) sl.textContent = s ? s.name : "None";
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
  const primary = filamentColors.find(c => c.id === quotePrimaryColor);
  const secondary = filamentColors.find(c => c.id === quoteSecondaryColor);
  const colorLine = primary ? (secondary ? primary.name + " + " + secondary.name : primary.name) : "Not specified";
  try {
    if (typeof npCreateOrder === "function") await npCreateOrder({ username, customerName: name, email, type: "custom", items: [], total: 0, notes: fileLinks || "", message: description });
    const res = await fetch("https://api.web3forms.com/submit", {
      method: "POST", headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({ access_key: "cdf3cecf-fa99-4d0a-b716-c5fac7258b18", subject: `Custom Quote - ${username} - ${name}`, from_name: "Shop", name, email, username, message: `Colors: ${colorLine}\n\n${description}\n\nFiles:\n${fileLinks || "none"}` })
    });
    const data = await res.json();
    if (data.success) { form.reset(); quotePrimaryColor = null; quoteSecondaryColor = null; renderQuoteColorPickers(); openSuccessModal("Quote request received!", "We'll reply within 24 hours with a quote."); }
    else showToast("Could not send. Please try again.");
  } catch (err) { console.error(err); showToast("Could not send. Please try again."); }
  finally { if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = "Request Quote"; } }
});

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
const authInlineSubmit = document.getElementById("authInlineSubmit");
let authInlineMode = "login";

function openAuthChoiceModal() {
  if (!cart.length) { showToast("Your cart is empty"); return; }
  const session = (typeof npCurrentUser === "function" && npCurrentUser()) || null;
  if (session) { openCheckoutModal(); return; }
  if (authChoiceStep) authChoiceStep.style.display = "";
  if (authInlineStep) authInlineStep.style.display = "none";
  if (authInlineForm) authInlineForm.reset();
  if (authInlineError) authInlineError.style.display = "none";
  setAuthInlineMode("login");
  authChoiceModal.classList.add("open"); authChoiceOverlay.classList.add("open");
  document.body.style.overflow = "hidden"; closeCartDrawer();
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
  const emailGroup = document.getElementById("authInlineEmailGroup");
  if (emailGroup) emailGroup.style.display = mode === "register" ? "block" : "none";
  const emailInput = document.getElementById("authInlineEmail");
  if (emailInput) emailInput.required = mode === "register";
  const userLabel = document.getElementById("authInlineUserLabel");
  if (userLabel) userLabel.textContent = mode === "login" ? "Username or email" : "Username";
  const title = document.getElementById("authInlineTitle");
  if (title) title.textContent = mode === "login" ? "Sign in" : "Create account";
  if (authInlineSubmit) authInlineSubmit.textContent = mode === "login" ? "Log in & continue" : "Create account & continue";
  if (authInlineError) authInlineError.style.display = "none";
}
function openCheckoutModal() {
  if (!cart.length) { showToast("Your cart is empty"); return; }
  const total = cart.reduce((sum, i) => sum + i.price * i.qty, 0);
  const count = cart.reduce((sum, i) => sum + i.qty, 0);
  if (checkoutSummary) checkoutSummary.innerHTML = `<strong>${count} item${count === 1 ? "" : "s"}</strong> · Total <strong>$${total.toFixed(2)}</strong>`;
  if (checkoutForm) checkoutForm.reset();
  const session = (typeof npCurrentUser === "function" && npCurrentUser()) || null;
  if (checkoutSub) checkoutSub.textContent = session ? `Signed in as ${session.username}. Enter your name to place the order.` : "Enter your name to place the order. We'll arrange payment and shipping.";
  closeAuthChoiceModal();
  checkoutModal.classList.add("open"); checkoutOverlay.classList.add("open");
  document.body.style.overflow = "hidden"; closeCartDrawer();
}
function closeCheckoutModal() { checkoutModal.classList.remove("open"); checkoutOverlay.classList.remove("open"); document.body.style.overflow = ""; }
function openSuccessModal(title, message) {
  if (successTitle) successTitle.textContent = title;
  if (successMessage) successMessage.textContent = message;
  successModal.classList.add("open"); successOverlay.classList.add("open"); document.body.style.overflow = "hidden";
}
function closeSuccessModal() { successModal.classList.remove("open"); successOverlay.classList.remove("open"); document.body.style.overflow = ""; }

if (checkoutBtn) checkoutBtn.addEventListener("click", openAuthChoiceModal);
if (checkoutClose) checkoutClose.addEventListener("click", closeCheckoutModal);
if (checkoutOverlay) checkoutOverlay.addEventListener("click", closeCheckoutModal);
if (successClose) successClose.addEventListener("click", closeSuccessModal);
if (successOverlay) successOverlay.addEventListener("click", closeSuccessModal);
if (authChoiceClose) authChoiceClose.addEventListener("click", closeAuthChoiceModal);
if (authChoiceOverlay) authChoiceOverlay.addEventListener("click", closeAuthChoiceModal);
if (choiceGuest) choiceGuest.addEventListener("click", openCheckoutModal);
if (choiceAccount) choiceAccount.addEventListener("click", () => { if (authChoiceStep) authChoiceStep.style.display = "none"; if (authInlineStep) authInlineStep.style.display = ""; setAuthInlineMode("login"); });
if (authBackToChoice) authBackToChoice.addEventListener("click", () => { if (authInlineStep) authInlineStep.style.display = "none"; if (authChoiceStep) authChoiceStep.style.display = ""; });
if (authTabLogin) authTabLogin.addEventListener("click", () => setAuthInlineMode("login"));
if (authTabRegister) authTabRegister.addEventListener("click", () => setAuthInlineMode("register"));

if (authInlineForm) authInlineForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const username = document.getElementById("authInlineUser")?.value?.trim() || "";
  const password = document.getElementById("authInlinePass")?.value || "";
  const email = document.getElementById("authInlineEmail")?.value?.trim() || "";
  if (authInlineError) authInlineError.style.display = "none";
  if (authInlineSubmit) { authInlineSubmit.disabled = true; authInlineSubmit.textContent = "Please wait..."; }
  try {
    const result = authInlineMode === "login" ? await npLogin(username, password) : await npRegister(username, password, email);
    if (!result || !result.ok) { if (authInlineError) { authInlineError.textContent = result?.error || "Failed"; authInlineError.style.display = "block"; } return; }
    showToast(authInlineMode === "login" ? "Signed in" : "Account created");
    openCheckoutModal();
  } catch (err) {
    if (authInlineError) { authInlineError.textContent = err.message || "Failed"; authInlineError.style.display = "block"; }
  } finally {
    if (authInlineSubmit) { authInlineSubmit.disabled = false; authInlineSubmit.textContent = authInlineMode === "login" ? "Log in & continue" : "Create account & continue"; }
  }
});

document.getElementById("googleInlineBtn")?.addEventListener("click", async () => {
  const btn = document.getElementById("googleInlineBtn");
  if (authInlineError) authInlineError.style.display = "none";
  if (btn) { btn.disabled = true; btn.dataset.prev = btn.innerHTML; btn.textContent = "Opening Google…"; }
  try {
    if (typeof npLoginWithGoogle !== "function") throw new Error("Google sign-in not available");
    const result = await npLoginWithGoogle();
    if (!result || !result.ok) {
      if (authInlineError) { authInlineError.textContent = result?.error || "Google sign-in failed"; authInlineError.style.display = "block"; }
      return;
    }
    showToast("Signed in with Google");
    openCheckoutModal();
  } catch (err) {
    if (authInlineError) { authInlineError.textContent = err.message || "Google sign-in failed"; authInlineError.style.display = "block"; }
  } finally {
    if (btn) { btn.disabled = false; if (btn.dataset.prev) btn.innerHTML = btn.dataset.prev; }
  }
});

if (checkoutForm) checkoutForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const firstName = document.getElementById("checkoutFirst")?.value?.trim() || "";
  const lastName = document.getElementById("checkoutLast")?.value?.trim() || "";
  const note = document.getElementById("checkoutNote")?.value?.trim() || "";
  if (!firstName || !lastName) return;
  const name = `${firstName} ${lastName}`;
  const total = cart.reduce((sum, i) => sum + i.price * i.qty, 0);
  const session = (typeof npCurrentUser === "function" && npCurrentUser()) || null;
  const username = session ? session.username : "guest";
  const lines = cart.map(item => {
    const colors = item.secondaryName ? `${item.colorName} + ${item.secondaryName}` : item.colorName;
    return `• ${item.title} (${colors}) × ${item.qty} = $${(item.price * item.qty).toFixed(2)}`;
  });
  const summary = `SHOP ORDER\n\nUsername: ${username}\nCustomer: ${name}\n\nItems:\n${lines.join("\n")}\n\nTOTAL: $${total.toFixed(2)}\n${note ? "\nNotes: " + note : ""}`;
  const submitBtn = document.getElementById("checkoutSubmit");
  if (submitBtn) { submitBtn.disabled = true; submitBtn.textContent = "Sending..."; }
  try {
    if (typeof npCreateOrder === "function") {
      await npCreateOrder({ username, customerName: name, email: session?.email || "", type: "shop", items: cart.map(i => ({ title: i.title, qty: i.qty, price: i.price, colorName: i.colorName, secondaryName: i.secondaryName || null })), total, notes: note });
    }
    const res = await fetch("https://api.web3forms.com/submit", {
      method: "POST", headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({ access_key: "cdf3cecf-fa99-4d0a-b716-c5fac7258b18", subject: `Shop Order - $${total.toFixed(2)} - ${username} - ${name}`, from_name: "Shop", name, email: session?.email || "order@local", username, message: summary, total: `$${total.toFixed(2)}` })
    });
    const data = await res.json();
    if (data.success) {
      cart = []; saveCart(); updateCartUI(); closeCheckoutModal();
      openSuccessModal("Order received!", session ? `Thanks ${firstName}! Track it on your Account page.` : `Thanks ${firstName}! Create an account next time to track orders.`);
    } else showToast("Could not send order. Please try again.");
  } catch (err) { console.error(err); showToast("Could not send order. Please try again."); }
  finally { if (submitBtn) { submitBtn.disabled = false; submitBtn.textContent = "Place Order"; } }
});

document.getElementById("contactForm")?.addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = document.getElementById("c-name")?.value?.trim() || "";
  const email = document.getElementById("c-email")?.value?.trim() || "";
  const message = document.getElementById("c-message")?.value?.trim() || "";
  if (!name || !email || !message) return;
  try {
    const res = await fetch("https://api.web3forms.com/submit", {
      method: "POST", headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({ access_key: "cdf3cecf-fa99-4d0a-b716-c5fac7258b18", subject: `Contact - ${name}`, from_name: "Contact", name, email, message })
    });
    const data = await res.json();
    if (data.success) { showToast("Message sent."); e.target.reset(); }
    else showToast("Could not send.");
  } catch { showToast("Could not send."); }
});

if (menuBtn && nav) {
  menuBtn.addEventListener("click", () => nav.classList.toggle("open"));
  nav.querySelectorAll("a").forEach(link => link.addEventListener("click", () => nav.classList.remove("open")));
}
if (cartBtn) cartBtn.addEventListener("click", openCart);
if (closeCart) closeCart.addEventListener("click", closeCartDrawer);
if (cartOverlay) cartOverlay.addEventListener("click", closeCartDrawer);
if (modalClose) modalClose.addEventListener("click", closeProductModal);
if (modalOverlay) modalOverlay.addEventListener("click", closeProductModal);
if (modalAddBtn) modalAddBtn.addEventListener("click", addToCartWithColor);
filterBtns.forEach(btn => btn.addEventListener("click", () => {
  filterBtns.forEach(b => b.classList.remove("active")); btn.classList.add("active");
  currentFilter = btn.dataset.filter; renderProducts();
}));

loadProducts();
updateCartUI();
