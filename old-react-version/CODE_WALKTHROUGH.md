# Code Walkthrough

This file walks through the code feature by feature. Each section covers:

1. **The exact files**
2. **The important functions**
3. **The key code, explained line by line**
4. **What happens when the user interacts**
5. **A simple real-world example**

Read **PROJECT_EXPLANATION.md** first for the big picture.

> **Reminder:** PDF text extraction and the AI Explanation are **simulated with sample data**. No PDF is read, no AI model is called, and there is no server. The lawyer score **is** really calculated, but on sample lawyers.

## Contents
1. [How the app starts and moves between pages](#1-how-the-app-starts-and-moves-between-pages)
2. [The shared data store and localStorage](#2-the-shared-data-store-and-localstorage)
3. [Demo login and registration](#3-demo-login-and-registration)
4. [Dashboard](#4-dashboard)
5. [Module 1: Document Upload](#5-module-1-document-upload)
6. [Module 2: AI Explanation](#6-module-2-ai-explanation)
7. [Module 3: Lawyer Recommendation](#7-module-3-lawyer-recommendation)
8. [Module 4: Case Tracking](#8-module-4-case-tracking)
9. [Small shared pieces](#9-small-shared-pieces)
10. [Questions your guide might ask](#10-questions-your-guide-might-ask)

---

## 1. How the app starts and moves between pages

**Files:** `src/main.tsx`, `src/App.tsx`, `src/components/layout/AppLayout.tsx`, `Sidebar.tsx`, `Topbar.tsx`, `navItems.ts`

### `main.tsx`
```tsx
createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
```
- Finds the empty `<div id="root">` in `index.html` and draws `<App />` inside it.
- `!` tells TypeScript "this element definitely exists".
- `StrictMode` adds extra warnings during development only.

### `App.tsx`: the list of pages
```tsx
<ToastProvider>
  <AppDataProvider>
    <BrowserRouter>
      <Routes>
        <Route path="login" element={<LoginPage />} />
        <Route element={<AppLayout />}>
          <Route index element={<DashboardPage />} />
          <Route path="documents" element={<DocumentUploadPage />} />
          <Route path="explanation" element={<AIExplanationPage />} />
          <Route path="lawyers" element={<LawyerRecommendationPage />} />
          <Route path="cases" element={<CaseTrackingPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
```
- `ToastProvider` makes `notify('message')` available everywhere.
- `AppDataProvider` makes the shared data available everywhere (section 2).
- `BrowserRouter` watches the address bar and shows the matching `<Route>`.
- `/login` stands alone. All other pages are inside `AppLayout`, so they get the sidebar and top bar.
- `index` is the page for `/`. `path="*"` catches unknown addresses and sends them to the Dashboard.

### `AppLayout.tsx`: the frame and the login check
```tsx
if (userName === '') {
  return <Navigate to="/login" replace />
}
return (
  <div className="flex min-h-screen">
    <Sidebar ... />
    <div ...>
      <Topbar ... />
      <main ...><Outlet /></main>
```
- If nobody is logged in, `<Navigate>` sends the user to `/login`.
- Otherwise it draws the sidebar and top bar. **`<Outlet />` is where the current page appears.**

### Menu (`navItems.ts` and `Sidebar.tsx`)
`NAV_ITEMS` lists the Dashboard and the four modules once. The sidebar draws them with `.map()`:
```tsx
<NavLink to={item.link} end={item.link === '/'} className={({ isActive }) => cn(..., isActive ? 'bg-accent-soft text-accent-strong' : '...')}>
```
- `NavLink` knows whether its link is the current page (`isActive`), so the active item is highlighted.
- `end={item.link === '/'}`: without it, "Dashboard" (`/`) would look active on every page.
- On phones, the sidebar starts off-screen (`-translate-x-full`). The ☰ button in `Topbar` sets `mobileMenuOpen` to `true`, which slides it in.

**Real-world example:** typing `localhost:5173/lawyers` while logged out goes to the login page. After logging in, clicking "Lawyer Recommendation" in the menu shows that page inside the same frame.

---

## 2. The shared data store and localStorage

**Files:** `src/context/AppDataContext.tsx`, `src/hooks/usePersistentState.ts`, `src/services/storage.ts`

### Reading and writing localStorage (`storage.ts`)
```ts
export function loadFromStorage<T>(key: string, getDefaultValue: () => T): T {
  try {
    const savedText = window.localStorage.getItem(KEY_PREFIX + key)
    if (savedText !== null) {
      return JSON.parse(savedText)
    }
  } catch {
    // broken data or storage blocked: use the default value
  }
  return getDefaultValue()
}
```
- localStorage stores **text only**. `JSON.parse` turns saved text back into objects, and `JSON.stringify` (in `saveToStorage`) turns objects into text.
- `<T>` means "works for any type of data". Read it as "some type T".
- If nothing is saved yet, the sample data is returned.

### A state that saves itself (`usePersistentState.ts`)
```ts
const [value, setValue] = useState<T>(() => loadFromStorage(key, getDefaultValue))
useEffect(() => {
  saveToStorage(key, value)
}, [key, value])
return [value, setValue] as const
```
1. Create state whose first value is the saved data, or the sample data if nothing is saved. The arrow function makes this loading happen only once.
2. `useEffect` runs after every change of `value` and saves it.
3. Return the pair just like `useState`.

### The store (`AppDataContext.tsx`)
```ts
const [cases, setCases] = usePersistentState('cases', () => SAMPLE_CASES)
const [hearings, setHearings] = usePersistentState('hearings', () => SAMPLE_HEARINGS)
const [updates, setUpdates] = usePersistentState('updates', () => SAMPLE_UPDATES)
const [documents, setDocuments] = usePersistentState('documents', () => SAMPLE_DOCUMENTS)
```
Each kind of data gets its own key (`ila:cases`, `ila:hearings`, …). The store also has the **actions** that change data: `login`, `logout`, `getCase`, `addDocument`, `addProgressUpdate`, `resetDemoData`. Everything is shared with:
```tsx
return <AppDataContext.Provider value={sharedData}>{children}</AppDataContext.Provider>
```
and any component reads it with:
```ts
const { cases, addProgressUpdate } = useAppData()
```

**What happens:** a component calls an action → the action calls a `set...` function → React re-draws every component that uses that data → `usePersistentState` saves the new data. After a refresh it is loaded again. **"Reset demo data"** (footer) deletes our saved keys and reloads, so the sample data returns.

**Real-world example:** the store is like a shared register in an office. Every desk can read it, changes go through the clerk (the actions), and the clerk keeps a copy in a cupboard (localStorage) so nothing is lost overnight.

---

## 3. Demo login and registration

**Files:** `src/pages/LoginPage.tsx`, `login` / `logout` in `AppDataContext.tsx`, `src/components/layout/Topbar.tsx`

### The form
One page has two tabs. `mode` remembers which one is shown:
```ts
const [mode, setMode] = useState<'login' | 'register'>('login')
```
The "Full name" field is only shown when `mode === 'register'`.

### Submitting
```ts
function handleSubmit(event: FormEvent) {
  event.preventDefault()
  if (mode === 'register' && name.trim() === '') {
    setErrorMessage('Please enter your name.')
    return
  }
  if (!email.includes('@')) { setErrorMessage('Please enter a valid email address.'); return }
  if (password === '') { setErrorMessage('Please enter a password.'); return }

  const displayName = mode === 'register' ? name.trim() : email.split('@')[0]
  login(displayName)
}
```
1. `preventDefault()` stops the browser from reloading the page.
2. Simple checks. The first problem found is shown in red and we stop (`return`).
3. Register uses the typed name. Login uses the part of the email before `@` (`"ananya@example.com".split('@')[0]` gives `"ananya"`).
4. `login()` saves **only the name**, in **sessionStorage**, which lasts until the tab is closed. **The password is never checked or saved.**

### Logging out
`Topbar` shows "Signed in as …" and a **Log out** button that calls `logout()`. That clears the name, and `AppLayout` then sends the user to `/login`.

**Real-world example:** Ananya registers with her name, any email and any password. She lands on the Dashboard, which says "Welcome, Ananya".

---

## 4. Dashboard

**Files:** `src/pages/DashboardPage.tsx`, `src/components/dashboard/QuickLinks.tsx`

It shows only: total cases, each case's current status, the upcoming hearing, recently uploaded documents, and quick links.

```ts
const upcomingHearings = hearings.filter((hearing) => isUpcoming(hearing.date))
upcomingHearings.sort((a, b) => a.date.localeCompare(b.date))
const nextHearing = upcomingHearings[0]
```
- `filter` keeps hearings dated today or later (`isUpcoming` is in `utils/date.ts`).
- Dates are stored as text like `"2026-11-26T05:00:00.000Z"`, which sorts correctly as text. `localeCompare` sorts soonest first.
- `[0]` takes the first one. It is `undefined` if there are none, and the page then shows "No upcoming hearings."

```ts
const recentDocuments = [...documents].sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt)).slice(0, 3)
```
- `[...documents]` makes a copy, because `sort` changes the list it is used on.
- `b` before `a` means **newest first**. `slice(0, 3)` keeps three.

`Your cases (4)` uses `cases.length`. Each case row links to `/cases?case=<id>`, which opens that case in Module 4.

`QuickLinks` reuses `NAV_ITEMS` (without the Dashboard) and adds a one-line description to each module.

**Real-world example:** Ananya sees that her boundary dispute hearing is "In 2 days" at City Civil Court, Hall 14, and clicks the case to open Case Tracking.

---

## 5. Module 1: Document Upload

**Files:** `src/pages/DocumentUploadPage.tsx`, `src/components/documents/UploadForm.tsx`, `UploadDropzone.tsx`, `DocumentList.tsx`, `ExtractionView.tsx`, `src/services/documentService.ts`, `src/data/mockDocuments.ts`

### 5.1 Choosing a PDF (`UploadDropzone.tsx`)
```ts
function handleDrop(event: DragEvent) {
  event.preventDefault()
  setDragging(false)
  const droppedFiles = event.dataTransfer.files
  if (droppedFiles.length > 0) {
    onFile(droppedFiles[0])
  }
}
```
- `preventDefault()` stops the browser from opening the dropped PDF in the tab.
- `dataTransfer.files` is the list of dropped files. We use the first.
- "Browse files" opens a hidden `<input type="file" accept=".pdf,application/pdf">` through `inputRef.current?.click()`.

### 5.2 Checking the file (`documentService.ts`)
```ts
export function validatePdf(file: File): string | null {
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
  if (!isPdf) return 'Only PDF files can be uploaded. Please choose a PDF.'
  if (file.size > MAX_FILE_SIZE) return 'This file is larger than 10 MB. Please choose a smaller PDF.'
  return null
}
```
The function returns an error message, or `null` when the file is fine. `UploadForm` shows the message in red, or shows the chosen file's name and size.

### 5.3 Uploading (`DocumentUploadPage.tsx`)
```ts
function handleUpload(file: File, category: DocumentCategory) {
  const newDocument = buildDocument(file, category)
  addDocument(newDocument)
  notify('“' + file.name + '” uploaded.')
  showDocument(newDocument)
}
```
1. `buildDocument()` creates a record with an id, name, type (FIR or Supporting), size and time. **The file itself is not stored.**
2. `addDocument()` saves the record in the store, so it appears in the list, on the Dashboard and in Module 2.
3. A confirmation message appears.
4. `showDocument()` shows its details.

### 5.4 The simulated extraction
```ts
async function showDocument(document: UploadedDocument) {
  setSelectedDocument(document)
  setIsExtracting(true)
  const result = await extractDocument(document)
  setExtraction(result)
  setIsExtracting(false)
}
```
- While `isExtracting` is true, the page shows "Extracting text from …".
- `extractDocument()` (in `documentService.ts`) waits 1.2 seconds, then returns `getSampleExtraction(document.category)` from `data/mockDocuments.ts`: **sample FIR details for an FIR, sample invoice details for a supporting document.** The PDF is not read.
- `async` / `await` lets us wait without freezing the page.

### 5.5 Showing the details (`ExtractionView.tsx`)
It shows a **"Sample data"** warning, then an **Important details** list (`label: value (page N)`), then the **Extracted text** in a grey box. `whitespace-pre-line` keeps the line breaks of the text.

**Real-world example:** Ananya chooses "FIR", drops `My_FIR.pdf` and presses **Upload and extract details**. After a short "Extracting…" message she sees the FIR number, date, place, legal sections, complainant, accused, property, witness and officer, plus the full text. If she drops a `.png` instead, she sees "Only PDF files can be uploaded."

---

## 6. Module 2: AI Explanation

**Files:** `src/pages/AIExplanationPage.tsx`, `src/components/explanation/ChatMessageBubble.tsx`, `src/services/explanationService.ts`, `src/data/mockExplanations.ts`

### Choosing a document
```ts
const [documentId, setDocumentId] = useState(documents[0]?.id ?? '')
const selectedDocument = documents.find((doc) => doc.id === documentId)
```
The dropdown lists the documents from Module 1. Changing it calls `changeDocument()`, which also clears the chat (`setMessages([])`), because a new document means a new conversation.

### Asking a question
```ts
async function askQuestion(text: string) {
  const trimmed = text.trim()
  if (trimmed === '' || isWaiting || !selectedDocument) return
  setQuestion('')
  setMessages((oldMessages) => [...oldMessages, buildQuestionMessage(trimmed)])
  setIsWaiting(true)
  const answer = await getExplanation(trimmed, selectedDocument)
  setMessages((oldMessages) => [...oldMessages, answer])
  setIsWaiting(false)
}
```
1. Ignore empty questions, and ignore new ones while still waiting.
2. Clear the text box and add the question to the chat. `[...oldMessages, newMessage]` builds a new list with the new message at the end.
3. `setMessages((oldMessages) => ...)` (the "updater" form) always adds to the **latest** list. That matters because the second call happens after an `await`.
4. While waiting, "Preparing an explanation…" is shown.
5. The answer is added to the chat.

### Choosing the answer (`mockExplanations.ts`): **not AI**
```ts
let chosen = SUPPORTING_ANSWER
if (document.category === 'FIR') {
  chosen = FIR_GENERAL_ANSWER
  for (const answer of FIR_ANSWERS) {
    const matches = answer.keywords.some((keyword) => lowerCaseQuestion.includes(keyword))
    if (matches) {
      chosen = answer
      break
    }
  }
}
```
- Supporting documents always get the supporting answer.
- For an FIR, we check each pre-written answer's keywords. `some()` is true if **any** keyword is in the question. The first match wins (`break`).
  - "section", "law", "bns" → the legal sections answer
  - "who", "people", "accused", "witness" → the people involved
  - "next", "should", "step" → what to do next
  - no match → a general "in simple words" summary
- Then the document's name is added to each source:
```ts
const sources = chosen.sources.map((source) => ({ documentName: document.name, page: source.page, section: source.section }))
```

`getExplanation()` (in `explanationService.ts`) waits one second and wraps this in a `ChatMessage`.

### Showing the answer and its sources (`ChatMessageBubble.tsx`)
Questions appear on the right in blue. Answers appear on the left with a **Sources** box underneath, for example: `My_FIR.pdf — page 1, Acts & Sections`.

A yellow **Demonstration** notice at the top says the answers are pre-written, not a live AI model, until the backend is connected.

**Real-world example:** Ananya chooses her FIR and taps "What legal sections are mentioned?". She gets BNS 303(2) (theft) and BNS 115(2) (causing hurt) explained simply, with sources *page 1, Acts & Sections* and *page 3, Details of incident*.

---

## 7. Module 3: Lawyer Recommendation

**Files:** `src/pages/LawyerRecommendationPage.tsx`, `src/services/lawyerScoring.ts`, `src/components/lawyers/LawyerCard.tsx`, `ScoringExplanation.tsx`, `src/data/mockLawyers.ts`, and **`backend/scoring.py`** (the same rules in Python)

### The weights
```ts
export const WEIGHTS = {
  specialization: 0.3,
  location: 0.25,
  experience: 0.2,
  success: 0.25,
}
```
They add up to 1.0, so the final score stays between 0 and 100.

### The four criterion functions (`lawyerScoring.ts`)
```ts
export function scoreSpecialization(lawyer: Lawyer, caseCategory: string): number {
  if (lawyer.specializations[0] === caseCategory) return 100
  if (lawyer.specializations.includes(caseCategory)) return 60
  return 0
}
```
- `specializations[0]` is the lawyer's **main** specialization (the first in their list), which scores 100.
- `includes` checks the rest of the list, which scores 60. Otherwise the score is 0.

```ts
export function scoreLocation(lawyer, preferredCity, preferredState, preferredArea): number {
  if (lawyer.city === preferredCity) {
    const area = preferredArea.trim().toLowerCase()
    if (area !== '' && lawyer.area.toLowerCase() === area) return 100
    return 80
  }
  if (lawyer.state === preferredState) return 50
  return 0
}
```
- Same city: 100 if the area also matches, else 80. The area comparison ignores capital letters.
- Different city but same state: 50. Anywhere else: 0.

```ts
export function scoreExperience(lawyer: Lawyer): number {
  const years = Math.min(lawyer.experienceYears, FULL_EXPERIENCE_YEARS)
  return (years / FULL_EXPERIENCE_YEARS) * 100
}
```
- `Math.min(years, 20)` caps the years at 20.
- `years / 20 × 100` gives 5 points per year. For example, 9 years → 45 and 22 years → 100.

```ts
export function scoreSuccess(lawyer: Lawyer): number {
  return lawyer.successScore
}
```
This takes the sample Success Score (already 0–100) from the data.

### Putting them together
```ts
const finalScore =
  WEIGHTS.specialization * specialization +
  WEIGHTS.location * location +
  WEIGHTS.experience * experience +
  WEIGHTS.success * success
...
finalScore: Math.round(finalScore * 10) / 10,
```
This is exactly the formula from the synopsis. `Math.round(x * 10) / 10` rounds to one decimal place (65.25 → 65.3).

### The page
```ts
const cityDetails = CITIES.find((option) => option.city === city)
const state = cityDetails ? cityDetails.state : ''

const scoredLawyers = SAMPLE_LAWYERS.map((lawyer) => {
  return { lawyer: lawyer, score: calculateLawyerScore(lawyer, caseCategory, city, state, area) }
})
scoredLawyers.sort((a, b) => b.score.finalScore - a.score.finalScore)
```
1. Look up which state the chosen city is in, for the "same state" rule.
2. `map` gives a score to every lawyer.
3. `sort` with `b − a` puts the **highest** score first.
4. The three choices (`caseCategory`, `city`, `area`) are state. Changing any of them re-draws the page, so the ranking updates immediately with no "Search" button.

### The card (`LawyerCard.tsx`)
It shows the name, a **Sample** badge, specializations (the main one marked), area and city, years of experience and the Success Score. On the right is the **Final score**. Below is a table with one row per criterion: score (0–100), weight, and points (= weight × score). The four points add up to the final score.

`ScoringExplanation.tsx` prints the formula, explains each criterion's rule, and shows the warning that **the Success Score is only an indicative track-record measure and does not guarantee a successful outcome**.

### The Python version (`backend/scoring.py`)
The same functions are written in Python (`score_specialization`, `score_location`, `score_experience`, `score_success`, `calculate_lawyer_score`). Run `python3 backend/scoring.py` to print a ranking.

One detail: Python's built-in `round(65.25, 1)` gives `65.2`, but JavaScript gives `65.3`. So the Python file uses its own `round_to_one_decimal()` (`math.floor(number * 10 + 0.5) / 10`), and both versions now give identical results.

**Real-world example:** Ananya chooses *Criminal*, *Bengaluru*, area *Jayanagar*.
- Adv. Kiran Hegde (Mysuru, Criminal is his main specialization, 22 years, success 88): 0.3×100 + 0.25×50 + 0.2×100 + 0.25×88 = 30 + 12.5 + 20 + 22 = **84.5**
- Adv. Arjun Shetty (Jayanagar, Criminal is his main specialization, 9 years, success 76): 30 + 25 + 9 + 19 = **83.0**

Kiran ranks first because his experience and success score outweigh Arjun's closer location.

---

## 8. Module 4: Case Tracking

**Files:** `src/pages/CaseTrackingPage.tsx`, `src/components/cases/CaseInfo.tsx`, `HearingList.tsx`, `UpdateList.tsx`, `AddUpdateForm.tsx`, `addProgressUpdate` in `AppDataContext.tsx`, `src/data/mockCases.ts`

### Choosing a case
```ts
const [searchParams, setSearchParams] = useSearchParams()
const selectedId = searchParams.get('case') ?? cases[0]?.id
const selectedCase = cases.find((legalCase) => legalCase.id === selectedId)
```
- The selected case is kept in the address: `/cases?case=case-3`. That is how the Dashboard can open a specific case.
- `??` means "if there is no `case` in the address, use the first case".
- Clicking a case in the left list calls `setSearchParams({ case: legalCase.id })`.

### Hearings and updates for that case
```ts
const caseHearings = hearings.filter((hearing) => hearing.caseId === selectedId && isUpcoming(hearing.date))
caseHearings.sort((a, b) => a.date.localeCompare(b.date))

const caseUpdates = updates.filter((update) => update.caseId === selectedId)
caseUpdates.sort((a, b) => a.date.localeCompare(b.date))
```
- Hearings: only this case's, only future ones, soonest first.
- Updates: only this case's, **oldest first** (chronological order).

These go to `CaseInfo` (details and status), `HearingList` (with "In N days" badges) and `UpdateList` (a simple vertical timeline).

### Adding a progress update (`AddUpdateForm.tsx`)
```ts
if (note.trim().length < 5) {
  setErrorMessage('Please describe the update (at least 5 characters).')
  return
}
addProgressUpdate({
  caseId: legalCase.id,
  note: note.trim(),
  newStatus: status,
  nextHearingDate: hearingDate,
  nextHearingPlace: hearingPlace,
})
notify('Progress update added.')
```
The form starts with the case's current status, so the status only changes if the user picks another one. The hearing date and place are optional.

In the page, `<AddUpdateForm key={selectedCase.id} ... />` uses `key` so React creates a **fresh, empty form** when another case is selected.

### What the store does (`addProgressUpdate` in `AppDataContext.tsx`)
```ts
const newUpdate: ProgressUpdate = { id: createId('upd'), caseId: details.caseId, date: new Date().toISOString(), note: details.note }
setUpdates([newUpdate, ...updates])

const updatedCases = cases.map((legalCase) => {
  if (legalCase.id !== details.caseId) return legalCase
  return { ...legalCase, status: details.newStatus }
})
setCases(updatedCases)

if (details.nextHearingDate !== '') {
  const newHearing: Hearing = {
    id: createId('hear'),
    caseId: details.caseId,
    date: new Date(details.nextHearingDate + 'T10:00:00').toISOString(),
    place: details.nextHearingPlace.trim() || 'Not specified',
    purpose: 'Next hearing',
  }
  setHearings([...hearings, newHearing])
}
```
1. Save the note with today's date and time.
2. `map` builds a new case list where only this case has the new status. `{ ...legalCase, status: ... }` copies the case and changes one field.
3. If a hearing date was given, add a hearing at 10 am on that day. `|| 'Not specified'` is used when the place is left empty.
4. All three lists are saved to localStorage automatically. The Dashboard updates too.

There is **no** connection to any court website. Every update is typed in by the user.

**Real-world example:** after the hearing, Ananya opens "Boundary wall dispute", writes "Court commissioner appointed to measure the boundary", sets the status to *Awaiting documents*, and enters the next hearing date. The note appears at the bottom of the timeline, the status badge changes everywhere, and the new date appears under "Upcoming hearings" and on the Dashboard.

---

## 9. Small shared pieces

| File | What it does |
|---|---|
| `components/ui/Button.tsx` | `<Button variant="primary/secondary/ghost/danger">` and `<LinkButton to="…">`, a link that looks like a button |
| `components/ui/Card.tsx` | The white box with a border used on every page, plus `SectionHeader` (title, description, optional link) |
| `components/ui/Field.tsx` | `Field` = label + hint + red error message. `Input`, `Select` and `Textarea` share one look |
| `components/ui/Badge.tsx` | Small coloured label |
| `components/ui/StatusBadge.tsx` | Picks the badge colour for each case status |
| `components/ui/Notice.tsx` | Coloured information or warning box (used for the "sample data" and "demonstration" messages) |
| `context/ToastContext.tsx` | `notify('…')` shows a small message in the corner for 4 seconds |
| `utils/date.ts` | `formatDate`, `formatDateTime`, `isUpcoming`, `daysUntil` ("Tomorrow", "In 5 days"), `daysFromNow` (sample dates relative to today) |
| `utils/format.ts` | `createId`, `formatFileSize` ("470.8 KB"), `cn` (joins CSS class names) |

---

## 10. Questions your guide might ask

**Is the AI real?**
Not yet. PDF extraction returns sample details, and the AI Explanation returns pre-written answers chosen by keyword. Both are clearly labelled in the app. The real versions need the backend (PyMuPDF, Sentence Transformers, ChromaDB, Ollama + Gemma).

**Is the lawyer score real?**
The formula and the four rules are real and are calculated live. The lawyers and their Success Scores are fictional sample data.

**Why does Kiran Hegde rank above Arjun Shetty for a Jayanagar criminal case?**
Arjun gets more location points (100 vs 50, worth +12.5), but Kiran gets more experience points (100 vs 45, worth +11) and a higher success score (88 vs 76, worth +3). Kiran's total is higher: 84.5 vs 83.0.

**Where is the data stored?**
In the browser's localStorage, under keys starting with `ila:`. The demo login name is in sessionStorage. There is no database yet. SQLite will be used with the backend.

**Why React instead of Streamlit?**
Discuss this with your guide (see PROJECT_EXPLANATION.md, section 4). The Python tools from the synopsis are still the plan for the backend, and the scoring is already written in Python.

**How will the backend be connected?**
Only the functions in `src/services/` need to change. They will call the Python backend instead of returning sample data, and the data shapes in `src/types/index.ts` stay the same.
