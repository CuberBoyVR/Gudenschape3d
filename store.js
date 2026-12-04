/* NexaPrint shared account + orders store (localStorage)
   Works on the same browser/device. For multi-device production, connect Firebase later. */

const NP_USERS_KEY = "nexaprint-users";
const NP_SESSION_KEY = "nexaprint-session";
const NP_ORDERS_KEY = "nexaprint-orders";

const ORDER_STATUSES = [
  { id: "ordered", label: "Ordered", step: 0 },
  { id: "printing", label: "Printing", step: 1 },
  { id: "printed", label: "Printed", step: 2 },
  { id: "packaged", label: "Packaged", step: 3 },
  { id: "delivered", label: "Delivered", step: 4 },
  { id: "cancelled", label: "Cancelled", step: -1 }
];

function npGetUsers() {
  try { return JSON.parse(localStorage.getItem(NP_USERS_KEY)) || []; }
  catch { return []; }
}

function npSaveUsers(users) {
  localStorage.setItem(NP_USERS_KEY, JSON.stringify(users));
}

function npGetOrders() {
  try { return JSON.parse(localStorage.getItem(NP_ORDERS_KEY)) || []; }
  catch { return []; }
}

function npSaveOrders(orders) {
  localStorage.setItem(NP_ORDERS_KEY, JSON.stringify(orders));
}

function npGetSession() {
  try { return JSON.parse(localStorage.getItem(NP_SESSION_KEY)); }
  catch { return null; }
}

function npSetSession(user) {
  if (!user) {
    localStorage.removeItem(NP_SESSION_KEY);
    return;
  }
  localStorage.setItem(NP_SESSION_KEY, JSON.stringify({
    username: user.username,
    email: user.email || ""
  }));
}

function npCurrentUser() {
  return npGetSession();
}

function npRegister(username, password, email) {
  username = (username || "").trim().toLowerCase();
  password = password || "";
  email = (email || "").trim();

  if (!username || username.length < 3) return { ok: false, error: "Username must be at least 3 characters" };
  if (!password || password.length < 4) return { ok: false, error: "Password must be at least 4 characters" };
  if (!/^[a-z0-9_]+$/.test(username)) return { ok: false, error: "Username: letters, numbers, underscore only" };

  const users = npGetUsers();
  if (users.some(u => u.username === username)) {
    return { ok: false, error: "That username is already taken" };
  }

  // Simple hash (not bank-level security — fine for this store demo)
  const passHash = btoa(unescape(encodeURIComponent(password + "::nexaprint")));
  const user = { username, passHash, email, createdAt: new Date().toISOString() };
  users.push(user);
  npSaveUsers(users);
  npSetSession(user);
  return { ok: true, user: { username, email } };
}

function npLogin(username, password) {
  username = (username || "").trim().toLowerCase();
  password = password || "";
  const passHash = btoa(unescape(encodeURIComponent(password + "::nexaprint")));
  const user = npGetUsers().find(u => u.username === username && u.passHash === passHash);
  if (!user) return { ok: false, error: "Invalid username or password" };
  npSetSession(user);
  return { ok: true, user: { username: user.username, email: user.email } };
}

function npLogout() {
  npSetSession(null);
}

function npCreateOrder(order) {
  const orders = npGetOrders();
  const id = "NP-" + Date.now().toString(36).toUpperCase();
  const full = {
    id,
    username: order.username || "guest",
    customerName: order.customerName || "",
    email: order.email || "",
    type: order.type || "shop", // shop | custom
    items: order.items || [],
    total: order.total || 0,
    notes: order.notes || "",
    message: order.message || "",
    status: "ordered",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  orders.unshift(full);
  npSaveOrders(orders);
  return full;
}

function npGetOrdersForUser(username) {
  username = (username || "").toLowerCase();
  return npGetOrders().filter(o => o.username === username);
}

function npGetOrder(id) {
  return npGetOrders().find(o => o.id === id) || null;
}

function npUpdateOrderStatus(id, status) {
  const orders = npGetOrders();
  const idx = orders.findIndex(o => o.id === id);
  if (idx === -1) return null;
  if (!ORDER_STATUSES.some(s => s.id === status)) return null;
  orders[idx].status = status;
  orders[idx].updatedAt = new Date().toISOString();
  npSaveOrders(orders);
  return orders[idx];
}

function npCancelOrder(id, username) {
  const orders = npGetOrders();
  const idx = orders.findIndex(o => o.id === id);
  if (idx === -1) return { ok: false, error: "Order not found" };
  const order = orders[idx];
  if (username && order.username !== username.toLowerCase()) {
    return { ok: false, error: "Not your order" };
  }
  if (order.status !== "ordered") {
    return { ok: false, error: "Only orders still in 'Ordered' status can be cancelled" };
  }
  order.status = "cancelled";
  order.updatedAt = new Date().toISOString();
  npSaveOrders(orders);
  return { ok: true, order };
}

function npStatusMeta(statusId) {
  return ORDER_STATUSES.find(s => s.id === statusId) || ORDER_STATUSES[0];
}

function npProgressHTML(statusId) {
  const steps = ["ordered", "printing", "printed", "packaged", "delivered"];
  if (statusId === "cancelled") {
    return `<div class="order-progress cancelled"><span class="progress-cancelled">Cancelled</span></div>`;
  }
  const current = steps.indexOf(statusId);
  const labels = ["Ordered", "Printing", "Printed", "Packaged", "Delivered"];
  return `
    <div class="order-progress">
      <div class="progress-track">
        <div class="progress-fill" style="width:${Math.max(0, current) / (steps.length - 1) * 100}%"></div>
      </div>
      <div class="progress-steps">
        ${steps.map((s, i) => `
          <div class="progress-step ${i <= current ? "done" : ""} ${i === current ? "current" : ""}">
            <span class="dot"></span>
            <span class="label">${labels[i]}</span>
          </div>
        `).join("")}
      </div>
    </div>
  `;
}
