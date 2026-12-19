/* Admin password gate — Wesley & Graber 3D */
(function () {
  const ADMIN_PASS_HASH = "a02fb70681cd1551635ed42feb67886e5824945102e5920c64087614738c2c87";
  const SESSION_KEY = "wg3d-admin-session";
  const FAIL_KEY = "wg3d-admin-fails";
  const MAX_FAILS = 5;
  const LOCKOUT_MS = 5 * 60 * 1000;

  async function sha256Hex(text) {
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
  }
  function getFails() {
    try { return JSON.parse(sessionStorage.getItem(FAIL_KEY)) || { count: 0, until: 0 }; }
    catch { return { count: 0, until: 0 }; }
  }
  function setFails(s) { sessionStorage.setItem(FAIL_KEY, JSON.stringify(s)); }
  function lockedOut() {
    const s = getFails();
    return s.until && Date.now() < s.until;
  }
  function unlocked() {
    try {
      const s = JSON.parse(sessionStorage.getItem(SESSION_KEY));
      return s && s.ok === true && s.hash === ADMIN_PASS_HASH;
    } catch { return false; }
  }
  function showApp() {
    const gate = document.getElementById("adminGate");
    const app = document.getElementById("adminApp");
    if (gate) gate.classList.add("hidden");
    if (app) app.classList.add("unlocked");
    window.dispatchEvent(new Event("admin-unlocked"));
  }
  function hideApp() {
    sessionStorage.removeItem(SESSION_KEY);
    const gate = document.getElementById("adminGate");
    const app = document.getElementById("adminApp");
    if (gate) gate.classList.remove("hidden");
    if (app) app.classList.remove("unlocked");
  }
  window.wgAdminLock = hideApp;
  window.wgAdminUnlocked = unlocked;

  document.addEventListener("DOMContentLoaded", () => {
    const form = document.getElementById("gateForm");
    if (!form) return;
    if (unlocked() && !lockedOut()) showApp();
    else if (lockedOut()) {
      const lo = document.getElementById("gateLockout");
      if (lo) lo.style.display = "block";
    }
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const err = document.getElementById("gateError");
      const lo = document.getElementById("gateLockout");
      const btn = document.getElementById("gateSubmit");
      const input = document.getElementById("gatePass");
      if (lockedOut()) {
        if (err) err.style.display = "none";
        if (lo) lo.style.display = "block";
        return;
      }
      btn.disabled = true;
      btn.textContent = "Checking…";
      try {
        const hash = await sha256Hex(input.value || "");
        if (hash === ADMIN_PASS_HASH) {
          sessionStorage.setItem(SESSION_KEY, JSON.stringify({ ok: true, hash: ADMIN_PASS_HASH, at: Date.now() }));
          setFails({ count: 0, until: 0 });
          showApp();
        } else {
          const s = getFails();
          s.count = (s.count || 0) + 1;
          if (s.count >= MAX_FAILS) {
            s.until = Date.now() + LOCKOUT_MS;
            s.count = 0;
            setFails(s);
            if (err) err.style.display = "none";
            if (lo) lo.style.display = "block";
          } else {
            setFails(s);
            if (lo) lo.style.display = "none";
            if (err) err.style.display = "block";
          }
        }
      } finally {
        btn.disabled = false;
        btn.textContent = "Unlock";
        input.value = "";
      }
    });
  });
})();
