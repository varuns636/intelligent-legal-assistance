# Intelligent Legal Assistance

**AI-Powered Lawyer Recommendation and Document-Based Case Progress Tracking System**
Mini-project [BCS586] — frontend built with plain **HTML, CSS and JavaScript**.

## How to run

No installation needed.

1. Open the `frontend` folder.
2. Double-click **`index.html`** (it opens in Chrome / Edge).
3. Log in with **any email and any password** (demo login).

Optional (VS Code): right-click `index.html` → **Open with Live Server**.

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
│   └── js/
│       ├── data.js            Sample data (cases, documents, lawyers, answers)
│       ├── storage.js         Save / load data in the browser (localStorage)
│       ├── common.js          Shared code: login check, sidebar, helpers
│       ├── login.js           Code for index.html
│       ├── dashboard.js       Code for dashboard.html
│       ├── documents.js       Code for documents.html   (Module 1)
│       ├── explanation.js     Code for explanation.html (Module 2)
│       ├── lawyers.js         Code for lawyers.html     (Module 3)
│       └── cases.js           Code for cases.html       (Module 4)
│
├── backend/
│   └── scoring.py             Lawyer scoring rules in Python (for the future Flask backend)
│
├── old-react-version/         Earlier React version (not used any more, kept for reference)
│
├── Mini_Project_Synopsis_Intelligent_Legal_Assistance.docx            Original synopsis
├── Mini_Project_Synopsis_Intelligent_Legal_Assistance_HTML_CSS_JS.docx Updated synopsis
├── README.md                  This file
├── PROJECT_EXPLANATION.md     Simple explanation of the project
└── CODE_WALKTHROUGH.md        Explanation of every file and function
```

## What is real and what is a demo

| Feature | Status |
|---|---|
| Pages, menu, forms, buttons | Working |
| Saving cases, updates, documents | Working (in the browser's localStorage) |
| Lawyer score formula | Working (on sample lawyers) |
| Login / Register | Demo only — no password check |
| Reading PDF text | Sample data (PyMuPDF in the backend later) |
| AI answers | Pre-written answers (Gemma via Ollama in the backend later) |
| Case tracking | Manual updates only — no live court tracking |
