# Code Walkthrough

This file explains the code in `frontend/`: the JavaScript basics used, then every file — its **objects**, its **functions**, and **what happens when the user clicks**.

> Reminder: the PDF reading and the AI answers are **sample data**. The lawyer score is a **real calculation** on sample lawyers.

---

## Part A — The JavaScript basics used in this project

You only need these ideas to understand the whole project.

### 1. Objects — the details of one thing
```js
const lawyer = { name: "Adv. Arjun Shetty", city: "Bengaluru", experienceYears: 9, successScore: 76 };
lawyer.name        // "Adv. Arjun Shetty"   (read a property with a dot)
lawyer.status = "Closed";                   // change a property
```

### 2. Arrays — a list of things
```js
const cases = [case1, case2, case3];
cases.length       // how many (3)
cases[0]           // the first one
```

### 3. Functions — a named block of code you can run
```js
function scoreExperience(lawyer) {
  return Math.min(lawyer.experienceYears, 20) * 5;
}
scoreExperience(lawyer)   // run it -> 45
```

### 4. Array methods used
| Method | What it does | Example in the project |
|---|---|---|
| `filter(fn)` | Keeps only matching items | Only this case's updates |
| `find(fn)` | Returns the first matching item | The selected case |
| `sort(fn)` | Puts items in order | Highest score first, oldest update first |
| `push(item)` | Adds to the end | Add a progress update |
| `unshift(item)` | Adds to the start | Add a new document (newest first) |
| `slice(0, 3)` | Copies part of the list | The 3 newest documents |
| `includes(x)` | Is `x` in the list / text? | Is "Criminal" one of the lawyer's specializations? |
| `forEach` / `for…of` | Do something for each item | Build the HTML for each lawyer |

`(a) => a.status !== "Closed"` is an **arrow function** — a short way to write a small function.

### 5. Page (DOM) methods used
| Method | What it does |
|---|---|
| `document.getElementById("id")` | Finds an element on the page |
| `element.innerHTML = "…"` | Replaces what the element shows with new HTML |
| `element.textContent = "…"` | Replaces what the element shows with plain text |
| `input.value` | Reads what the user typed or chose |
| `element.classList.add / remove / toggle("x")` | Adds/removes a CSS class (e.g. hide/show, highlight) |
| `element.addEventListener("click", fn)` | Runs `fn` when the event happens |
| `event.preventDefault()` | Stops a form from reloading the page |

### 6. Other built-in things used
| Thing | What it does |
|---|---|
| `localStorage.setItem / getItem` | Save / load text in the browser (kept after refresh) |
| `sessionStorage` | Same, but cleared when the tab closes (used for the login name) |
| `JSON.stringify / JSON.parse` | Object → text / text → object (needed for localStorage) |
| `setTimeout(fn, 1000)` | Run `fn` after 1 second (used to imitate "AI thinking") |
| `new Date()` | The current date and time |
| `URLSearchParams` | Reads `?case=case-3` from the page address |
| Template strings `` `Hello ${name}` `` | Put values inside text — used to build HTML |

---

## Part B — File by file

### `js/data.js` — all sample data
**Objects / lists:**
| Name | Contains |
|---|---|
| `SAMPLE_CASES` | 4 cases: `{ id, title, category, status, description, location, referenceNumber, court, filedOn }` |
| `SAMPLE_HEARINGS` | 4 hearings: `{ id, caseId, date, place, purpose }` |
| `SAMPLE_UPDATES` | 9 progress updates: `{ id, caseId, date, note }` |
| `CASE_STATUSES` | The 4 statuses |
| `SAMPLE_DOCUMENTS` | 2 documents: `{ id, name, category, sizeBytes, uploadedAt }` |
| `SAMPLE_EXTRACTIONS` | Sample text + details for `"FIR"` and `"Supporting document"` |
| `SUGGESTED_QUESTIONS`, `SAMPLE_ANSWERS`, `GENERAL_FIR_ANSWER`, `SUPPORTING_DOCUMENT_ANSWER` | Module 2's pre-written answers with `keywords` and `sources` |
| (lawyers) | Not here any more: the lawyers, categories and cities are in `backend/lawyer_data.py` |

**Function:** `daysFromNow(days, hour)` — a date N days from today, so sample hearings are always in the future.

`caseId` links hearings and updates to their case (like a foreign key in a database).

