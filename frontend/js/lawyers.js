/* =====================================================================
   lawyers.js — MODULE 3: Lawyer Recommendation (lawyers.html)

   Final Score = 0.3 × Specialization + 0.25 × Location + 0.2 × Experience + 0.25 × Success Score
   Every criterion is scored from 0 to 100. Simple rules, no machine learning.

   The scoring is done by the SERVER (backend/scoring.py), so the rules are written in one place.
   This page only:
     1. gets the lists for the dropdowns   (GET /api/lawyers/options)
     2. sends the user's choices           (GET /api/lawyers/recommend)
     3. draws the ranked lawyers it gets back.
   The page can be opened with choices already filled in, e.g. from the AI chat:
     lawyers.html?category=Criminal&city=Bengaluru&area=Jayanagar
   ===================================================================== */

requireLogin();
renderLayout("lawyers", "Module 3 · Lawyer Recommendation");

const categorySelect = document.getElementById("category");
const citySelect = document.getElementById("city");
const areaSelect = document.getElementById("area");
const experienceSelect = document.getElementById("min-experience");
const onlyMatchingBox = document.getElementById("only-matching");

let cities = [];   // [{ city, areas: [...] }] from the server
let weights = {};  // the weight of each criterion, from the server
let requestNumber = 0; // used to ignore an old answer that arrives after a newer one
let myRequests = [];   // this client's consultation requests (GET /api/consultations)

// ---------- "Request consultation" (the advocate sees it on advocate.html) ----------
// The newest request to this lawyer decides what the card shows.
function consultationHtml(lawyer) {
  const latest = myRequests.find((r) => r.lawyerId === lawyer.id);
  if (latest && latest.status === "Pending") {
    return `<div class="consult-box"><span class="badge badge-amber">Consultation requested · waiting for reply</span></div>`;
  }
  let status = "";
  if (latest) {
    const colour = latest.status === "Accepted" ? "badge-green" : "badge-red";
    const reply = latest.reply ? ` — “${escapeHtml(latest.reply)}”` : "";
    status = `<p class="small" style="margin-bottom: 8px;"><span class="badge ${colour}">${latest.status}</span>${reply}</p>`;
  }
  return `
    <div class="consult-box">
      ${status}
      <button class="btn btn-light btn-small" onclick="toggleConsultForm('${lawyer.id}')">Request consultation</button>
      <div class="hidden" id="consult-${lawyer.id}" style="margin-top: 10px;">
        <textarea id="consult-text-${lawyer.id}" rows="3" placeholder="Describe your case in a few lines"></textarea>
        <button class="btn btn-primary btn-small" onclick="sendConsultation('${lawyer.id}')">Send request</button>
      </div>
    </div>`;
}

function toggleConsultForm(lawyerId) {
  document.getElementById("consult-" + lawyerId).classList.toggle("hidden");
}

async function sendConsultation(lawyerId) {
  const message = document.getElementById("consult-text-" + lawyerId).value.trim();
  if (message.length < 10) {
    showToast("Please describe your case (at least 10 characters).");
    return;
  }
  try {
    const data = await apiFetch("/api/consultations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lawyerId, caseCategory: categorySelect.value, message })
    });
    myRequests.unshift(data.request); // newest first
    showToast("Request sent to " + data.request.lawyerName + ".");
    showRecommendations();
  } catch (err) {
    showToast(err.message);
  }
}

// ---------- Drawing one score bar ----------
function scoreRow(name, score, weight) {
  const points = (score * weight).toFixed(2); // what this criterion adds to the final score
  return `
    <div class="score-row">
      <span>${name}</span>
      <div class="score-bar"><div class="score-fill" style="width: ${score}%;"></div></div>
      <span class="score-points">${score} × ${weight} = ${points}</span>
    </div>`;
}

// ---------- The area dropdown shows only the areas of the chosen city ----------
function fillAreas(selectedArea) {
  const item = cities.find((c) => c.city === citySelect.value);
  let html = `<option value="">Anywhere in ${escapeHtml(citySelect.value)}</option>`;
  for (const area of item ? item.areas : []) {
    html += `<option value="${escapeHtml(area)}">${escapeHtml(area)}</option>`;
  }
  areaSelect.innerHTML = html;
  areaSelect.value = item && item.areas.includes(selectedArea) ? selectedArea : "";
}

