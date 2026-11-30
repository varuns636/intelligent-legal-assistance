/* =====================================================================
   lawyers.js — MODULE 3: Lawyer Recommendation (lawyers.html)

   Final Score = 0.3 × Specialization + 0.25 × Location + 0.2 × Experience + 0.25 × Success Score
   Every criterion is scored from 0 to 100. Simple rules, no machine learning.
   The same rules are written in Python in backend/scoring.py.
   ===================================================================== */

requireLogin();
renderLayout("lawyers", "Module 3 · Lawyer Recommendation");

// The weight of each criterion (they add up to 1.0)
const WEIGHTS = {
  specialization: 0.3,
  location: 0.25,
  experience: 0.2,
  success: 0.25
};

// ---------- The four criterion scores (each 0–100) ----------

// 1. Specialization: 100 if it is the lawyer's main one, 60 if it is another one, else 0.
function scoreSpecialization(lawyer, caseCategory) {
  if (lawyer.specializations[0] === caseCategory) return 100;
  if (lawyer.specializations.includes(caseCategory)) return 60;
  return 0;
}

// 2. Location: 100 same city and area, 80 same city, 50 same state, else 0.
function scoreLocation(lawyer, city, state, area) {
  if (lawyer.city === city) {
    if (area !== "" && lawyer.area.toLowerCase() === area.toLowerCase()) return 100;
    return 80;
  }
  if (lawyer.state === state) return 50;
  return 0;
}

// 3. Experience: 5 points per year, up to 100 at 20 years.  (9 years -> 45)
function scoreExperience(lawyer) {
  const years = Math.min(lawyer.experienceYears, 20);
  return years * 5;
}

// 4. Success Score: taken directly from the (sample) data.
function scoreSuccess(lawyer) {
  return lawyer.successScore;
}

// Calculates all four scores and the final score for one lawyer.
function calculateLawyerScore(lawyer, caseCategory, city, state, area) {
  const specialization = scoreSpecialization(lawyer, caseCategory);
  const location = scoreLocation(lawyer, city, state, area);
  const experience = scoreExperience(lawyer);
  const success = scoreSuccess(lawyer);

  const finalScore =
    WEIGHTS.specialization * specialization +
    WEIGHTS.location * location +
    WEIGHTS.experience * experience +
    WEIGHTS.success * success;

  return {
    specialization: specialization,
    location: location,
    experience: experience,
    success: success,
    finalScore: Math.round(finalScore * 10) / 10 // round to 1 decimal place, e.g. 84.5
  };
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

// ---------- Score every lawyer and show the ranked list ----------
function showRecommendations() {
  const caseCategory = document.getElementById("category").value;
  const city = document.getElementById("city").value;
  const area = document.getElementById("area").value.trim();

  // Find the state of the chosen city (for the "same state" rule).
  const cityInfo = CITIES.find((item) => item.city === city);
  const state = cityInfo.state;

  // Give every lawyer a score…
  const results = [];
  for (const lawyer of LAWYERS) {
    results.push({ lawyer: lawyer, score: calculateLawyerScore(lawyer, caseCategory, city, state, area) });
  }
  // …and sort them from the highest final score to the lowest.
  results.sort((a, b) => b.score.finalScore - a.score.finalScore);

  let place = city;
  if (area !== "") place = area + ", " + city;
  document.getElementById("result-summary").innerHTML =
    `${results.length} sample lawyers ranked for a <strong>${caseCategory}</strong> case near <strong>${escapeHtml(place)}</strong>`;

  let html = "";
  results.forEach(function (result, index) {
    const lawyer = result.lawyer;
    const score = result.score;

    let tags = "";
    lawyer.specializations.forEach(function (specialization, i) {
      if (i === 0) tags += `<span class="badge badge-blue">${specialization} (main)</span>`;
      else tags += `<span class="badge badge-grey">${specialization}</span>`;
    });

    html += `
      <div class="card lawyer-card">
        <div class="lawyer-info">
          <div class="rank">#${index + 1} RECOMMENDATION</div>
          <h2>${lawyer.name} <span class="badge badge-grey">Sample</span></h2>
          <div class="tags">${tags}</div>
          <div class="lawyer-meta">
            <span>📍 ${lawyer.area}, ${lawyer.city}</span>
            <span>💼 ${lawyer.experienceYears} years experience</span>
            <span>⭐ Success Score ${lawyer.successScore}/100</span>
          </div>
          ${scoreRow("Specialization", score.specialization, WEIGHTS.specialization)}
          ${scoreRow("Location", score.location, WEIGHTS.location)}
          ${scoreRow("Experience", score.experience, WEIGHTS.experience)}
          ${scoreRow("Success Score", score.success, WEIGHTS.success)}
        </div>
        <div class="score-circle">
          <strong>${score.finalScore.toFixed(1)}</strong>
          <span>final score</span>
        </div>
      </div>`;
  });
  document.getElementById("lawyer-list").innerHTML = html;
}

// ---------- Fill the dropdowns ----------
for (const category of CASE_CATEGORIES) {
  document.getElementById("category").innerHTML += `<option>${category}</option>`;
}
for (const item of CITIES) {
  document.getElementById("city").innerHTML += `<option value="${item.city}">${item.city}, ${item.state}</option>`;
}

// Update the list straight away whenever the user changes something.
document.getElementById("category").addEventListener("change", showRecommendations);
document.getElementById("city").addEventListener("change", showRecommendations);
document.getElementById("area").addEventListener("input", showRecommendations);

// ---------- When the page opens ----------
showRecommendations();