---

### `js/storage.js` — saving data
| Function | What it does |
|---|---|
| `loadData(key, defaultValue)` | Reads `localStorage["ila_" + key]`. If nothing is saved yet, returns the sample data. |
| `saveData(key, value)` | `JSON.stringify(value)` and saves it. |
| `resetDemoData()` | Deletes every `ila_` key and reloads, so the sample data comes back. |

```js
function loadData(key, defaultValue) {
  const savedText = localStorage.getItem(STORAGE_PREFIX + key);
  if (savedText === null) {
    return defaultValue;          // first visit: use the sample data
  }
  return JSON.parse(savedText);   // later visits: use what was saved
}
```

---

### `js/common.js` — shared by every page
| Function | What it does |
|---|---|
| `getUserName()` | The logged-in name from sessionStorage (`""` if none) |
| `requireLogin()` | If nobody is logged in → go to `index.html` |
| `logout()` | Forgets the name → go to `index.html` |
| `renderLayout(activePage, pageTitle)` | Builds the sidebar, top bar and footer HTML. The sidebar comes from the `MENU_ITEMS` list, and the item whose `page` equals `activePage` gets the `active` class (highlighted). |
| `toggleMenu()` | On phones, shows/hides the sidebar by toggling the `open` class |
| `escapeHtml(text)` | Makes typed text safe for `innerHTML` (`<` becomes `&lt;`), so a user can't inject HTML |
| `createId(prefix)` | Unique id such as `"upd-1764231234567"` (uses the current time) |
| `formatDate`, `formatDateTime` | `"26 Nov 2026"`, `"26 Nov 2026, 10:00 am"` |
| `isUpcoming(date)` | `true` if the date is today or later |
| `daysUntil(date)` | `"Today"`, `"Tomorrow"`, `"In 5 days"` |
| `formatFileSize(bytes)` | `"470.8 KB"` |
| `statusBadge(status)` | Coloured label HTML for a case status |
| `showToast(message)` | Small message in the corner for 3 seconds |

---

### `index.html` + `js/login.js` — demo login
| Variable / function | What it does |
|---|---|
| `formMode` | `"login"` or `"register"` — which tab is showing |
| `showLoginForm()` / `showRegisterForm()` | Switch tabs: highlight the tab, show/hide the Name field, change the button text |
| `handleLogin(event)` | Checks the fields, then saves the name in sessionStorage and opens the dashboard |

**When the user clicks Login:** `preventDefault()` stops the reload → empty name/email/password show an error → the name is saved (`email.split("@")[0]` for login, the typed name for register) → `dashboard.html` opens. **The password is never checked or stored.**

---

### `dashboard.html` + `js/dashboard.js`
No functions — the code runs top to bottom once:
1. `requireLogin()` and `renderLayout("dashboard", "Dashboard")`.
2. Load `cases`, `hearings`, `documents`.
3. Fill the 4 numbers. Active cases = `cases.filter((c) => c.status !== "Closed").length`.
4. Build one row per case with `statusBadge()`. Each row links to `cases.html?case=<id>`.
5. Next hearing = future hearings (`filter` + `isUpcoming`) sorted soonest first → `[0]`.
6. Recent documents = copy, sort newest first, `slice(0, 3)`.

---

### `documents.html` + `js/documents.js` — Module 1
| Variable | Meaning |
|---|---|
| `documents` | List of uploaded documents (loaded from storage) |
| `chosenFile` | The file picked but not uploaded yet (`null` if none) |
| `selectedDocumentId` | The document whose details are shown |

| Function | What it does |
|---|---|
| `openFilePicker()` | Clicks the hidden `<input type="file">` |
| `validatePdf(file)` | Returns an error if not a PDF or bigger than 10 MB, else `""` |
| `handleFile(file)` | Validates, then shows the chosen file and enables the Upload button |
| `clearChosenFile()` | Goes back to the drop box |
| `uploadDocument()` | Creates `{ id, name, category, sizeBytes, uploadedAt }`, `unshift`s it, saves, shows it |
| `renderDocumentList()` | Draws the list of document names (selected one highlighted) |
| `showDocument(id)` | Shows "Extracting…", then after 1 second shows `SAMPLE_EXTRACTIONS[doc.category]` as a table + text |