// ---------- Ask the server for the ranked list and draw it ----------
async function showRecommendations() {
  const caseCategory = categorySelect.value;
  const city = citySelect.value;
  const area = areaSelect.value;
  const minExperience = experienceSelect.value;
  const onlyMatching = onlyMatchingBox.checked;
  const thisRequest = ++requestNumber;

  try {
    const params = new URLSearchParams({
      category: caseCategory, city, area, minExperience, onlyMatching: onlyMatching ? "1" : "0"
    });
    const data = await apiFetch("/api/lawyers/recommend?" + params.toString());
    if (thisRequest !== requestNumber) return; // the user changed something meanwhile
    const results = data.results || [];

    const place = area !== "" ? area + ", " + city : city;
    const word = results.length === 1 ? "lawyer" : "lawyers";
    document.getElementById("result-summary").innerHTML =
      `${results.length} ${word} ranked for a <strong>${escapeHtml(caseCategory)}</strong> case near <strong>${escapeHtml(place)}</strong>`;

    if (results.length === 0) {
      document.getElementById("lawyer-list").innerHTML = `
        <div class="card empty-card">
          <strong>No lawyers match these filters.</strong>
          Try a lower minimum experience, or untick "Only lawyers who handle this case category".
        </div>`;
      return;
    }

    let html = "";
    results.forEach(function (result, index) {
      const lawyer = result.lawyer;
      const score = result.score;

      let tags = "";
      lawyer.specializations.forEach(function (specialization, i) {
        const highlight = specialization === caseCategory ? "badge-blue" : "badge-grey";
        const label = i === 0 ? specialization + " (main)" : specialization;
        tags += `<span class="badge ${highlight}">${escapeHtml(label)}</span>`;
      });

      html += `
        <div class="card lawyer-card">
          <div class="lawyer-info">
            <div class="rank">#${index + 1} RECOMMENDATION</div>
            <h2>${escapeHtml(lawyer.name)}</h2>
            <div class="tags">${tags}</div>
            <div class="lawyer-meta">
              <span>📍 ${escapeHtml(lawyer.area)}, ${escapeHtml(lawyer.city)}</span>
              <span>💼 ${lawyer.experienceYears} years experience</span>
              <span>⭐ Success Score ${lawyer.successScore}/100</span>
            </div>
            ${scoreRow("Specialization", score.specialization, weights.specialization)}
            ${scoreRow("Location", score.location, weights.location)}
            ${scoreRow("Experience", score.experience, weights.experience)}
            ${scoreRow("Success Score", score.success, weights.success)}
            ${consultationHtml(lawyer)}
          </div>
          <div class="score-circle">
            <strong>${score.finalScore.toFixed(1)}</strong>
            <span>final score</span>
          </div>
        </div>`;
    });
    document.getElementById("lawyer-list").innerHTML = html;
  } catch (err) {
    showToast(err.message);
  }
}

// ---------- When the page opens ----------
async function initLawyers() {
  try {
    const options = await apiFetch("/api/lawyers/options");
    myRequests = (await apiFetch("/api/consultations")).requests;
    cities = options.cities;
    weights = options.weights;

    categorySelect.innerHTML = options.categories
      .map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join("");
    citySelect.innerHTML = cities
      .map((c) => `<option value="${escapeHtml(c.city)}">${escapeHtml(c.city)}, ${escapeHtml(options.state)}</option>`).join("");

    // Choices passed in the link (from the AI chat), if any.
    const urlParams = new URLSearchParams(window.location.search);
    if (options.categories.includes(urlParams.get("category"))) categorySelect.value = urlParams.get("category");
    if (cities.some((c) => c.city === urlParams.get("city"))) citySelect.value = urlParams.get("city");
    fillAreas(urlParams.get("area") || "");
  } catch (err) {
    showToast(err.message);
    return;
  }
  showRecommendations();
}

// Update the list straight away whenever the user changes something.
categorySelect.addEventListener("change", showRecommendations);
citySelect.addEventListener("change", function () {
  fillAreas(""); // the old area belongs to the old city
  showRecommendations();
});
areaSelect.addEventListener("change", showRecommendations);
experienceSelect.addEventListener("change", showRecommendations);
onlyMatchingBox.addEventListener("change", showRecommendations);

document.getElementById("reset-filters").addEventListener("click", function () {
  experienceSelect.value = "0";
  onlyMatchingBox.checked = true;
  areaSelect.value = "";
  showRecommendations();
});

initLawyers();
