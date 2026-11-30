# Intelligent Legal Assistance — Project Explanation

**Full title:** Intelligent Legal Assistance: AI-Powered Lawyer Recommendation and Document-Based Case Progress Tracking System

This file explains the project in simple language. For a file-by-file, line-by-line tour of the code, read **CODE_WALKTHROUGH.md**.

---

## 1. What the project does

Many people find legal matters confusing. They receive an FIR or a court notice and don't understand it, they don't know which lawyer to approach, and they lose track of hearing dates.

This application brings four tools together in one place:

1. **Document Upload**: keep your FIR and supporting documents together and see the important details in them.
2. **AI Explanation**: ask questions about a document and get answers in simple language, with the source shown.
3. **Lawyer Recommendation**: see lawyers ranked by how well they suit your case, using a clear scoring formula.
4. **Case Tracking**: see each case's status and upcoming hearings, and record progress updates.

A **Dashboard** gives a short overview of all four, and a **demo Login/Register** screen comes before everything else.

### What is real and what is simulated (current stage)

This is the **frontend only**. No backend has been built yet.

| Part | Status now |
|---|---|
| Pages, navigation, forms, buttons | **Working** in the browser |
| Saving data (cases, updates, documents) | **Working**, but only in this browser (localStorage). There is no database yet. |
| Login / Register | **Demo only.** No account is created and no password is checked or saved. |
| Reading text from the PDF | **Simulated.** The uploaded PDF is *not* read. Sample text and details are shown. |
| AI Explanation | **Simulated.** No AI model is used. Answers are pre-written and picked by keywords. |
| Lawyer recommendation score | **Working.** The real formula is calculated, but on **sample** lawyers and **sample** success scores. |
| Case tracking | **Working.** Updates are typed in by the user. There is **no** live court tracking. |

---

## 2. The four modules

### Module 1: Document Upload
**Purpose:** let users upload their legal documents.

- Choose the **type**: *FIR* or *Supporting document* (bill, certificate, statement…).
- Upload a **PDF**, either by drag-and-drop or with "Browse files". Other file types are rejected with a clear message.
- The **names of all uploaded documents** are listed.
- Selecting a document shows its **important details** (FIR number, date, place, legal sections, people, evidence…) and the **extracted text**.
- *Right now the details are sample data.* Later, the backend will read the real text with **PyMuPDF**.

### Module 2: AI Explanation
**Purpose:** help users understand their documents in simple language.

- Choose one of your uploaded documents.
- Ask a question, or tap a suggested one ("What legal sections are mentioned?").
- The answer appears in simple language, with **Sources** underneath: which document, which page and which part the answer is based on.
- A notice makes clear this is a **demonstration**: the answers are pre-written until the backend is connected.
- Later: **Sentence Transformers + ChromaDB** will find the relevant parts of the document, and **Gemma (running in Ollama)** will write the answer.

### Module 3: Lawyer Recommendation
**Purpose:** recommend suitable lawyers for the user's case.

- The user chooses a **case category** (Criminal, Cyber crime, Civil, Property, Consumer, Family), a **preferred city**, and optionally an **area**.
- Every sample lawyer shows their **name, specializations, location, years of experience and Success Score**.
- Each lawyer gets four scores from 0 to 100 and a **final recommendation score**:

```
Final Score = (0.3 × Specialization) + (0.25 × Location) + (0.2 × Experience) + (0.25 × Success Score)
```

| Criterion | Weight | How it is scored (0–100) |
|---|---|---|
| **Specialization** | 30% | How closely the lawyer's specialization matches the case category. Main specialization = 100, another specialization = 60, not handled = 0. |
| **Location** | 25% | How closely the lawyer's location matches the preferred location. Same city and area = 100, same city = 80, same state = 50, other state = 0. |
| **Experience** | 20% | 5 points per year of practice, up to 100 at 20 years or more. |
| **Success Score** | 25% | An indicative score based on the lawyer's recorded track record in relevant cases (sample data). |

- Lawyers are listed from highest to lowest final score. Each card shows a table with all four scores, their weights, and the points each one adds.
- **Important:** the Success Score is only an indicative track-record measure. It **does not guarantee** a successful outcome. All lawyers and scores are **fictional sample data**.
- There is no machine learning. The rules are written in TypeScript for the frontend and **in Python** (`backend/scoring.py`) for the future backend. Both give the same results.

