# Intelligent Legal Assistance

**AI-Powered Lawyer Recommendation and Document-Based Case Progress Tracking System**
Mini-project [BCS586] — frontend in plain **HTML, CSS and JavaScript**, backend in **Python** with **SQLite**,
and an AI explanation module that uses **RAG** (Sentence Transformers + ChromaDB) with **Gemma 3** running in **Ollama**.

## First-time setup (once per computer)

You need **Python 3.10 or newer** (for example `python3.11`) and **Ollama** (https://ollama.com).

```bash
# 1. Create the Python virtual environment and install the packages
python3.11 -m venv backend/.venv
backend/.venv/bin/pip install -r backend/requirements.txt

# 2. Download the AI model (about 3 GB)
ollama pull gemma3:4b

# 3. Build the legal knowledge base (reads the PDFs in backend/knowledge_base/pdfs/ into ChromaDB)
#    The first run also downloads the small embedding model all-MiniLM-L6-v2 (about 90 MB).
backend/.venv/bin/python backend/knowledge_base.py
```

## How to run

1. Make sure **Ollama** is running (open the Ollama app, or run `ollama serve`).
2. Start the backend from the project folder:
   ```bash
   backend/.venv/bin/python backend/server.py
   ```
3. Open **http://127.0.0.1:8000** in the browser.
4. Log in on the page for your kind of account (all three pages have the same design):

| Account | Login page | Demo login | Opens |
|---|---|---|---|
| **Client** (ordinary user) | http://127.0.0.1:8000/index.html | demo@legal.in / demo1234 (or **Register**) | `dashboard.html` – the four modules |
| **Advocate** (lawyer) | http://127.0.0.1:8000/advocate-login.html | advocate@legal.in / advocate1234 | `advocate.html` |
| **Admin** | http://127.0.0.1:8000/admin-login.html | admin@legal.in / admin1234 | `admin.html` |

The client login page has buttons to the other two login pages.

Opening `index.html` directly (double-click) does **not** work any more: the pages get their data from the backend.

## Folder structure

```
miniproject/
├── frontend/                  ← THE WEBSITE (HTML + CSS + JavaScript)
│   ├── index.html             Client login / Register
│   ├── advocate-login.html    Advocate login (same design as index.html)
│   ├── admin-login.html       Admin login (same design as index.html)
│   ├── dashboard.html         Client dashboard
│   ├── documents.html         Module 1 – Document Upload
│   ├── explanation.html       Module 2 – AI Explanation
│   ├── lawyers.html           Module 3 – Lawyer Recommendation
│   ├── cases.html             Module 4 – Case Tracking
│   ├── advocate.html          Advocate dashboard: profile + consultation requests
│   ├── admin.html             Admin dashboard: totals, accounts, advocate logins, all requests
│   ├── css/style.css          All the design
│   └── js/                    One script per page (advocate.js, admin.js…), plus shared code (common.js, storage.js, data.js)
│
├── backend/                   ← THE SERVER (Python)
│   ├── server.py              Web server: serves the pages and the /api/... routes
│   ├── db.py                  SQLite database: tables, roles, password hashing, sample data and demo accounts
│   ├── pdf_extractor.py       Module 1: reads text from uploaded PDFs (PyMuPDF) and finds key details
│   ├── knowledge_base.py      Module 2: RAG search (Sentence Transformers + ChromaDB)
│   ├── ai_explainer.py        Module 2: builds the prompt and asks Gemma 3 (Ollama) for the answer
│   ├── scoring.py             Module 3: lawyer scoring formula and filters
│   ├── lawyer_data.py         Module 3: the 32 sample lawyers, case categories and Karnataka cities
│   ├── requirements.txt       Python packages
│   └── knowledge_base/pdfs/   The legal PDFs used as the knowledge base (see below)
│
├── README.md                  This file
├── PROJECT_EXPLANATION.md     Simple explanation of the project
└── CODE_WALKTHROUGH.md        Explanation of the files and functions
```

Created on your computer and not stored in git: `backend/.venv/` (packages), `backend/ila.db` (database),
`backend/uploads/` (uploaded PDFs) and `backend/chroma_db/` (the vector database).

## Three kinds of account: client, advocate and admin

Every account has a **role** (the kind of account), stored in the `users` table in SQLite.

| Role | Who | What they can do |
|---|---|---|
| **client** | A person with a legal problem | The four modules. On Lawyer Recommendation, **Request consultation** sends a short message to a lawyer and later shows the lawyer's answer (Accepted / Declined + reply). |
| **advocate** | One of the lawyers in the `lawyers` table | Sees their own profile and Success Score, and the consultation requests sent to them. **Accepts** or **declines** each one with a short reply. |
| **admin** | The person who runs the website | Sees totals (clients, advocates, cases, documents, pending requests) and all accounts. **Creates advocate logins** for lawyers and **deletes** client or advocate accounts. Sees all consultation requests. |

Only clients can register. Advocate accounts are created by the admin, so nobody can pretend to be a lawyer.

### How the login knows the role
1. Each login page sends `{ email, password, role }` to `POST /api/auth/login`.
2. The server checks the password (hashed with PBKDF2) **and** that the account has this role.
   A client who uses the admin page gets: *"This is a client account. Please use the client login page."*
3. The server sends back a **token** (a random string that proves who you are) and the role.
   The browser keeps them in `sessionStorage` and opens that role's first page.
4. **The server checks the role again on every request.** `_require_user(conn, role=...)` in `server.py` answers
   **403 Forbidden** if, for example, a client calls an admin route. So hiding the menu is not the only protection.

Why one `role` column and not three tables? All three log in the same way (email + password + token), so one
`users` table keeps the login code in one place. Only the role decides which pages and routes are allowed.

### Database changes
| Table | Change |
|---|---|
| `users` | New column `role` (`client`, `advocate`, `admin`; old users become `client`) and `lawyer_id` (for an advocate: which lawyer they are). Added with `ALTER TABLE`, so an existing `ila.db` keeps its data. |
| `consultation_requests` | New: `client_id`, `lawyer_id`, `case_category`, `message`, `status` (Pending / Accepted / Declined), `reply`, dates. |

### New API routes
| Route | Who | What it does |
|---|---|---|
| `POST /api/auth/login` | everyone | Now also takes `role` and returns the user's role |
| `GET /api/consultations` | client | The client's own requests |
| `POST /api/consultations` | client | Send a request to a lawyer (one pending request per lawyer) |
| `GET /api/advocate/overview` | advocate | My lawyer profile + requests sent to me |
| `POST /api/advocate/requests/<id>` | advocate | Accept or decline, with a reply |
| `GET /api/admin/overview` | admin | Totals, all accounts, lawyers without an account, all requests |
| `POST /api/admin/advocates` | admin | Create an advocate login for a lawyer |
| `DELETE /api/admin/users/<id>` | admin | Delete a client or advocate (their documents, cases and chats go too). Admins cannot be deleted. |

## Module 2 – how the AI explanation works (RAG)

1. **Classify** – Gemma first decides if the message is a legal question, small talk ("hi", "thanks"),
   or off-topic. Off-topic questions (coding, sports, recipes…) get a polite refusal.
2. **Retrieve** – the question is turned into a vector by **all-MiniLM-L6-v2** and **ChromaDB** returns the closest
   passages from the user's document and from the legal knowledge base. Sections named in the question or the document
   (e.g. "BNS 303(2)") and common topics (e.g. "cheated" → BNS 318) are also looked up directly.
3. **Generate** – the passages are put into the prompt, and **Gemma 3 (4B)** writes a detailed answer in simple
   language. The sources (document pages and law sections) are shown under the answer.

There are no pre-written answers. If Ollama is not running, the page shows an error message.

### Legal knowledge base (`backend/knowledge_base/pdfs/`)

| PDF | Source |
|---|---|
| Bharatiya Nyaya Sanhita, 2023 (BNS) | cdtihyd.gov.in |
| Bharatiya Nagarik Suraksha Sanhita, 2023 (BNSS) | ncrb.mha.gov.in |
| SOP on Registration of FIR and Preliminary Enquiry | bprd.mha.gov.in |
| SOP on Zero FIR and e-FIR | bprd.mha.gov.in |
| D.K. Basu v. State of West Bengal (1996) – rights on arrest | Supreme Court of India |
| Arnesh Kumar v. State of Bihar (2014) – limits on arrest | Supreme Court of India |

Not included: the **Bharatiya Sakshya Adhiniyam, 2023** (the available PDF is a scanned image with no text) and
**Lalita Kumari v. Govt. of U.P.** (the website could not be reached). To add a PDF, put it in the folder, add it to
`KNOWLEDGE_SOURCES` in `knowledge_base.py`, and run `backend/.venv/bin/python backend/knowledge_base.py` again.

## What is real and what is a demo

| Feature | Status |
|---|---|
| Login / Register | Working – passwords are hashed and stored in SQLite |
| Client, advocate and admin logins | Working – three login pages, role checked by the server on every request |
| Consultation requests (client → advocate) | Working – saved in SQLite; the advocate accepts or declines with a reply |
| Admin dashboard | Working – totals, all accounts, create advocate logins, delete accounts |
| Document upload and text extraction | Working – PyMuPDF reads the PDF; key details are found with patterns |
| AI explanation | Working – RAG with ChromaDB + Gemma 3 (4B). A small model: it can make mistakes |
| Lawyer recommendation | Working formula and filters, on **32 sample (fictional)** lawyers in Karnataka |
| AI chat history | Like ChatGPT: a list of past chats, "+ New chat", saved in SQLite; still there after changing page or logging out |
| Lawyers suggested in the AI chat | Working – only for a document brief or a question about lawyers |
| Case tracking | Working, with **manual** updates – no live court tracking |
