/* =====================================================================
   storage.js — saving data in the browser (localStorage)

   localStorage is a small storage area inside the browser.
   - It keeps data even after the page is refreshed or the browser is closed.
   - It can only store TEXT, so we use:
       JSON.stringify(object) -> turns an object/list into text (to save)
       JSON.parse(text)       -> turns the text back into an object/list (to load)
   ===================================================================== */

// All our keys start with "ila_" (Intelligent Legal Assistance) so we can find them later.
const STORAGE_PREFIX = "ila_";

// Loads saved data. If nothing has been saved yet, returns the default (sample) data.
// Example: const cases = loadData("cases", SAMPLE_CASES);
function loadData(key, defaultValue) {
  const savedText = localStorage.getItem(STORAGE_PREFIX + key);
  if (savedText === null) {
    return defaultValue;
  }
  return JSON.parse(savedText);
}

// Saves data. Example: saveData("cases", cases);
function saveData(key, value) {
  localStorage.setItem(STORAGE_PREFIX + key, JSON.stringify(value));
}

// Resets demo data in the backend for the current user.
async function resetDemoData() {
  try {
    await apiFetch("/api/reset", { method: "POST" });
  } catch (err) {
    console.error(err);
  }
  const allKeys = Object.keys(localStorage);
  for (const key of allKeys) {
    if (key.startsWith(STORAGE_PREFIX)) {
      localStorage.removeItem(key);
    }
  }
  window.location.href = "dashboard.html";
}
