/* =====================================================================
   cases.js — MODULE 4: Case Tracking (cases.html)

   Shows the selected case's details, upcoming hearings and progress updates.
   The user can add a progress update, change the status and add the next
   hearing date. Everything is MANUAL — no live court tracking.
   ===================================================================== */

requireLogin();
renderLayout("cases", "Module 4 · Case Tracking");

let cases = [];
let hearings = [];
let updates = [];

// Which case is shown. If the page was opened as cases.html?case=case-3, use that case.
const urlParams = new URLSearchParams(window.location.search);
let selectedCaseId = urlParams.get("case") || "";

// ---------- List of cases (left) ----------
function renderCaseList() {
  let html = "";
  for (const legalCase of cases) {
    const selectedClass = legalCase.id === selectedCaseId ? "selected" : "";
    html += `
      <button class="case-button ${selectedClass}" onclick="selectCase('${legalCase.id}')">
        <span class="row-title">${legalCase.title}</span>
        ${statusBadge(legalCase.status)}
      </button>`;
  }
  document.getElementById("case-list").innerHTML = html;
}

function selectCase(caseId) {
  selectedCaseId = caseId;
  document.getElementById("update-error").textContent = "";
  renderPage();
}

// ---------- Case details ----------
function renderCaseInfo(legalCase) {
  document.getElementById("case-info").innerHTML = `
    <div class="card-header">
      <h1 style="font-size: 22px;">${legalCase.title}</h1>
      ${statusBadge(legalCase.status)}
    </div>
    <p>${legalCase.description}</p>
    <div class="info-grid">
      <div><div class="label">Category</div>${legalCase.category}</div>
      <div><div class="label">Reference number</div>${legalCase.referenceNumber}</div>
      <div><div class="label">Handled by</div>${legalCase.court}</div>
      <div><div class="label">Location</div>${legalCase.location}</div>
      <div><div class="label">Filed on</div>${formatDate(legalCase.filedOn)}</div>
    </div>`;
}

// ---------- Upcoming hearings ----------
function renderHearings() {
  // Only this case's hearings, only future ones, soonest first.
  const caseHearings = hearings.filter((h) => h.caseId === selectedCaseId && isUpcoming(h.date));
  caseHearings.sort((a, b) => new Date(a.date) - new Date(b.date));

  if (caseHearings.length === 0) {
    document.getElementById("hearing-list").innerHTML =
      `<p class="empty">No upcoming hearings. You can add one with a progress update below.</p>`;
    return;
  }

  let html = "";
  for (const hearing of caseHearings) {
    const date = new Date(hearing.date);
    html += `
      <div class="hearing">
        <div class="date-box">
          <div class="month">${date.toLocaleDateString("en-IN", { month: "short" })}</div>
          <div class="day">${date.getDate()}</div>
        </div>
        <div>
          <strong>${escapeHtml(hearing.purpose)}</strong> <span class="badge badge-amber">${daysUntil(hearing.date)}</span>
          <p class="small">${formatDateTime(hearing.date)}</p>
          <p class="muted small">${escapeHtml(hearing.place)}</p>
        </div>
      </div>`;
  }
  document.getElementById("hearing-list").innerHTML = html;
}

// ---------- Progress updates (oldest first) ----------
function renderUpdates() {
  const caseUpdates = updates.filter((u) => u.caseId === selectedCaseId);
  caseUpdates.sort((a, b) => new Date(a.date) - new Date(b.date)); // chronological order

  if (caseUpdates.length === 0) {
    document.getElementById("update-list").innerHTML = `<p class="empty">No updates yet.</p>`;
    return;
  }

  let html = `<ul class="timeline">`;
  for (const update of caseUpdates) {
    html += `
      <li>
        <div class="muted small">${formatDateTime(update.date)}</div>
        <div>${escapeHtml(update.note)}</div>
      </li>`;
  }
  html += `</ul>`;
  document.getElementById("update-list").innerHTML = html;
}

// ---------- Add a progress update ----------
async function handleAddUpdate(event) {
  event.preventDefault(); // stop the page from reloading

  const note = document.getElementById("update-note").value.trim();
  const newStatus = document.getElementById("update-status").value;
  const hearingDate = document.getElementById("hearing-date").value;   // "" if empty, else "2026-12-14"
  const hearingPlace = document.getElementById("hearing-place").value.trim();

  if (note.length < 5) {
    document.getElementById("update-error").textContent = "Please describe the update (at least 5 characters).";
    return;
  }

  try {
    const data = await apiFetch("/api/cases/" + encodeURIComponent(selectedCaseId) + "/updates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        note,
        status: newStatus,
        hearingDate,
        hearingPlace
      })
    });
    updates.push(data.update);
    const legalCase = cases.find((c) => c.id === selectedCaseId);
    if (legalCase) legalCase.status = data.status;
    if (data.hearing) hearings.push(data.hearing);

    document.getElementById("update-form").reset();
    document.getElementById("update-error").textContent = "";
    showToast("Progress update added");
    renderPage();
  } catch (err) {
    document.getElementById("update-error").textContent = err.message;
  }
}

document.getElementById("update-form").addEventListener("submit", handleAddUpdate);

// ---------- Draw everything for the selected case ----------
function renderPage() {
  const legalCase = cases.find((c) => c.id === selectedCaseId);
  if (!legalCase) {
    selectedCaseId = cases[0].id; // unknown id in the URL -> show the first case
    renderPage();
    return;
  }

  renderCaseList();
  renderCaseInfo(legalCase);
  renderHearings();
  renderUpdates();

  // The status dropdown starts on the case's current status.
  let options = "";
  for (const status of CASE_STATUSES) {
    const selected = status === legalCase.status ? "selected" : "";
    options += `<option ${selected}>${status}</option>`;
  }
  document.getElementById("update-status").innerHTML = options;
}

// ---------- When the page opens ----------
async function initCases() {
  try {
    const data = await apiFetch("/api/cases");
    cases = data.cases || [];
    hearings = data.hearings || [];
    updates = data.updates || [];
    if (cases.length > 0) {
      if (!selectedCaseId) selectedCaseId = cases[0].id;
      renderPage();
    }
  } catch (err) {
    showToast(err.message);
  }
}

initCases();
