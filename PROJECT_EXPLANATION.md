# Project Explanation — Intelligent Legal Assistance

## 1. What the project does (in simple words)

Ordinary people find FIRs and legal documents hard to understand, don't know which lawyer to approach, and lose track of hearing dates. This website puts four tools in one place:

| Module | What the user can do |
|---|---|
| **1. Document Upload** | Upload an FIR or a supporting document (PDF) and see the important details in it |
| **2. AI Explanation** | Ask questions about a document and get simple answers, with the page and section they came from |
| **3. Lawyer Recommendation** | See lawyers ranked by how well they suit the case, using a clear score |
| **4. Case Tracking** | See each case's status and upcoming hearings, and add progress updates |

A **Dashboard** shows a summary of all four, and a **Login/Register** page comes first.

## 2. Technology used

### Frontend (built now)
| Technology | Used for |
|---|---|
| **HTML** | The structure of each page (headings, forms, buttons, boxes) |
| **CSS** | The design (colours, layout, spacing, mobile view) — all in `css/style.css` |
| **JavaScript** | The actions (clicks, forms, calculations, showing data) — one file per page |
| **localStorage** | Browser storage that keeps data after a refresh |

No frameworks, no libraries, no installation.

### Backend (planned, from the synopsis)
| Technology | Will be used for |
|---|---|
| **Python + Flask** | Backend server that the web pages will talk to |
| **SQLite** | Database for users, cases, hearings, updates, lawyers |
| **PyMuPDF** | Reading the text from uploaded PDFs |
| **Sentence Transformers + ChromaDB** | Finding the parts of a document that answer a question |
| **Ollama + Gemma** | Writing the simple-language answer |

`backend/scoring.py` already contains the lawyer scoring rules in Python.

## 3. What is real and what is a demo

| Part | Status now |
|---|---|
| All pages, menu, forms, buttons | **Working** |
| Saving cases, updates, documents | **Working**, in this browser only (localStorage) |
| Lawyer recommendation score | **Working** — the real formula, on **sample** lawyers |
| Login / Register | **Demo** — no account is created, the password is not checked or saved |
| Reading the PDF | **Sample data** — the PDF is not read yet |
| AI answers | **Pre-written** — chosen by keywords in the question |
| Case tracking | **Manual** — no connection to court websites |

The pages show these demo notices to the user too.

## 4. The four modules

### Module 1 – Document Upload (`documents.html`)
- Choose **FIR** or **Supporting document**, then drag a PDF into the box or click **Browse files**.
- Only PDFs up to 10 MB are accepted; anything else shows an error.
- After **Upload**, the document name appears in the list and its **important details** (FIR number, date, place, legal sections, people, evidence…) and **extracted text** are shown.

### Module 2 – AI Explanation (`explanation.html`)
- Choose an uploaded document, then type a question or click a suggested one.
- The answer appears in a chat bubble with a **Sources** list (document, page, section).
- **Chat history, like ChatGPT.** On the left is a list of all your past chats (title = first question, plus the
  document and the time). **+ New chat** starts a new one. Choosing another document inside a saved chat starts a new chat about
  that document (the old one stays in the list), so one chat is always about one document.
  Chats are saved in the database (tables `conversations` and `chat_messages`), so they are still there after going to
  another page, logging out or closing the browser. Coming back to the page opens the last chat again.
  **Delete chat** (click twice) deletes one chat. Deleting a document deletes its chats.
- **Suggested lawyers** (top 3) appear under the answer only in two cases: when you ask for the brief of a
  document ("Explain this document"), or when you ask about a lawyer ("which lawyer is best for criminal near Bangalore").
  Other answers do not show lawyers, so the chat does not become an advert.
  - The **case type** comes from the question (e.g. "criminal"); if it is not there, Gemma picks it from the document.
  - The **city and area** come from the question or the document (e.g. "Jayanagar Police Station" → Jayanagar, Bengaluru).
  - The lawyers are ranked by the **same score** as Module 3. The AI never makes up a lawyer's name.

### Module 3 – Lawyer Recommendation (`lawyers.html`)
- Choose a **case category** (10 branches of law), a **city** (8 Karnataka cities) and, optionally, an **area** of that city.
- **Filters:** minimum experience (5+, 10+, 15+, 20+ years) and "only lawyers who handle this case category".
  "Reset filters" sets them back. If nothing matches, the page says so.
