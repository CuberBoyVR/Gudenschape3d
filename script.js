/* ===== State ===== */
let filamentColors = [];
let products = [];
let cart = JSON.parse(localStorage.getItem("nexaprint-cart")) || [];
let currentFilter = "all";
let selectedProduct = null;
let selectedColor = null;
let selectedSecondary = null;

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

/* Modal elements */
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

/* ===== Load products.json ===== */
async function loadProducts() {
  try {
    const res = await fetch("products.json?t=" + Date.now());
    if (!res.ok) throw new Error("Could not load products.json");
    const data = await res.json();

    filamentColors = data.colors || [];
    products = data.products || [];

    renderProducts();
    updateCartUI();
  } catch (err) {
    console.error(err);
    productGrid.innerHTML = `
      <p style="grid-column:1/-1;text-align:center;color:#ff6b6b;padding:2rem;">
        Could not load products.json<br>
        <small style="color:#8b9bb4">Make sure the file is in the same folder as index.html</small>
      </p>`;
  }
}

/* ===== Helpers ===== */
function getColor(id) {
  return filamentColors.find(c => c.id === id) || { id: "black", name: "Black", hex: "#1a1a1a" };
}

function getProductImages(product) {
  if (product.images && product.images.length) return product.images;
  if (product.image && product.image.trim()) return [product.image];
  return [];
}


function productImageHTML(product) {
  const imgs = getProductImages(product);
  if (imgs.length) {
    return `<img src="${imgs[0]}" alt="${product.title}" class="product-photo" onerror="this.style.display='none';this.nextElementSibling.style.display='flex'">
            <span class="product-emoji-fallback" style="display:none">${product.emoji || "📦"}</span>`;
  }
  return `<span class="product-emoji">${product.emoji || "📦"}</span>`;
}

/* ===== Render Products ===== */
function renderProducts() {
  const filtered = currentFilter === "all"
    ? products
    : products.filter(p => p.category === currentFilter);

  if (filtered.length === 0) {
    productGrid.innerHTML = `<p style="grid-column:1/-1;text-align:center;color:#8b9bb4;padding:2rem;">No products in this category yet.</p>`;
    return;
  }

  productGrid.innerHTML = filtered.map(p => `
    <article class="product-card" data-id="${p.id}">
      <div class="product-image" data-id="${p.id}">
        ${productImageHTML(p)}
        ${p.badge ? `<span class="product-badge">${p.badge}</span>` : ""}
      </div>
      <div class="product-body">
        <p class="product-category">${p.categoryLabel || p.category}</p>
        <h3 class="product-title">${p.title}</h3>
        <p class="product-desc">${p.description || ""}</p>
        <div class="product-colors-preview">
          ${(p.colors || []).slice(0, 6).map(cid => {
            const c = getColor(cid);
            return `<span class="color-dot" style="background:${c.hex}" title="${c.name}"></span>`;
          }).join("")}
          ${(p.colors || []).length > 6 ? `<span class="color-more">+${p.colors.length - 6}</span>` : ""}
        </div>
        <div class="product-footer">
          <span class="product-price">$${Number(p.price).toFixed(2)}</span>
          <button class="add-btn" data-id="${p.id}">Customize</button>
        </div>
      </div>
    </article>
  `).join("");

  document.querySelectorAll(".product-card").forEach(card => {
    card.addEventListener("click", () => openProductModal(+card.dataset.id));
  });
}

