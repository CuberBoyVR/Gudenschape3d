/* ===== State ===== */
let filamentColors = [];
let products = [];
let cart = JSON.parse(localStorage.getItem("nexaprint-cart")) || [];
let currentFilter = "all";
let selectedProduct = null;
let selectedColor = null;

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
  selectedColor = (product.colors && product.colors[0]) || "black";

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
    return `
      <button class="color-swatch ${isActive}"
              data-color="${cid}"
              style="--swatch-color: ${c.hex}"
              title="${c.name}"
              aria-label="${c.name}">
      </button>
    `;
  }).join("");

  updateSelectedColorLabel();

  colorOptions.querySelectorAll(".color-swatch").forEach(btn => {
    btn.addEventListener("click", (e) => {
      e.stopPropagation();
      selectedColor = btn.dataset.color;
      colorOptions.querySelectorAll(".color-swatch").forEach(b => b.classList.remove("active"));
      btn.classList.add("active");
      updateSelectedColorLabel();
    });
  });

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
}

function updateSelectedColorLabel() {
  if (!selectedColor) return;
  const c = getColor(selectedColor);
  selectedColorLabel.textContent = c.name;
  selectedColorLabel.style.color = (c.hex === "#f5f5f5" || c.hex === "#e6a817") ? "#ccc" : c.hex;
}

/* ===== Cart Functions ===== */
function saveCart() {
  localStorage.setItem("nexaprint-cart", JSON.stringify(cart));
  updateCartUI();
}

function addToCartWithColor() {
  if (!selectedProduct || !selectedColor) return;

  const color = getColor(selectedColor);
  const cartKey = `${selectedProduct.id}-${selectedColor}`;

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
      qty: 1
    });
  }

  saveCart();
  showToast(`${selectedProduct.title} (${color.name}) added to cart`);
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
            ${item.colorName} · $${Number(item.price).toFixed(2)}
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
async function uploadFileToHost(file) {
  // Try multiple hosts. Return { link, host } or null.

  // 1) Litterbox – usually most reliable from browsers, 72h
  try {
    const fd = new FormData();
    fd.append("reqtype", "fileupload");
    fd.append("time", "72h");
    fd.append("fileToUpload", file, file.name);
    const res = await fetch("https://litterbox.catbox.moe/resources/internals/api.php", {
      method: "POST",
      body: fd
    });
    const text = (await res.text()).trim();
    console.log("Litterbox response:", res.status, text);
    if (res.ok && text.startsWith("http")) {
      return { link: text, host: "litterbox" };
    }
  } catch (err) {
    console.warn("Litterbox failed", err);
  }

  // 2) Catbox permanent
  try {
    const fd = new FormData();
    fd.append("reqtype", "fileupload");
    fd.append("fileToUpload", file, file.name);
    const res = await fetch("https://catbox.moe/user/api.php", {
      method: "POST",
      body: fd
    });
    const text = (await res.text()).trim();
    console.log("Catbox response:", res.status, text);
    if (res.ok && text.startsWith("http")) {
      return { link: text, host: "catbox" };
    }
  } catch (err) {
    console.warn("Catbox failed", err);
  }

  // 3) EasySend
  try {
    const fd = new FormData();
    fd.append("files[]", file, file.name);
    const res = await fetch("https://easysend.co/api/v1/upload", {
      method: "POST",
      body: fd
    });
    const data = await res.json().catch(() => null);
    console.log("EasySend response:", res.status, data);
    if (res.ok && data) {
      const link =
        data.share_url ||
        data.url ||
        data.link ||
        (Array.isArray(data.files) && data.files[0] && (data.files[0].url || data.files[0].share_url)) ||
        null;
      if (link) return { link, host: "easysend" };
    }
  } catch (err) {
    console.warn("EasySend failed", err);
  }

  return null;
}

