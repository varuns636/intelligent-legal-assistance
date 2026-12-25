/* =====================================================================
   common.js — code shared by every page (except the login page)
   - Login check and logout
   - Draws the sidebar, top bar and footer
   - Small helper functions (dates, file sizes, messages…)
   ===================================================================== */

// ---------------- Login ----------------
// After login we keep the name, the token (proof of login, from the server) and the role in
// sessionStorage (like localStorage, but cleared when the tab is closed).
// There are three roles (kinds of account): client, advocate and admin.

// The first page of each role, and its login page.
const HOME_PAGE = { client: "dashboard.html", advocate: "advocate.html", admin: "admin.html" };
const LOGIN_PAGE = { client: "index.html", advocate: "advocate-login.html", admin: "admin-login.html" };

function getUserName() {
  return sessionStorage.getItem("ila_user") || "";
}

function getAuthToken() {
  return sessionStorage.getItem("ila_token") || "";
}

function getUserRole() {
  return sessionStorage.getItem("ila_role") || "client";
}

function clearLogin() {
  sessionStorage.removeItem("ila_user");
  sessionStorage.removeItem("ila_token");
  sessionStorage.removeItem("ila_role");
}

// Call this at the top of every protected page, with the role the page is for.
// Nobody logged in -> that role's login page. Wrong role -> the user's own first page.
// (The server checks the role again on every request, so this is only for convenience.)
function requireLogin(role = "client") {
  if (getUserName() === "" || getAuthToken() === "") {
    window.location.href = LOGIN_PAGE[role];
    return;
  }
  if (getUserRole() !== role) {
    window.location.href = HOME_PAGE[getUserRole()];
  }
}

async function apiFetch(path, options = {}) {
  const headers = new Headers(options.headers || {});
  const token = getAuthToken();
  if (token) {
    headers.set("Authorization", "Bearer " + token);
  }
  const response = await fetch(path, { ...options, headers });
  if (response.status === 401) {
    const role = getUserRole();
    clearLogin();
    window.location.href = LOGIN_PAGE[role];
    throw new Error("Session expired. Please log in again.");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.error || "Request failed");
  }
  return data;
}

async function logout() {
  try {
    await fetch("/api/auth/logout", {
      method: "POST",
      headers: { Authorization: "Bearer " + getAuthToken() }
    });
  } catch (err) {
    // ignore network errors on logout
  }
  const role = getUserRole();
  clearLogin();
  window.location.href = LOGIN_PAGE[role];
}

// ---------------- Layout (sidebar, top bar, footer) ----------------

// The menu of each role. The sidebar is built from these lists, so they are written only once.
const MENU_BY_ROLE = {
  client: [
    { page: "dashboard",   link: "dashboard.html",   label: "Dashboard",             icon: "⌂" },
    { page: "documents",   link: "documents.html",   label: "Document Upload",       icon: "1" },
    { page: "explanation", link: "explanation.html", label: "AI Explanation",        icon: "2" },
    { page: "lawyers",     link: "lawyers.html",     label: "Lawyer Recommendation", icon: "3" },
    { page: "cases",       link: "cases.html",       label: "Case Tracking",         icon: "4" }
  ],
  advocate: [
    { page: "advocate", link: "advocate.html", label: "Advocate Dashboard", icon: "⚖" }
  ],
  admin: [
    { page: "admin", link: "admin.html", label: "Admin Dashboard", icon: "★" }
  ]
};
const ROLE_LABEL = { client: "Client", advocate: "Advocate", admin: "Admin" };

// Fills the empty <aside id="sidebar">, <header id="topbar"> and <footer id="footer"> of a page.
// activePage = which menu item to highlight, e.g. "lawyers".
function renderLayout(activePage, pageTitle) {
  // 1. Sidebar
  let menuHtml = "";
  const role = getUserRole();
  for (const item of MENU_BY_ROLE[role]) {
    const activeClass = item.page === activePage ? "active" : "";
    menuHtml += `
      <a href="${item.link}" class="${activeClass}">
        <span class="nav-number">${item.icon}</span> ${item.label}
      </a>`;
  }

  document.getElementById("sidebar").innerHTML = `
    <div class="logo">
      <div class="logo-icon">⚖︎</div>
      <div>
        <div class="logo-title">Intelligent Legal</div>
        <div class="logo-subtitle">Assistance</div>
      </div>
    </div>
    <nav class="nav">${menuHtml}</nav>
    <p class="sidebar-note">Connected to Python + SQLite backend.</p>
  `;

  // 2. Top bar
  const userName = getUserName();
  document.getElementById("topbar").innerHTML = `
    <button class="btn btn-light btn-small menu-button" onclick="toggleMenu()">☰ Menu</button>
    <div class="topbar-title">${pageTitle}</div>
    <div class="user-chip">
      <div class="avatar">${escapeHtml(userName.charAt(0).toUpperCase())}</div>
      <span class="user-name">${escapeHtml(userName)}</span>
      <span class="badge badge-grey">${ROLE_LABEL[role]}</span>
    </div>
    <button class="btn btn-light btn-small" onclick="logout()">Log out</button>
  `;

  // 3. Footer
  // "Reset demo data" is only for clients: it resets the client's own cases and documents.
  const resetLink = role === "client" ? `<a href="#" onclick="resetDemoData(); return false;">Reset demo data</a>` : "";
  document.getElementById("footer").innerHTML = `
    <span>Information here is general and is not a substitute for advice from a qualified lawyer.</span>
    ${resetLink}
  `;
}

// On phones the sidebar is hidden. The "Menu" button shows or hides it.
function toggleMenu() {
  document.getElementById("sidebar").classList.toggle("open");
}

// ---------------- Helper functions ----------------

// Makes text safe to put inside innerHTML.
// Without this, if a user typed "<b>hi</b>", the browser would treat it as HTML code.
function escapeHtml(text) {
  return String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

// Makes a unique id, e.g. "upd-1764231234567"
function createId(prefix) {
  return prefix + "-" + Date.now();
}

// "2026-11-26T04:30:00.000Z" -> "26 Nov 2026"
function formatDate(isoDate) {
  return new Date(isoDate).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

// "2026-11-26T04:30:00.000Z" -> "26 Nov 2026, 10:00 am"
function formatDateTime(isoDate) {
  return new Date(isoDate).toLocaleString("en-IN", {
    day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit"
  });
}

// true if the date is today or later
function isUpcoming(isoDate) {
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  return new Date(isoDate) >= startOfToday;
}

// "Today", "Tomorrow" or "In 5 days"
function daysUntil(isoDate) {
  const target = new Date(isoDate);
  target.setHours(0, 0, 0, 0);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const oneDay = 24 * 60 * 60 * 1000; // milliseconds in one day
  const days = Math.round((target - today) / oneDay);
  if (days === 0) return "Today";
  if (days === 1) return "Tomorrow";
  return "In " + days + " days";
}

// 482113 -> "470.8 KB"
function formatFileSize(bytes) {
  if (bytes < 1024) return bytes + " B";
  if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + " KB";
  return (bytes / (1024 * 1024)).toFixed(1) + " MB";
}

// Returns a coloured badge for a case status.
function statusBadge(status) {
  let colour = "badge-grey";
  if (status === "In progress") colour = "badge-blue";
  if (status === "Hearing scheduled") colour = "badge-amber";
  if (status === "Awaiting documents") colour = "badge-red";
  return `<span class="badge ${colour}">${status}</span>`;
}

// Shows a small message in the bottom-right corner for 3 seconds.
function showToast(message) {
  const toast = document.createElement("div");
  toast.className = "toast";
  toast.textContent = message;
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 3000);
}
