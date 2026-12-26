/* NexaPrint account + orders store
   Uses Firebase (Auth + Firestore) when configured, otherwise localStorage fallback. */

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

let _fb = null;
let _fbReady = null;

function npFirebaseConfigured() {
  try {
    return typeof FIREBASE_CONFIG === "object"
      && FIREBASE_CONFIG.apiKey
      && !String(FIREBASE_CONFIG.apiKey).includes("PASTE_");
  } catch {
    return false;
  }
}

function npInitFirebase() {
  if (_fbReady) return _fbReady;
  _fbReady = (async () => {
    if (!npFirebaseConfigured()) return null;
    if (typeof firebase === "undefined") {
      console.error("Firebase SDK not loaded");
      return null;
    }
    try {
      const app = firebase.apps.length ? firebase.app() : firebase.initializeApp(FIREBASE_CONFIG);
      const auth = firebase.auth();
      const db = firebase.firestore();
      _fb = { app, auth, db };
      return _fb;
    } catch (err) {
      console.error("Firebase init failed", err);
      return null;
    }
  })();
  return _fbReady;
}

function npGetUsers() {
  try { return JSON.parse(localStorage.getItem(NP_USERS_KEY)) || []; }
  catch { return []; }
}
function npSaveUsers(users) {
  localStorage.setItem(NP_USERS_KEY, JSON.stringify(users));
}
function npGetOrdersLocal() {
  try { return JSON.parse(localStorage.getItem(NP_ORDERS_KEY)) || []; }
  catch { return []; }
}
function npSaveOrdersLocal(orders) {
  localStorage.setItem(NP_ORDERS_KEY, JSON.stringify(orders));
}
function npGetSession() {
  try { return JSON.parse(localStorage.getItem(NP_SESSION_KEY)); }
  catch { return null; }
}
function npSetSession(user) {
  if (!user) localStorage.removeItem(NP_SESSION_KEY);
  else localStorage.setItem(NP_SESSION_KEY, JSON.stringify({
    username: user.username,
    email: user.email || "",
    uid: user.uid || null
  }));
}