**Worked example:** a *Criminal* case, preferred location *Jayanagar, Bengaluru*:

| Lawyer | Spec. | Loc. | Exp. | Success | Final |
|---|---|---|---|---|---|
| Adv. Kiran Hegde (Mysuru, 22 yrs) | 100 | 50 | 100 | 88 | **84.5** |
| Adv. Arjun Shetty (Jayanagar, 9 yrs) | 100 | 100 | 45 | 76 | **83.0** |
| Adv. Farah Siddiqui (Koramangala, 7 yrs) | 60 | 80 | 35 | 81 | **65.3** |

Kiran Hegde: 0.3×100 + 0.25×50 + 0.2×100 + 0.25×88 = 30 + 12.5 + 20 + 22 = **84.5**

### Module 4: Case Tracking
**Purpose:** let users follow the progress of their cases.

- A list of the user's cases with each one's **current status** (*In progress*, *Hearing scheduled*, *Awaiting documents*, *Closed*).
- Selecting a case shows its **information**: category, reference number, court or police station, location and filing date.
- **Upcoming hearing dates** for that case, soonest first.
- **Progress updates** in chronological order (oldest first).
- An **"Add a progress update"** form: describe what happened, optionally change the status, and optionally add the next hearing date.
- **Updates are manual.** There is no live court tracking and no connection to court websites.

---

## 3. How the modules work together

```
            Login (demo)
                 │
             Dashboard ──── total cases · status of each case · next hearing · recent documents · links
     ┌───────────┼──────────────────┬────────────────────┐
     ▼           ▼                  ▼                    ▼
 Module 1     Module 2          Module 3             Module 4
 Document  →  AI Explanation    Lawyer               Case Tracking
 Upload       (asks about the   Recommendation       (status, hearings,
              uploaded docs)                          progress updates)
```

- **Module 1 → Module 2:** documents uploaded in Module 1 appear in Module 2's "Document" list. The answers name that document in their sources.
- **Module 4 → Dashboard:** the case count, each case's status and the next hearing on the Dashboard all come from Module 4's data. Adding an update with a new hearing date changes the Dashboard straight away.
- **Module 1 → Dashboard:** "Recently uploaded documents" shows the newest uploads.
- **Module 3** uses the same case categories as Module 4 (Criminal, Property, …), so a user can look up lawyers for the type of case they are tracking.

All of this shared data is kept in one place in the code, the **data store** (`src/context/AppDataContext.tsx`), so every page always shows the same up-to-date information.

---

## 4. Technology stack

### Frontend (what is built now)

| Technology | Purpose |
|---|---|
| **React 19** | Builds the screens from small reusable pieces called *components*. |
| **TypeScript** | JavaScript with *types*. It describes the shape of our data, such as what fields a lawyer has, and catches mistakes before running. |
| **Vite** | Runs the app during development and builds it for deployment. |
| **Tailwind CSS** | Styling with small class names (`rounded-lg p-4`) directly on elements. |
| **React Router** | Shows a different page for each address (`/documents`, `/lawyers`, …). |
| **Lucide React** | Icons. |

No other libraries are used.

### Backend (planned, from the approved synopsis)

| Technology | Will be used for |
|---|---|
| **Python** | Backend language |
| **SQLite** | Database for users, cases, hearings, updates, documents and lawyers |
| **PyMuPDF** | Reading the text from uploaded PDFs (Module 1) |
| **Sentence Transformers** | Turning document text into vectors so similar meaning can be found (Module 2) |
| **ChromaDB** | Storing those vectors and finding the parts relevant to a question (Module 2) |
| **Ollama + Gemma** | Running the Gemma language model locally to write the simple-language explanation (Module 2) |
| `backend/scoring.py` | The lawyer scoring rules in Python (Module 3). **Already written and tested.** |

> **Note on Streamlit:** the synopsis lists Streamlit for the user interface. This project uses a **React** frontend instead, which gives more control over layout and works well on mobile. The Python tools above are still planned for the backend, and the scoring rules already exist in Python. Please discuss this change with your project guide.