**Drag and drop:** three listeners on the drop box — `dragover` (allow drop, highlight), `dragleave` (remove highlight), `drop` (`event.dataTransfer.files[0]` → `handleFile`).

**Example:** choose "FIR", drop `My_FIR.pdf`, click Upload → it appears in the list and the FIR details are shown. Dropping a `.png` shows "Only PDF files can be uploaded."

---

### `explanation.html` + `js/explanation.js` — Module 2
| Variable | Meaning |
|---|---|
| `messages` | The conversation: `[{ role: "user" or "assistant", text, sources }]` (not saved) |
| `isWaiting` | `true` while the answer is "being prepared" |

| Function | What it does |
|---|---|
| `getSelectedDocument()` | The document chosen in the dropdown |
| `changeDocument()` | New document → empty conversation |
| `getSampleAnswer(question, doc)` | Supporting document → fixed answer. FIR → first answer whose keyword is in the question, else the general answer. |
| `askQuestion(question)` | Adds the question, waits 1 second (`setTimeout`), adds the answer |
| `renderMessages()` | Draws suggestions (if empty), every bubble with its Sources, and the "Preparing…" spinner |

```js
for (const answer of SAMPLE_ANSWERS) {
  for (const keyword of answer.keywords) {
    if (lowerQuestion.includes(keyword)) {
      return answer;      // first match wins
    }
  }
}
return GENERAL_FIR_ANSWER;
```
Keywords: `section/law/bns` → legal sections · `who/people/accused/witness` → people · `next/should/step` → next steps.

**Example:** "What legal sections are mentioned?" → BNS 303(2) and BNS 115(2) explained, with *Sources: page 1 Acts & Sections, page 3 Details of incident*.

---

### `lawyers.html` + `js/lawyers.js` — Module 3
The page does **not** score lawyers itself. It asks the server, so the rules are written only once (`backend/scoring.py`).

| Function | What it does |
|---|---|
| `initLawyers()` | Gets the dropdown lists from `GET /api/lawyers/options`; reads `?category=&city=&area=` from the link (used by the AI chat) |
| `fillAreas(selectedArea)` | Fills the area dropdown with the areas of the chosen city only |
| `showRecommendations()` | Sends category, city, area, minimum experience and "only matching" to `GET /api/lawyers/recommend`, then draws the cards (or a "no lawyers match" message) |
| `scoreRow(name, score, weight)` | HTML for one bar: `score × weight = points` |

`requestNumber` makes sure an old, slow answer never replaces a newer one when the user changes filters quickly.

### `backend/lawyer_data.py` and `backend/scoring.py` — Module 3 on the server
| Name | What it is |
|---|---|
| `LAWYERS` | 32 fictional Karnataka lawyers: `(id, name, specializations, city, area, years, success score)`. `db.py` copies them into SQLite at every start |
| `CASE_CATEGORIES`, `CITIES`, `NEARBY_CITIES`, `CITY_ALIASES` | Branches of law, cities with their areas, which cities are close, other spellings ("banglore") |
| `score_specialization / score_location / score_experience / score_success` | The four rules (0–100 each) |
| `calculate_lawyer_score(...)` | Applies the weights; rounds to 1 decimal |
| `recommend(lawyers, category, city, area, min_experience, only_matching, limit)` | Applies the filters, scores every lawyer, sorts best first |

### Chat history (Module 2), like ChatGPT
| Where | What it does |
|---|---|
| `db.py` table `conversations` | One row per chat: user, document (`""` = general question), title (first question), last used time |
| `db.py` table `chat_messages` | One row per message: chat id, role, text, sources, lawyers. Deleting a chat deletes its messages (`ON DELETE CASCADE`) |
| `db.py` `create_chat_messages_table()` | Creates the table; moves chats from the older "one chat per document" version into conversations |
| `POST /api/explain` | Takes `conversationId`; `""` creates a new chat from the first question. Saves the question and answer (errors are not saved) |
| `GET /api/conversations` | The history list, most recently used first |
| `GET /api/conversations/<id>` / `DELETE /api/conversations/<id>` | Open / delete one chat (only your own) |
| `explanation.js` `loadChatList()`, `openChat()`, `newChat()`, `deleteChat()` | The list on the left and its buttons. The last open chat id is kept in `localStorage` so it reopens |
| `server.py` `end_headers()` | Sends `Cache-Control: no-cache`, so the browser never keeps using an old copy of a page or script |

