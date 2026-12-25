/* =====================================================================
   advocate.js — the Advocate Dashboard (advocate.html)
   Only an "advocate" account can open this page (the server checks too).

   1. GET  /api/advocate/overview          -> my lawyer profile + requests sent to me
   2. POST /api/advocate/requests/<id>     -> accept or decline one request, with a reply
   ===================================================================== */

requireLogin("advocate");
renderLayout("advocate", "Advocate Dashboard");

let requests = []; // the consultation requests sent to this advocate

// Coloured label for a request status
function requestBadge(status) {
  const colour = status === "Accepted" ? "badge-green" : status === "Declined" ? "badge-red" : "badge-amber";
  return `<span class="badge ${colour}">${status}</span>`;
}

function renderProfile(lawyer) {
  if (!lawyer) {
    document.getElementById("profile").innerHTML = `<p class="empty">This account is not linked to a lawyer.</p>`;
    return;
  }
  const tags = lawyer.specializations
    .map((s, i) => `<span class="badge ${i === 0 ? "badge-blue" : "badge-grey"}">${escapeHtml(i === 0 ? s + " (main)" : s)}</span>`)
    .join("");
  document.getElementById("profile").innerHTML = `
    <h3>${escapeHtml(lawyer.name)}</h3>
    <div class="tags">${tags}</div>
    <div class="lawyer-meta" style="flex-direction: column;">
      <span>📍 ${escapeHtml(lawyer.area)}, ${escapeHtml(lawyer.city)}, ${escapeHtml(lawyer.state)}</span>
      <span>💼 ${lawyer.experience_years} years experience</span>
      <span>⭐ Success Score ${lawyer.success_score}/100</span>
    </div>
    <p class="muted small">Your profile comes from the lawyers table. Clients see it in Lawyer Recommendation.</p>`;
  document.getElementById("success-score").textContent = lawyer.success_score;
}

function renderRequests() {
  // The four numbers
  document.getElementById("pending-count").textContent = requests.filter((r) => r.status === "Pending").length;
  document.getElementById("accepted-count").textContent = requests.filter((r) => r.status === "Accepted").length;
  document.getElementById("declined-count").textContent = requests.filter((r) => r.status === "Declined").length;

  const filter = document.getElementById("status-filter").value;
  const shown = requests.filter((r) => filter === "all" || r.status === filter);
  if (shown.length === 0) {
    document.getElementById("request-list").innerHTML = `<p class="empty">No requests here yet.</p>`;
    return;
  }

  let html = "";
  for (const r of shown) {
    // A pending request gets a reply box and two buttons; an answered one shows the reply.
    const answer = r.status === "Pending"
      ? `
        <textarea id="reply-${r.id}" rows="2" placeholder="Short reply to the client (optional), e.g. a time to call"></textarea>
        <div class="request-actions">
          <button class="btn btn-primary btn-small" onclick="answerRequest('${r.id}', 'Accepted')">Accept</button>
          <button class="btn btn-light btn-small" onclick="answerRequest('${r.id}', 'Declined')">Decline</button>
        </div>`
      : (r.reply ? `<p class="request-reply"><strong>Your reply:</strong> ${escapeHtml(r.reply)}</p>` : "");

    html += `
      <div class="request-item">
        <div class="request-top">
          <div>
            <div class="row-title">${escapeHtml(r.clientName)}</div>
            <div class="muted small">${escapeHtml(r.clientEmail)} · ${escapeHtml(r.caseCategory)} case · ${formatDateTime(r.createdAt)}</div>
          </div>
          ${requestBadge(r.status)}
        </div>
        <p class="request-message">${escapeHtml(r.message)}</p>
        ${answer}
      </div>`;
  }
  document.getElementById("request-list").innerHTML = html;
}

// Runs when the advocate clicks Accept or Decline
async function answerRequest(id, status) {
  const reply = document.getElementById("reply-" + id).value.trim();
  try {
    const data = await apiFetch("/api/advocate/requests/" + id, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status, reply })
    });
    // Replace the old request with the updated one from the server
    requests = requests.map((r) => (r.id === id ? data.request : r));
    renderRequests();
    showToast("Request " + status.toLowerCase() + ".");
  } catch (err) {
    showToast(err.message);
  }
}

async function initAdvocate() {
  document.getElementById("welcome-title").textContent = "Welcome, " + getUserName();
  try {
    const data = await apiFetch("/api/advocate/overview");
    requests = data.requests;
    renderProfile(data.lawyer);
    renderRequests();
  } catch (err) {
    showToast(err.message);
  }
}

document.getElementById("status-filter").addEventListener("change", renderRequests);
initAdvocate();