/* ===== Product Modal ===== */
function openProductModal(id) {
  const product = products.find(p => p.id === id);
  if (!product) return;

  selectedProduct = product;
  // Pick first in-stock color
  selectedColor = null;
  for (const cid of (product.colors || [])) {
    const c = getColor(cid);
    if (!c.outOfStock) { selectedColor = cid; break; }
  }
  if (!selectedColor) selectedColor = (product.colors && product.colors[0]) || "black";

  const imageEl = document.getElementById("modalImage");
  const emojiEl = document.getElementById("modalEmoji");
  const thumbsEl = document.getElementById("modalThumbs");
  const imgs = getProductImages(product);

  if (imgs.length) {
    imageEl.src = imgs[0];
    imageEl.style.display = "block";
    emojiEl.style.display = "none";
    imageEl.onerror = () => {
      imageEl.style.display = "none";
      emojiEl.style.display = "block";
      emojiEl.textContent = product.emoji || "📦";
    };

    if (thumbsEl) {
      if (imgs.length > 1) {
        thumbsEl.style.display = "flex";
        thumbsEl.innerHTML = imgs.map((src, i) =>
          `<button type="button" class="modal-thumb ${i === 0 ? "active" : ""}" data-src="${src}">
             <img src="${src}" alt="">
           </button>`
        ).join("");
        thumbsEl.querySelectorAll(".modal-thumb").forEach(btn => {
          btn.addEventListener("click", (e) => {
            e.stopPropagation();
            imageEl.src = btn.dataset.src;
            thumbsEl.querySelectorAll(".modal-thumb").forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
          });
        });
      } else {
        thumbsEl.style.display = "none";
        thumbsEl.innerHTML = "";
      }
    }
  } else {
    imageEl.style.display = "none";
    emojiEl.style.display = "block";
    emojiEl.textContent = product.emoji || "📦";
    if (thumbsEl) {
      thumbsEl.style.display = "none";
      thumbsEl.innerHTML = "";
    }
  }

  modalTitle.textContent = product.title;
  modalDesc.textContent = product.description || "";
  modalPrice.textContent = `$${Number(product.price).toFixed(2)}`;

  colorOptions.innerHTML = (product.colors || []).map(cid => {
    const c = getColor(cid);
    const isActive = cid === selectedColor ? "active" : "";
    const oos = c.outOfStock ? "oos" : "";
    const title = c.outOfStock ? `${c.name} (Out of Stock)` : c.name;
    return `
      <button class="color-swatch ${isActive} ${oos}"
              data-color="${cid}"
              data-oos="${c.outOfStock ? "1" : "0"}"
              style="--swatch-color: ${c.hex}"
              title="${title}"
              aria-label="${title}"
              ${c.outOfStock ? "disabled" : ""}>
      </button>
    `;
  }).join("");

  updateSelectedColorLabel();

  colorOptions.querySelectorAll(".color-swatch").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      if (btn.dataset.oos === "1") {
        showToast("That color is out of stock");
        return;
      }
      selectedColor = btn.dataset.color;
      colorOptions.querySelectorAll(".color-swatch").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      updateSelectedColorLabel();
    });
  });

  // Secondary colors
  const secSection = document.getElementById("secondaryColorSection");
  const secOptions = document.getElementById("secondaryColorOptions");
  const secLabel = document.getElementById("selectedSecondaryLabel");
  const secList = product.secondaryColors || [];

  if (secList.length && secSection && secOptions) {
    secSection.style.display = "block";
    selectedSecondary = null;
    for (const cid of secList) {
      const c = getColor(cid);
      if (!c.outOfStock) { selectedSecondary = cid; break; }
    }
    if (!selectedSecondary) selectedSecondary = secList[0];

    secOptions.innerHTML = secList.map(cid => {
      const c = getColor(cid);
      const isActive = cid === selectedSecondary ? "active" : "";
      const oos = c.outOfStock ? "oos" : "";
      const title = c.outOfStock ? `${c.name} (Out of Stock)` : c.name;
      return `
        <button class="color-swatch ${isActive} ${oos}"
                data-color="${cid}"
                data-oos="${c.outOfStock ? "1" : "0"}"
                style="--swatch-color: ${c.hex}"
                title="${title}"
                ${c.outOfStock ? "disabled" : ""}>
        </button>`;
    }).join("");

    const sc = getColor(selectedSecondary);
    if (secLabel) secLabel.textContent = sc.outOfStock ? `${sc.name} (Out of Stock)` : sc.name;

    secOptions.querySelectorAll(".color-swatch").forEach(btn => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        if (btn.dataset.oos === "1") {
          showToast("That color is out of stock");
          return;
        }
        selectedSecondary = btn.dataset.color;
        secOptions.querySelectorAll(".color-swatch").forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        const c = getColor(selectedSecondary);
        if (secLabel) secLabel.textContent = c.name;
      });
    });
  } else {
    selectedSecondary = null;
    if (secSection) secSection.style.display = "none";
    if (secOptions) secOptions.innerHTML = "";
  }

  productModal.classList.add("open");
  modalOverlay.classList.add("open");
  document.body.style.overflow = "hidden";
}

