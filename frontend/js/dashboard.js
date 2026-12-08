/* =====================================================================
   dashboard.js — the Dashboard page (dashboard.html)
   Shows: total cases, case statuses, next hearing, recent documents.
   ===================================================================== */

requireLogin();
renderLayout("dashboard", "Dashboard");

document.getElementById("welcome-title").textContent = "Welcome, " + getUserName();

async function initDashboard() {
  try {
    const data = await apiFetch("/api/dashboard");
    const cases = data.cases || [];
    const hearings = data.hearings || [];
    const documents = data.documents || [];

    document.getElementById("total-cases").textContent = cases.length;
    document.getElementById("total-documents").textContent = documents.length;

    const activeCases = cases.filter((legalCase) => legalCase.status !== "Closed");
    document.getElementById("active-cases").textContent = activeCases.length;

    let caseListHtml = "";
    for (const legalCase of cases) {
      caseListHtml += `
        <a class="row-item" href="cases.html?case=${legalCase.id}" style="color: inherit; text-decoration: none;">
          <div>
            <div class="row-title">${escapeHtml(legalCase.title)}</div>
            <div class="muted small">${escapeHtml(legalCase.referenceNumber)}</div>
          </div>
          ${statusBadge(legalCase.status)}
        </a>`;
    }
    document.getElementById("case-status-list").innerHTML = caseListHtml || `<p class="empty">No cases yet.</p>`;

    const upcomingHearings = hearings.filter((hearing) => isUpcoming(hearing.date));
    upcomingHearings.sort((a, b) => new Date(a.date) - new Date(b.date));
    const nextHearing = upcomingHearings[0];

    if (nextHearing) {
      const hearingCase = cases.find((legalCase) => legalCase.id === nextHearing.caseId);
      document.getElementById("next-hearing-short").textContent = daysUntil(nextHearing.date);
      document.getElementById("next-hearing").innerHTML = `
        <span class="badge badge-amber">${daysUntil(nextHearing.date)}</span>
        <p style="margin-top: 10px; font-weight: 600;">${formatDateTime(nextHearing.date)}</p>
        <p>${escapeHtml(nextHearing.place)}</p>
        <p class="muted small" style="margin-top: 8px;">${escapeHtml(nextHearing.purpose)}</p>
        <p class="muted small">${hearingCase ? escapeHtml(hearingCase.title) : ""}</p>`;
    } else {
      document.getElementById("next-hearing").innerHTML = `<p class="empty">No upcoming hearings.</p>`;
    }

    const newestFirst = documents.slice().sort((a, b) => new Date(b.uploadedAt) - new Date(a.uploadedAt));
    const recentDocuments = newestFirst.slice(0, 3);

    if (recentDocuments.length === 0) {
      document.getElementById("recent-documents").innerHTML = `<p class="empty">No documents uploaded yet.</p>`;
    } else {
      let documentsHtml = "";
      for (const doc of recentDocuments) {
        documentsHtml += `
          <div class="row-item">
            <div>
              <div class="row-title">📄 ${escapeHtml(doc.name)}</div>
              <div class="muted small">${formatFileSize(doc.sizeBytes)} · ${formatDate(doc.uploadedAt)}</div>
            </div>
            <span class="badge ${doc.category === "FIR" ? "badge-blue" : "badge-grey"}">${escapeHtml(doc.category)}</span>
          </div>`;
      }
      document.getElementById("recent-documents").innerHTML = documentsHtml;
    }
  } catch (err) {
    showToast(err.message);
  }
}

initDashboard();
