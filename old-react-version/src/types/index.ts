// Shared TypeScript types for the whole app.
// They describe the "shape" of our data — which fields each object has.
// A future backend should return data in these same shapes.

// ===================== Module 4: Case Tracking =====================

// The four possible case statuses, written exactly as they are shown on screen.
export type CaseStatus = 'In progress' | 'Hearing scheduled' | 'Awaiting documents' | 'Closed'

export interface LegalCase {
  id: string
  title: string
  category: string // e.g. "Criminal", "Cyber crime" — same list as the lawyer specializations
  status: CaseStatus
  description: string
  location: string
  referenceNumber: string // FIR / complaint / suit number
  court: string // court or police station handling it
  filedOn: string // ISO date, e.g. "2026-10-17"
}

export interface Hearing {
  id: string
  caseId: string
  date: string // ISO date-time
  place: string
  purpose: string
}

// A manual progress note added by the user.
export interface ProgressUpdate {
  id: string
  caseId: string
  date: string // ISO date-time
  note: string
}

// ===================== Module 1: Document Upload =====================

export type DocumentCategory = 'FIR' | 'Supporting document'

export interface UploadedDocument {
  id: string
  name: string // file name, e.g. "FIR_0412_2026.pdf"
  category: DocumentCategory
  sizeBytes: number
  uploadedAt: string // ISO date-time
}

// One "label: value" detail pulled out of a document.
export interface ExtractedDetail {
  label: string // e.g. "Date of incident"
  value: string // e.g. "Monday, approx. 8:40 PM"
  page: number // the page it was found on
}

// The (sample) result of reading a document.
export interface DocumentExtraction {
  extractedText: string // the raw text, as if read from the PDF
  details: ExtractedDetail[] // the important details found in that text
}

// ===================== Module 2: AI Explanation =====================

// Where an answer came from: which document, which page, which part.
export interface AnswerSource {
  documentName: string
  page: number
  section: string
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  text: string
  sources: AnswerSource[] // empty for user messages
}

// ===================== Module 3: Lawyer Recommendation =====================

export interface Lawyer {
  id: string
  name: string
  specializations: string[] // the FIRST one is the main specialization
  city: string
  area: string
  state: string
  experienceYears: number
  successScore: number // 0–100, sample indicative track-record score
}

// The four criterion scores (each 0–100) and the final weighted score for one lawyer.
export interface LawyerScore {
  specialization: number
  location: number
  experience: number
  success: number
  finalScore: number
}