### `backend/ai_explainer.py` — lawyer suggestions in the chat
| Function | What it does |
|---|---|
| `should_suggest_lawyers(question, document)` | `"asked"` if the question mentions a lawyer/advocate, `"brief"` if it asks to explain the document, else `None` |
| `find_case_category(question, document)` | A category named in the question wins; otherwise Gemma picks one (one-word answer) |
| `find_location(text)` | Finds an area or city (also old spellings like Bangalore, Mysore) |
| `suggest_lawyers(...)` | Runs `scoring.recommend(..., only_matching=True, limit=3)` |

---|---|
| `scoreSpecialization(lawyer, category)` | `specializations[0]` matches → 100 · in the list → 60 · else 0 |
| `scoreLocation(lawyer, city, state, area)` | Same city & area → 100 · same city → 80 · same state → 50 · else 0 |
| `scoreExperience(lawyer)` | `Math.min(years, 20) * 5` |
| `scoreSuccess(lawyer)` | `lawyer.successScore` |
| `calculateLawyerScore(...)` | Runs the four and applies the formula; rounds to 1 decimal |
| `scoreRow(name, score, weight)` | HTML for one bar: `score × weight = points` |
| `showRecommendations()` | Reads the 3 inputs, scores every lawyer, sorts highest first, draws the cards |

```js
const finalScore =
  WEIGHTS.specialization * specialization +
  WEIGHTS.location * location +
  WEIGHTS.experience * experience +
  WEIGHTS.success * success;
```

`results.sort((a, b) => b.score.finalScore - a.score.finalScore)` — `b − a` puts the **highest** first.
The three inputs have `change`/`input` listeners, so the list updates as soon as the user changes anything.

**Example:** Criminal, Bengaluru, Jayanagar → Kiran Hegde 84.5, Arjun Shetty 83.0, Farah Siddiqui 65.3 … (same as `python3 backend/scoring.py`).

---

### `cases.html` + `js/cases.js` — Module 4
| Variable | Meaning |
|---|---|
| `cases`, `hearings`, `updates` | Loaded from storage |
| `selectedCaseId` | From the address (`cases.html?case=case-3`) or the first case |

| Function | What it does |
|---|---|
| `renderCaseList()` | Left list of cases with status badges |
| `selectCase(id)` | Changes the selected case and redraws |
| `renderCaseInfo(case)` | Title, status, description, category, reference, court, location, filed date |
| `renderHearings()` | This case's future hearings, soonest first, with a calendar-style date box |
| `renderUpdates()` | This case's updates, **oldest first**, as a timeline |
| `handleAddUpdate(event)` | Validates the note → `push`es the update → changes the case status → adds a hearing if a date was given → saves all → clears the form → redraws |
| `renderPage()` | Calls all the render functions and fills the status dropdown |

**Example:** on "Boundary wall dispute", write "Court commissioner appointed", choose "Awaiting documents", pick a date → the update appears at the bottom of the timeline, the status badge changes (also on the Dashboard), and the new hearing appears under "Upcoming hearings".

---

### `css/style.css`
One file, in 10 numbered sections (colours → layout → reusable pieces → each page → mobile). Colours are CSS variables at the top (`--navy`, `--blue`, `--gold`…), so changing one value changes it everywhere. Section 10 (`@media (max-width: 900px)`) makes the layout one column and hides the sidebar behind the **☰ Menu** button on phones.

---

## Part C — Questions your guide might ask

**Is the AI real?** Not yet. PDF details and answers are sample data, clearly marked in the app. The backend will use PyMuPDF, Sentence Transformers, ChromaDB and Gemma (Ollama).

**Is the lawyer score real?** Yes, the formula is calculated live on the server — on fictional sample lawyers and sample success scores.

**Does the AI choose the lawyers?** No. The AI only decides the type of case. The ranking is the same transparent score as Module 3, so it can never invent a lawyer.

**Where is the data stored?** In the browser's localStorage (keys start with `ila_`). The login name is in sessionStorage.

**Why plain HTML/CSS/JS?** Simple, no installation, and easy to connect later to a Python Flask backend using `fetch()`.

**What does `escapeHtml` do?** It stops text typed by the user from being treated as HTML code when we put it on the page with `innerHTML`.