document.getElementById("quoteForm").addEventListener("submit", async e => {
  e.preventDefault();

  const form = e.target;
  const name = form.querySelector("#name")?.value?.trim() || "";
  const email = form.querySelector("#email")?.value?.trim() || "";
  const description = form.querySelector("#description")?.value?.trim() || "";
  const fileInput = form.querySelector("#file");
  const files = fileInput?.files ? Array.from(fileInput.files) : [];

  if (!name || !email || !description) {
    showToast("Please fill in name, email, and description");
    return;
  }

  const submitBtn = form.querySelector('button[type="submit"]');
  if (submitBtn) {
    submitBtn.disabled = true;
    submitBtn.textContent = files.length ? "Uploading files..." : "Sending...";
  }

  const uploadedLinks = [];
  const failedFiles = [];

  try {
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (submitBtn) submitBtn.textContent = `Uploading ${i + 1}/${files.length}...`;

      const result = await uploadFileToHost(file);
      if (result && result.link) {
        uploadedLinks.push({
          name: file.name,
          size: (file.size / 1024 / 1024).toFixed(2) + " MB",
          link: result.link,
          host: result.host
        });
      } else {
        failedFiles.push(file.name);
      }
    }

    // Require successful uploads if files were selected
    if (files.length > 0 && uploadedLinks.length === 0) {
      alert("File upload failed for all selected files.\\n\\nPlease try:\\n• A smaller file or ZIP\\n• A different browser\\n• Or paste a Google Drive link in the description");
      return;
    }

    if (submitBtn) submitBtn.textContent = "Sending request...";

    let fileSection = "No files attached";
    if (uploadedLinks.length) {
      fileSection =
        "DOWNLOAD LINKS:\\n" +
        uploadedLinks.map(f => `• ${f.name} (${f.size})\\n  ${f.link}`).join("\\n\\n");
    }

    if (failedFiles.length) {
      fileSection += "\\n\\nFailed uploads: " + failedFiles.join(", ");
    }

    const message =
      `Custom quote request\\n\\n` +
      `Name: ${name}\\n` +
      `Email: ${email}\\n\\n` +
      `Description:\\n${description}\\n\\n` +
      fileSection;

    // Put links in their own field too so they are harder to miss in the email
    const linksOnly = uploadedLinks.map(f => f.link).join("\\n");

    const res = await fetch("https://api.web3forms.com/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({
        access_key: "cdf3cecf-fa99-4d0a-b716-c5fac7258b18",
        subject: `NexaPrint Custom Quote - ${name}`,
        from_name: "NexaPrint Shop",
        name,
        email,
        message,
        file_links: linksOnly || "none",
        file_count: String(uploadedLinks.length)
      })
    });

    const data = await res.json();
    if (data.success) {
      form.reset();
      openSuccessModal(
        "Quote request received!",
        uploadedLinks.length
          ? `Thanks! ${uploadedLinks.length} file(s) uploaded and your quote request was sent. We'll reply within 24 hours.`
          : "Thanks! We've received your custom print request and will reply within 24 hours with a quote."
      );
    } else {
      showToast("Could not send request. Please try again.");
      console.error(data);
    }
  } catch (err) {
    console.error(err);
    showToast("Something went wrong. Please try again.");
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
  const lines = cart.map(item =>
    `• ${item.title} (${item.colorName}) × ${item.qty} = $${(item.price * item.qty).toFixed(2)}`
  );
  const total = cart.reduce((sum, i) => sum + i.price * i.qty, 0);
  const summary =
    `SHOP ORDER\n\n` +
    `Customer: ${name}\n\n` +
    `Items:\n${lines.join("\n")}\n\n` +
    `TOTAL: $${total.toFixed(2)}\n` +
    (note ? `\nNotes: ${note}\n` : "") +
    `\nPlease contact the customer to arrange payment and shipping.`;

  const submitBtn = document.getElementById("checkoutSubmit");
  submitBtn.disabled = true;
  submitBtn.textContent = "Sending...";

  try {
    const res = await fetch("https://api.web3forms.com/submit", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({
        access_key: "cdf3cecf-fa99-4d0a-b716-c5fac7258b18",
        subject: `NexaPrint Shop Order - $${total.toFixed(2)} - ${name}`,
        from_name: "NexaPrint Shop",
        name: name,
        email: "order@nexaprint.local",
        message: summary,
        total: `$${total.toFixed(2)}`
      })
    });

    const data = await res.json();
    if (data.success) {
      cart = [];
      saveCart();
      closeCheckoutModal();
      openSuccessModal(
        "Order received!",
        "Thanks " + firstName + "! We've got your order and will contact you soon to confirm payment and shipping."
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