---

## 5. Folder structure

```
miniproject/
├── backend/
│   └── scoring.py              Module 3 scoring rules in Python (run: python3 backend/scoring.py)
├── index.html                  The single HTML page that React fills in
├── package.json                Scripts (dev, build, lint) and the list of libraries
└── src/
    ├── main.tsx                Starting point: puts <App /> on the page
    ├── App.tsx                 The list of pages (routes)
    ├── index.css               Colours and fonts
    ├── types/index.ts          The shape of all our data (LegalCase, Lawyer, …)
    ├── data/                   SAMPLE DATA, kept separate from the screens
    │   ├── mockCases.ts           cases, hearings, progress updates
    │   ├── mockDocuments.ts       uploaded documents + sample extracted text/details
    │   ├── mockExplanations.ts    suggested questions + pre-written answers
    │   └── mockLawyers.ts         sample lawyers, case categories, cities
    ├── services/               Functions the pages call. Later they will call the Python backend.
    │   ├── documentService.ts     check a PDF, create a document record, (simulated) extraction
    │   ├── explanationService.ts  (simulated) AI answer
    │   ├── lawyerScoring.ts       the recommendation formula
    │   ├── storage.ts             read/write localStorage
    │   └── delay.ts               pause, to imitate a server
    ├── context/
    │   ├── AppDataContext.tsx     the shared data store + login/logout
    │   └── ToastContext.tsx       small "Saved" messages
    ├── hooks/usePersistentState.ts   useState that also saves to localStorage
    ├── utils/                  date and formatting helpers
    ├── components/
    │   ├── ui/                 Button, Card, Badge, Field, Notice, PageHeader, StatusBadge
    │   ├── layout/             Sidebar, top bar, page frame, menu items
    │   ├── dashboard/          Quick links to the four modules
    │   ├── documents/          Module 1 pieces
    │   ├── explanation/        Module 2 chat bubble
    │   ├── lawyers/            Module 3 lawyer card + scoring explanation
    │   └── cases/              Module 4 case info, hearings, updates, add-update form
    └── pages/                  One file per screen
        ├── LoginPage.tsx
        ├── DashboardPage.tsx
        ├── DocumentUploadPage.tsx         Module 1
        ├── AIExplanationPage.tsx          Module 2
        ├── LawyerRecommendationPage.tsx   Module 3
        └── CaseTrackingPage.tsx           Module 4
```

---

## 6. Key ideas in the code (short version)

- **Components** are functions that return what to show on screen. Big screens are built from small components.
- **State** (`useState`) is data a component remembers, like the text typed in a box. Changing it re-draws the screen.
- **Props** pass data from a parent component to a child component.
- **The data store** (`AppDataContext`) holds the shared data. Any page reads it with `useAppData()`.
- **localStorage** is storage inside the browser. Cases, hearings, updates and documents are saved there, so they survive a refresh. "Reset demo data" (bottom of every page) brings back the sample data.
- **Routing** maps addresses to pages: `/` Dashboard, `/documents`, `/explanation`, `/lawyers`, `/cases`, `/login`.

---

## 7. How the backend will be connected later

The pages never use sample data directly for the "smart" features. They call functions in `src/services/`. To connect the Python backend, only the inside of those functions has to change:

| Frontend function (today) | Future backend endpoint |
|---|---|
| `extractDocument()` returns sample details | `POST /documents`: save the PDF, read it with PyMuPDF, return text and details |
| `getExplanation()` returns a pre-written answer | `POST /explain`: ChromaDB search + Gemma answer, with sources |
| `calculateLawyerScore()` in TypeScript | `GET /lawyers/recommend?category=…&city=…`, using `backend/scoring.py` and lawyers from SQLite |
| cases / hearings / updates in localStorage | `GET /cases`, `POST /cases/{id}/updates` in SQLite |
| demo `login()` | `POST /login`, `POST /register` with real password checking |

The data shapes in `src/types/index.ts` tell the backend exactly what to return.

---

## 8. Running the project

```bash
npm install                 # first time only
npm run dev                 # open http://localhost:5173
npm run build               # check for errors and build
python3 backend/scoring.py  # see the Python scoring example
```

Log in with any email and any password. It is a demo login.
