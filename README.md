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
4. Log in with the demo account **demo@legal.in / demo1234**, or register a new account.

Opening `index.html` directly (double-click) does **not** work any more: the pages get their data from the backend.

## Folder structure

```
miniproject/
├── frontend/                  ← THE WEBSITE (HTML + CSS + JavaScript)
│   ├── index.html             Login / Register
│   ├── dashboard.html         Dashboard
│   ├── documents.html         Module 1 – Document Upload
│   ├── explanation.html       Module 2 – AI Explanation
│   ├── lawyers.html           Module 3 – Lawyer Recommendation
│   ├── cases.html             Module 4 – Case Tracking
│   ├── css/style.css          All the design
│   └── js/                    One script per page, plus shared code (common.js, storage.js, data.js)
│
├── backend/                   ← THE SERVER (Python)
│   ├── server.py              Web server: serves the pages and the /api/... routes
│   ├── db.py                  SQLite database: tables, password hashing, sample data
│   ├── pdf_extractor.py       Module 1: reads text from uploaded PDFs (PyMuPDF) and finds key details
│   ├── knowledge_base.py      Module 2: RAG search (Sentence Transformers + ChromaDB)
│   ├── ai_explainer.py        Module 2: builds the prompt and asks Gemma 3 (Ollama) for the answer
│   ├── scoring.py             Module 3: lawyer scoring formula
│   ├── requirements.txt       Python packages
│   └── knowledge_base/pdfs/   The legal PDFs used as the knowledge base (see below)
│
├── README.md                  This file
├── PROJECT_EXPLANATION.md     Simple explanation of the project
└── CODE_WALKTHROUGH.md        Explanation of the files and functions
```

Created on your computer and not stored in git: `backend/.venv/` (packages), `backend/ila.db` (database),
`backend/uploads/` (uploaded PDFs) and `backend/chroma_db/` (the vector database).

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
| Document upload and text extraction | Working – PyMuPDF reads the PDF; key details are found with patterns |
| AI explanation | Working – RAG with ChromaDB + Gemma 3 (4B). A small model: it can make mistakes |
| Lawyer recommendation | Working formula, on **sample (fictional)** lawyers |
| Case tracking | Working, with **manual** updates – no live court tracking |
