/* =====================================================================
   admin.js — the Admin Dashboard (admin.html)
   Only an "admin" account can open this page (the server checks too).

   GET    /api/admin/overview     -> totals, all users, lawyers without an account, all requests
   POST   /api/admin/advocates    -> create a login for a lawyer
   DELETE /api/admin/users/<id>   -> delete a client or advocate account
   ===================================================================== */

requireLogin("admin");
renderLayout("admin", "Admin Dashboard");

let overview = null;         // everything from /api/admin/overview
let confirmDeleteId = "";    // first click on Delete asks "Sure?", the second click deletes

function requestBadge(status) {
  const colour = status === "Accepted" ? "badge-green" : status === "Declined" ? "badge-red" : "badge-amber";
  return `<span class="badge ${colour}">${status}</span>`;
}

function renderTotals() {
  const t = overview.totals;
  const boxes = [
    ["Clients", t.clients],
    ["Advocate accounts", t.advocates + " / " + t.lawyers],
    ["Cases · Documents", t.cases + " · " + t.documents],
    ["Pending requests", t.pendingRequests]
  ];
  document.getElementById("totals").innerHTML = boxes
    .map(([label, value]) => `
      <div class="card stat-card">
        <span class="stat-label">${label}</span>
        <span class="stat-value">${value}</span>
      </div>`)
    .join("");
}

function renderUsers() {
  const filter = document.getElementById("role-filter").value;
  const users = overview.users.filter((u) => filter === "all" || u.role === filter);
  let html = "";
  for (const u of users) {
    const roleColour = u.role === "admin" ? "badge-amber" : u.role === "advocate" ? "badge-blue" : "badge-grey";
    // Admins cannot be deleted, so they get no button.
    const button = u.role === "admin" ? "" : `
      <button class="btn btn-light btn-small ${confirmDeleteId === u.id ? "btn-danger" : ""}" onclick="deleteUser('${u.id}')">
        ${confirmDeleteId === u.id ? "Sure?" : "Delete"}
      </button>`;
    html += `
      <tr>
        <td><strong>${escapeHtml(u.name)}</strong>${u.lawyerName ? `<div class="muted small">Lawyer profile linked</div>` : ""}</td>
        <td>${escapeHtml(u.email)}</td>
        <td><span class="badge ${roleColour}">${ROLE_LABEL[u.role]}</span></td>
        <td>${u.cases}</td>
        <td>${u.documents}</td>
        <td style="text-align: right;">${button}</td>
      </tr>`;
  }
  document.getElementById("user-rows").innerHTML = html || `<tr><td colspan="6" class="empty">No accounts.</td></tr>`;
}

function renderLawyerOptions() {
  const select = document.getElementById("lawyer");
  if (overview.freeLawyers.length === 0) {
    select.innerHTML = `<option value="">Every lawyer already has an account</option>`;
    return;
  }
  select.innerHTML = overview.freeLawyers
    .map((l) => `<option value="${l.id}">${escapeHtml(l.name)} (${escapeHtml(l.city)})</option>`)
    .join("");
}

function renderRequests() {
  let html = "";
  for (const r of overview.requests) {
    html += `
      <tr>
        <td>${formatDate(r.createdAt)}</td>
        <td>${escapeHtml(r.clientName)}</td>
        <td>${escapeHtml(r.lawyerName)}</td>
        <td>${escapeHtml(r.caseCategory)}</td>
        <td>${requestBadge(r.status)}</td>
      </tr>`;
  }
  document.getElementById("request-rows").innerHTML = html || `<tr><td colspan="5" class="empty">No requests yet.</td></tr>`;
}

async function loadOverview() {
  try {
    overview = await apiFetch("/api/admin/overview");
    renderTotals();
    renderUsers();
    renderLawyerOptions();
    renderRequests();
  } catch (err) {
    showToast(err.message);
  }
}

// Delete needs two clicks, so an account is not deleted by mistake.
async function deleteUser(id) {
  if (confirmDeleteId !== id) {
    confirmDeleteId = id;
    renderUsers();
    return;
  }
  confirmDeleteId = "";
  try {
    await apiFetch("/api/admin/users/" + id, { method: "DELETE" });
    showToast("Account deleted.");
    loadOverview();
  } catch (err) {
    showToast(err.message);
  }
}

// Runs when the admin submits "Add advocate account"
async function handleAddAdvocate(event) {
  event.preventDefault();
  const errorBox = document.getElementById("advocate-error");
  errorBox.textContent = "";
  const lawyerId = document.getElementById("lawyer").value;
  const email = document.getElementById("adv-email").value.trim();
  const password = document.getElementById("adv-password").value;
  if (!lawyerId) { errorBox.textContent = "Please choose a lawyer."; return; }
  if (!email.includes("@")) { errorBox.textContent = "Please enter a valid email address."; return; }
  if (password.length < 4) { errorBox.textContent = "Password must be at least 4 characters."; return; }
  try {
    const data = await apiFetch("/api/admin/advocates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lawyerId, email, password })
    });
    showToast("Advocate account created for " + data.user.name + ".");
    document.getElementById("advocate-form").reset();
    loadOverview();
  } catch (err) {
    errorBox.textContent = err.message;
  }
}

document.getElementById("role-filter").addEventListener("change", renderUsers);
document.getElementById("advocate-form").addEventListener("submit", handleAddAdvocate);
loadOverview();