function closeProductModal() {
  productModal.classList.remove("open");
  modalOverlay.classList.remove("open");
  document.body.style.overflow = "";
  selectedProduct = null;
  selectedColor = null;
  selectedSecondary = null;
}

function updateSelectedColorLabel() {
  if (!selectedColor) return;
  const c = getColor(selectedColor);
  selectedColorLabel.textContent = c.outOfStock ? `${c.name} (Out of Stock)` : c.name;
  const light = ["#f5f5f5", "#e6a817", "#f5d000", "#d8eef5"];
  selectedColorLabel.style.color = light.includes(c.hex) ? "#ccc" : c.hex;
}

/* ===== Cart Functions ===== */
function saveCart() {
  localStorage.setItem("nexaprint-cart", JSON.stringify(cart));
  updateCartUI();
}

function addToCartWithColor() {
  if (!selectedProduct || !selectedColor) return;

  const color = getColor(selectedColor);
  if (color.outOfStock) {
    showToast("That color is out of stock");
    return;
  }

  let secondaryName = null;
  let secondaryHex = null;
  let secondaryId = null;
  if (selectedSecondary) {
    const sc = getColor(selectedSecondary);
    if (sc.outOfStock) {
      showToast("Secondary color is out of stock");
      return;
    }
    secondaryId = selectedSecondary;
    secondaryName = sc.name;
    secondaryHex = sc.hex;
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
      price: Number(selectedProduct.price),
      emoji: selectedProduct.emoji || "📦",
      image: (getProductImages(selectedProduct)[0] || ""),
      images: getProductImages(selectedProduct),
      colorId: selectedColor,
      colorName: color.name,
      colorHex: color.hex,
      secondaryId,
      secondaryName,
      secondaryHex,
      qty: 1
    });
  }

  saveCart();
  const colorText = secondaryName ? `${color.name} + ${secondaryName}` : color.name;
  showToast(`${selectedProduct.title} (${colorText}) added to cart`);
  closeProductModal();
}

function removeFromCart(cartKey) {
  cart = cart.filter(item => item.cartKey !== cartKey);
  saveCart();
}

function changeQty(cartKey, delta) {
  const item = cart.find(i => i.cartKey === cartKey);
  if (!item) return;
  item.qty += delta;
  if (item.qty <= 0) {
    removeFromCart(cartKey);
  } else {
    saveCart();
  }
}