function npCurrentUser() {
  return npGetSession();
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

async function npRegister(username, password, email) {
  username = (username || "").trim().toLowerCase();
  password = password || "";
  email = (email || "").trim();

  if (!username || username.length < 3) return { ok: false, error: "Username must be at least 3 characters" };
  if (!password || password.length < 6) return { ok: false, error: "Password must be at least 6 characters" };
  if (!email || !email.includes("@")) return { ok: false, error: "A real email is required" };
  if (!/^[a-z0-9_]+$/.test(username)) return { ok: false, error: "Username: letters, numbers, underscore only" };

  const fb = await npInitFirebase();
  if (fb) {
    try {
      const cred = await fb.auth.createUserWithEmailAndPassword(email, password);
      await fb.db.collection("users").doc(cred.user.uid).set({
        username,
        email,
        createdAt: new Date().toISOString()
      });
      await fb.db.collection("usernames").doc(username).set({
        email,
        uid: cred.user.uid
      });
      npSetSession({ username, email, uid: cred.user.uid });
      return { ok: true, user: { username, email, uid: cred.user.uid } };
    } catch (err) {
      console.error(err);
      let msg = err.message || "Could not create account";
      if (err.code === "auth/email-already-in-use") msg = "That email is already registered";
      if (err.code === "auth/weak-password") msg = "Password is too weak";
      return { ok: false, error: msg };
    }
  }

  const users = npGetUsers();
  if (users.some(u => u.username === username)) return { ok: false, error: "That username is already taken" };
  if (users.some(u => u.email === email)) return { ok: false, error: "That email is already registered" };
  const passHash = btoa(unescape(encodeURIComponent(password + "::nexaprint")));
  const user = { username, passHash, email, createdAt: new Date().toISOString() };
  users.push(user);
  npSaveUsers(users);
  npSetSession(user);
  return { ok: true, user: { username, email } };
}

async function npLogin(usernameOrEmail, password) {
  const raw = (usernameOrEmail || "").trim();
  const passwordStr = password || "";
  const fb = await npInitFirebase();

  if (fb) {
    try {
      let email = raw;
      if (!raw.includes("@")) {
        try {
          const uname = raw.toLowerCase();
          const doc = await fb.db.collection("usernames").doc(uname).get();
          if (!doc.exists) {
            return { ok: false, error: "Unknown username. Try logging in with the email you used to sign up." };
          }
          email = doc.data().email;
        } catch (lookupErr) {
          console.error(lookupErr);
          return { ok: false, error: "Could not look up username. Try logging in with your email instead." };
        }
      }
      const cred = await fb.auth.signInWithEmailAndPassword(email, passwordStr);
      let username = email.split("@")[0];
      try {
        const doc = await fb.db.collection("users").doc(cred.user.uid).get();
        if (doc.exists && doc.data().username) username = doc.data().username;
      } catch (e) { /* profile optional */ }
      npSetSession({ username, email: cred.user.email, uid: cred.user.uid });
      return { ok: true, user: { username, email: cred.user.email, uid: cred.user.uid } };
    } catch (err) {
      console.error(err);
      let msg = "Invalid email/username or password";
      if (err.code === "auth/user-not-found") msg = "No account with that email. Create an account first.";
      if (err.code === "auth/wrong-password" || err.code === "auth/invalid-credential") msg = "Wrong password. Try again.";
      if (err.code === "auth/invalid-email") msg = "That email looks invalid.";
      if (err.code === "auth/too-many-requests") msg = "Too many attempts. Wait a minute and try again.";
      return { ok: false, error: msg };
    }
  }

  const passHash = btoa(unescape(encodeURIComponent(passwordStr + "::nexaprint")));
  const users = npGetUsers();
  const user = users.find(u =>
    (u.username === raw.toLowerCase() || u.email === raw.toLowerCase()) && u.passHash === passHash
  );
  if (!user) return { ok: false, error: "Invalid username or password" };
  npSetSession(user);
  return { ok: true, user: { username: user.username, email: user.email } };
}

async function npLoginWithGoogle() {
  const fb = await npInitFirebase();
  if (!fb) {
    return { ok: false, error: "Google sign-in needs Firebase. Email login still works offline." };
  }
  try {
    const provider = new firebase.auth.GoogleAuthProvider();
    provider.setCustomParameters({ prompt: "select_account" });
    const cred = await fb.auth.signInWithPopup(provider);
    const user = cred.user;
    const email = (user.email || "").trim().toLowerCase();
    if (!email) {
      return { ok: false, error: "Google account has no email we can use." };
    }

    let username = null;
    try {
      const profile = await fb.db.collection("users").doc(user.uid).get();
      if (profile.exists && profile.data().username) {
        username = profile.data().username;
      }
    } catch (e) { /* optional */ }

    if (!username) {
      const base = (user.displayName || email.split("@")[0] || "user")
        .toLowerCase()
        .replace(/[^a-z0-9_]+/g, "_")
        .replace(/^_+|_+$/g, "")
        .slice(0, 20) || "user";
      username = base;
      let attempt = 0;
      while (attempt < 20) {
        const candidate = attempt === 0 ? base : `${base}${attempt}`;
        try {
          const unameDoc = await fb.db.collection("usernames").doc(candidate).get();
          if (!unameDoc.exists || unameDoc.data().uid === user.uid) {
            username = candidate;
            break;
          }
        } catch (e) {
          username = candidate;
          break;
        }
        attempt += 1;
      }

      try {
        await fb.db.collection("users").doc(user.uid).set({
          username,
          email,
          provider: "google",
          displayName: user.displayName || "",
          photoURL: user.photoURL || "",
          createdAt: new Date().toISOString()
        }, { merge: true });
        await fb.db.collection("usernames").doc(username).set({
          email,
          uid: user.uid
        }, { merge: true });
      } catch (e) {
        console.error("Could not save Google profile", e);
      }
    }

    npSetSession({ username, email, uid: user.uid });
    return { ok: true, user: { username, email, uid: user.uid } };
  } catch (err) {
    console.error(err);
    if (err.code === "auth/popup-closed-by-user" || err.code === "auth/cancelled-popup-request") {
      return { ok: false, error: "Sign-in cancelled" };
    }
    if (err.code === "auth/popup-blocked") {
      return { ok: false, error: "Popup blocked. Allow popups for this site and try again." };
    }
    if (err.code === "auth/account-exists-with-different-credential") {
      return { ok: false, error: "An account already exists with this email using a different sign-in method. Log in with email/password first." };
    }
    if (err.code === "auth/operation-not-allowed") {
      return { ok: false, error: "Google sign-in is not enabled yet in Firebase Console → Authentication → Sign-in method." };
    }
    return { ok: false, error: err.message || "Google sign-in failed" };
  }
}

async function npLogout() {
  const fb = await npInitFirebase();
  if (fb) {
    try { await fb.auth.signOut(); } catch (e) { /* ignore */ }
  }
  npSetSession(null);
}

async function npCreateOrder(order) {
  const id = "NP-" + Date.now().toString(36).toUpperCase();
  const session = npCurrentUser();
  const full = {
    id,
    username: order.username || session?.username || "guest",
    userId: session?.uid || null,
    customerName: order.customerName || "",
    email: order.email || session?.email || "",
    type: order.type || "shop",
    items: order.items || [],
    total: order.total || 0,
    notes: order.notes || "",
    message: order.message || "",
    status: "ordered",
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };

  const fb = await npInitFirebase();
  if (fb) {
    try {
      if (fb.auth.currentUser && !full.userId) {
        full.userId = fb.auth.currentUser.uid;
      }
      if (session?.uid || fb.auth.currentUser) {
        await fb.db.collection("orders").doc(id).set(full);
        return full;
      }
    } catch (err) {
      console.error("Firestore order save failed, using local", err);
    }
  }

  const orders = npGetOrdersLocal();
  orders.unshift(full);
  npSaveOrdersLocal(orders);
  return full;
}

async function npGetOrders() {
  const fb = await npInitFirebase();
  if (fb) {
    try {
      let snap;
      try {
        snap = await fb.db.collection("orders").orderBy("createdAt", "desc").get();
      } catch (orderByErr) {
        console.warn("orderBy failed, loading without sort", orderByErr);
        snap = await fb.db.collection("orders").get();
      }
      const list = snap.docs.map(d => d.data());
      list.sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
      npGetOrders._lastError = null;
      npGetOrders._source = "firestore";
      return list;
    } catch (err) {
      console.error("Firestore get orders failed", err);
      npGetOrders._lastError = err.message || String(err);
      npGetOrders._source = "error";
      if (String(err).includes("permission") || String(err.code || "").includes("permission")) {
        return [];
      }
    }
  }
  npGetOrders._source = "local";
  npGetOrders._lastError = null;
  return npGetOrdersLocal();
}

async function npGetOrdersForUser(username) {
  username = (username || "").toLowerCase();
  const fb = await npInitFirebase();
  if (fb) {
    try {
      const snap = await fb.db.collection("orders")
        .where("username", "==", username)
        .get();
      const list = snap.docs.map(d => d.data());
      list.sort((a, b) => (b.createdAt || "").localeCompare(a.createdAt || ""));
      return list;
    } catch (err) {
      console.error("Firestore user orders failed", err);
    }
  }
  return npGetOrdersLocal().filter(o => o.username === username);
}

async function npUpdateOrderStatus(id, status) {
  if (!ORDER_STATUSES.some(s => s.id === status)) return null;
  const fb = await npInitFirebase();
  if (fb) {
    try {
      const ref = fb.db.collection("orders").doc(id);
      await ref.update({ status, updatedAt: new Date().toISOString() });
      const doc = await ref.get();
      return doc.exists ? doc.data() : null;
    } catch (err) {
      console.error("Firestore status update failed", err);
    }
  }
  const orders = npGetOrdersLocal();
  const idx = orders.findIndex(o => o.id === id);
  if (idx === -1) return null;
  orders[idx].status = status;
  orders[idx].updatedAt = new Date().toISOString();
  npSaveOrdersLocal(orders);
  return orders[idx];
}

async function npCancelOrder(id, username) {
  const fb = await npInitFirebase();
  if (fb) {
    try {
      const ref = fb.db.collection("orders").doc(id);
      const doc = await ref.get();
      if (!doc.exists) return { ok: false, error: "Order not found" };
      const order = doc.data();
      if (username && order.username !== username.toLowerCase()) {
        return { ok: false, error: "Not your order" };
      }
      if (order.status !== "ordered") {
        return { ok: false, error: "Only orders still in 'Ordered' status can be cancelled" };
      }
      await ref.update({ status: "cancelled", updatedAt: new Date().toISOString() });
      return { ok: true, order: { ...order, status: "cancelled" } };
    } catch (err) {
      console.error(err);
      return { ok: false, error: "Could not cancel order" };
    }
  }

  const orders = npGetOrdersLocal();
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
  npSaveOrdersLocal(orders);
  return { ok: true, order };
}

async function npResetPassword(email) {
  email = (email || "").trim();
  if (!email || !email.includes("@")) {
    return { ok: false, error: "Enter the email on your account" };
  }
  const fb = await npInitFirebase();
  if (!fb) {
    return { ok: false, error: "Password reset needs cloud accounts (Firebase). Contact the shop owner." };
  }
  try {
    await fb.auth.sendPasswordResetEmail(email);
    return { ok: true };
  } catch (err) {
    console.error(err);
    let msg = "Could not send reset email";
    if (err.code === "auth/user-not-found") msg = "No account found with that email";
    if (err.code === "auth/invalid-email") msg = "That email looks invalid";
    if (err.code === "auth/too-many-requests") msg = "Too many attempts. Wait a bit and try again.";
    return { ok: false, error: msg };
  }
}

function npStorageMode() {
  return npFirebaseConfigured() ? "cloud" : "local";
}
