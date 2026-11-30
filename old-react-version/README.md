# Intelligent Legal Assistance

**AI-Powered Lawyer Recommendation and Document-Based Case Progress Tracking System** — frontend prototype (college mini-project).

Four modules plus a dashboard and a demo login:

1. **Document Upload**: upload FIR and supporting PDFs, view extracted details (sample data)
2. **AI Explanation**: ask questions about a document, answers with sources (pre-written demo answers)
3. **Lawyer Recommendation**: ranked by `0.3×Specialization + 0.25×Location + 0.2×Experience + 0.25×Success Score`
4. **Case Tracking**: status, upcoming hearings, manual progress updates

Frontend only. No backend, no real AI, no real authentication yet. Data is saved in the browser's localStorage.

## Run

```bash
npm install
npm run dev                 # http://localhost:5173  (log in with any email/password)
npm run build
python3 backend/scoring.py  # lawyer scoring rules in Python
```

## Documentation

- **PROJECT_EXPLANATION.md**: what the project does, the four modules, how they connect, technology stack, backend plan
- **CODE_WALKTHROUGH.md**: feature-by-feature, line-by-line explanation of the code

## Stack

React 19 · TypeScript · Vite · Tailwind CSS · React Router · Lucide icons. Planned backend (from the synopsis): Python, SQLite, PyMuPDF, Sentence Transformers, ChromaDB, Ollama + Gemma.