function updateCartUI() {
  const totalItems = cart.reduce((sum, i) => sum + i.qty, 0);
  cartCount.textContent = totalItems;

  if (cart.length === 0) {
    cartItems.innerHTML = `<p class="cart-empty">Your cart is empty</p>`;
  } else {
    cartItems.innerHTML = cart.map(item => `
      <div class="cart-item">
        <div class="cart-item-img">
          ${item.image ? `<img src="${item.image}" alt="" onerror="this.parentElement.textContent='${item.emoji}'">` : item.emoji}
        </div>
        <div class="cart-item-info">
          <div class="cart-item-title">${item.title}</div>
          <div class="cart-item-meta">
            <span class="cart-color-dot" style="background:${item.colorHex}"></span>
            ${item.secondaryHex ? `<span class="cart-color-dot" style="background:${item.secondaryHex}"></span>` : ""}
            ${item.secondaryName ? `${item.colorName} + ${item.secondaryName}` : item.colorName} · $${Number(item.price).toFixed(2)}
          </div>
          <div class="cart-item-actions">
            <button class="qty-btn" data-action="dec" data-key="${item.cartKey}">−</button>
            <span>${item.qty}</span>
            <button class="qty-btn" data-action="inc" data-key="${item.cartKey}">+</button>
            <button class="remove-btn" data-key="${item.cartKey}">Remove</button>
          </div>
        </div>
      </div>
    `).join("");

    cartItems.querySelectorAll(".qty-btn").forEach(btn => {
      btn.addEventListener("click", () => {
        changeQty(btn.dataset.key, btn.dataset.action === "inc" ? 1 : -1);
      });
    });
    cartItems.querySelectorAll(".remove-btn").forEach(btn => {
      btn.addEventListener("click", () => removeFromCart(btn.dataset.key));
    });
  }

  const total = cart.reduce((sum, i) => sum + i.price * i.qty, 0);
  cartTotal.textContent = `$${total.toFixed(2)}`;
}

/* ===== Cart Open/Close ===== */
function openCart() {
  cartDrawer.classList.add("open");
  cartOverlay.classList.add("open");
  document.body.style.overflow = "hidden";
}

function closeCartDrawer() {
  cartDrawer.classList.remove("open");
  cartOverlay.classList.remove("open");
  document.body.style.overflow = "";
}

/* ===== Toast ===== */
function showToast(message) {
  toast.textContent = message;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2200);
}

/* ===== Forms (demo) ===== */
document.getElementById("quoteForm").addEventListener("submit", async e => {
  e.preventDefault();

  const form = e.target;
  const name = form.querySelector("#name")?.value?.trim() || "";
  const email = form.querySelector("#email")?.value?.trim() || "";
  const description = form.querySelector("#description")?.value?.trim() || "";
  const fileLinks = form.querySelector("#fileLinks")?.value?.trim() || "";

  if (!name || !email || !description) {
    showToast("Please fill in name, email, and description");
    return;
  }

  const submitBtn = form.querySelector('button[type="submit"]');
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = "Sending...";
  }

  const session = (typeof npCurrentUser === "function" && npCurrentUser()) || null;
  const username = session ? session.username : "guest";

  const message =
    `Custom quote request\n\n` +
    `Username: ${username}\n` +
    `Name: ${name}\n` +
    `Email: ${email}\n\n` +
    `Description:\n${description}\n\n` +
    `File links:\n${fileLinks || "No links provided"}`;

  try {
    let savedOrder = null;
    if (typeof npCreateOrder === "function") {
      savedOrder = await npCreateOrder({
        username,
        customerName: name,
        email,
        type: "custom",
        items: [],
        total: 0,
        notes: fileLinks || "",
        message: description
      });
    }

    const res = await fetch("https://api.web3forms.com/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({
        access_key: "cdf3cecf-fa99-4d0a-b716-c5fac7258b18",
        subject: `NexaPrint Custom Quote - ${username} - ${name}`,
        from_name: "NexaPrint Shop",
        name,
        email,
        username,
        order_id: savedOrder ? savedOrder.id : "",
        message,
        file_links: fileLinks || "none"
      })
    });

    const data = await res.json();
    if (data.success) {
      form.reset();
      openSuccessModal(
        "Quote request received!",
        "Thanks! We've received your custom print request and will reply within 24 hours with a quote."
      );
    } else {
      showToast("Could not send. Please try again or email us.");
      console.error(data);
    }
  } catch (err) {
    console.error(err);
    showToast("Could not send. Please try again or email us.");
  } finally {
    if (submitBtn) {
      submitBtn.disabled = false;
      submitBtn.textContent = "Request Quote";
    }
  }
});