- The list updates immediately. All lawyers are fictional and, for now, only in Karnataka.
- Each lawyer shows name, specializations, location, experience, Success Score, four score bars and the **final score**.

```
Final Score = 0.3 × Specialization + 0.25 × Location + 0.2 × Experience + 0.25 × Success Score
```

| Criterion | Weight | Score (0–100) |
|---|---|---|
| Specialization | 30% | Main specialization = 100, other specialization = 60, not handled = 0 |
| Location | 25% | Same city and area = 100, same city = 80, nearby city = 50, rest of Karnataka = 20, other = 0 |
| Experience | 20% | 5 points per year, maximum 100 (20 years or more) |
| Success Score | 25% | Indicative track-record score from the data (sample) |

"Nearby city" means about 2–3 hours by road (e.g. Mysuru for Bengaluru). This stops a lawyer 500 km away
from scoring the same as one next door, now that every lawyer is in the same state.

**Example** — Criminal case, Jayanagar, Bengaluru → Adv. Kiran Hegde (Mysuru, a nearby city):
0.3×100 + 0.25×50 + 0.2×100 + 0.25×88 = 30 + 12.5 + 20 + 22 = **84.5**

The Success Score is only an indicative measure and does **not** guarantee a successful outcome. All lawyers are fictional.

### Module 4 – Case Tracking (`cases.html`)
- Choose a case on the left. The right side shows its details and status, upcoming hearings, and progress updates (oldest first).
- **Add a progress update**: write what happened, optionally change the status, optionally add the next hearing date and place.

## 5. How the modules work together

```
 index.html (login)
        │
 dashboard.html ── total cases · each case's status · next hearing · recent documents · module links
        │
   ┌────┴─────────────┬────────────────────┬─────────────────┐
 Module 1          Module 2             Module 3          Module 4
 documents.html →  explanation.html     lawyers.html      cases.html
 (uploads)         (asks about those                      (status, hearings,
                    uploaded documents)                    updates)
```

- Documents uploaded in **Module 1** appear in the **Module 2** dropdown and on the **Dashboard**.
- Status changes and hearings added in **Module 4** appear on the **Dashboard** straight away.
- They share data through **localStorage** (see `js/storage.js`).

## 6. How the pages are built (the basic idea)

Every page has the same three parts:

```html
<aside id="sidebar"></aside>     ← empty; JavaScript fills in the menu
<header id="topbar"></header>    ← empty; JavaScript fills in the title, user name, Log out
<main> … page content … </main>
<footer id="footer"></footer>    ← empty; JavaScript fills in the footer
```

and loads four scripts in this order:

```html
<script src="js/data.js"></script>      sample data
<script src="js/storage.js"></script>   save / load
<script src="js/common.js"></script>    shared functions (login check, sidebar…)
<script src="js/lawyers.js"></script>   this page's own code
```

The page's own JavaScript then:
1. checks the user is logged in (`requireLogin()`),
2. draws the sidebar and top bar (`renderLayout()`),
3. loads the data (`loadData()`),
4. builds HTML from that data and puts it on the page (`innerHTML`),
5. listens for clicks and form submits (`addEventListener`).

## 7. How the backend will be connected later

Only the JavaScript files change. For example, in `lawyers.js`, instead of using `LAWYERS` from `data.js`:

```js
fetch("http://localhost:5000/api/lawyers?category=Criminal&city=Bengaluru")
  .then((response) => response.json())
  .then((lawyers) => { /* show them */ });
```

| Today (frontend) | Future Flask endpoint |
|---|---|
| `SAMPLE_EXTRACTIONS` | `POST /api/documents` (PyMuPDF reads the PDF) |
| `getSampleAnswer()` | `POST /api/explain` (ChromaDB + Gemma) |
| scoring in `lawyers.js` | `GET /api/lawyers/recommend` (uses `backend/scoring.py`) |
| cases/updates in localStorage | `GET /api/cases`, `POST /api/cases/<id>/updates` (SQLite) |
| demo login | `POST /api/login`, `POST /api/register` |