document.getElementById("contactForm").addEventListener("submit", e => {
  e.preventDefault();
  showToast("Message sent. We'll get back to you soon.");
  e.target.reset();
});

/* ===== Checkout Modal ===== */
const checkoutModal = document.getElementById("checkoutModal");
const checkoutOverlay = document.getElementById("checkoutOverlay");
const checkoutClose = document.getElementById("checkoutClose");
const checkoutForm = document.getElementById("checkoutForm");
const checkoutSummary = document.getElementById("checkoutSummary");
const successModal = document.getElementById("successModal");
const successOverlay = document.getElementById("successOverlay");
const successClose = document.getElementById("successClose");
const successTitle = document.getElementById("successTitle");
const successMessage = document.getElementById("successMessage");

function openCheckoutModal() {
  if (cart.length === 0) {
    showToast("Your cart is empty");
    return;
  }
  const total = cart.reduce((sum, i) => sum + i.price * i.qty, 0);
  const count = cart.reduce((sum, i) => sum + i.qty, 0);
  checkoutSummary.innerHTML = `<strong>${count} item${count === 1 ? "" : "s"}</strong> · Total <strong>$${total.toFixed(2)}</strong>`;
  checkoutForm.reset();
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
  successTitle.textContent = title;
  successMessage.textContent = message;
  successModal.classList.add("open");
  successOverlay.classList.add("open");
  document.body.style.overflow = "hidden";
}

function closeSuccessModal() {
  successModal.classList.remove("open");
  successOverlay.classList.remove("open");
  document.body.style.overflow = "";
}

checkoutBtn.addEventListener("click", openCheckoutModal);
checkoutClose.addEventListener("click", closeCheckoutModal);
checkoutOverlay.addEventListener("click", closeCheckoutModal);
successClose.addEventListener("click", closeSuccessModal);
successOverlay.addEventListener("click", closeSuccessModal);

checkoutForm.addEventListener("submit", async (e) => {
  e.preventDefault();

  const firstName = document.getElementById("checkoutFirst").value.trim();
  const lastName = document.getElementById("checkoutLast").value.trim();
  const note = document.getElementById("checkoutNote").value.trim();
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
  submitBtn.disabled = true;
  submitBtn.textContent = "Sending...";

  try {
    // Save order locally for account tracking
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
      closeCheckoutModal();
      const trackNote = session
        ? " Track it anytime on your Account page."
        : " Create an account next time to track order progress.";
      openSuccessModal(
        "Order received!",
        "Thanks " + firstName + "! Order " + (savedOrder ? savedOrder.id + " " : "") + "is in. We'll contact you soon." + trackNote
      );
    } else {
      showToast("Something went wrong. Please try again.");
      console.error("Web3Forms error:", data);
    }
  } catch (err) {
    console.error(err);
    showToast("Could not send order. Please try again.");
  } finally {
    submitBtn.disabled = false;
    submitBtn.textContent = "Place Order";
  }
});

/* ===== Filters ===== */
filterBtns.forEach(btn => {
  btn.addEventListener("click", () => {
    filterBtns.forEach(b => b.classList.remove("active"));
    btn.classList.add("active");
    currentFilter = btn.dataset.filter;
    renderProducts();
  });
});

/* ===== Mobile Menu ===== */
menuBtn.addEventListener("click", () => {
  nav.classList.toggle("open");
});

nav.querySelectorAll("a").forEach(link => {
  link.addEventListener("click", () => nav.classList.remove("open"));
});

/* ===== Event Listeners ===== */
cartBtn.addEventListener("click", openCart);
closeCart.addEventListener("click", closeCartDrawer);
cartOverlay.addEventListener("click", closeCartDrawer);

modalClose.addEventListener("click", closeProductModal);
modalOverlay.addEventListener("click", closeProductModal);
modalAddBtn.addEventListener("click", addToCartWithColor);

/* ===== Init ===== */
loadProducts();
