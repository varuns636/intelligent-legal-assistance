import type { AnswerSource, UploadedDocument } from '../types'

// SAMPLE ANSWERS for Module 2 (AI Explanation).
// This is NOT real AI. We look for a keyword in the question and return a pre-written answer.
// In the real system, the answer would come from Gemma (via Ollama), using the most relevant
// parts of the document found with Sentence Transformers + ChromaDB.

export const SUGGESTED_QUESTIONS = [
  'Explain this document in simple words.',
  'What legal sections are mentioned?',
  'Who are the people involved?',
  'What should I do next?',
]

interface SampleAnswer {
  keywords: string[] // if the question contains any of these words, use this answer
  text: string
  sources: Array<{ page: number; section: string }>
}

const FIR_ANSWERS: SampleAnswer[] = [
  {
    keywords: ['section', 'law', 'bns'],
    text:
      'The FIR mentions two legal sections:\n\n' +
      '• BNS 303(2) – Theft. Taking someone’s property (here, your phone) without their consent.\n' +
      '• BNS 115(2) – Voluntarily causing hurt. Deliberately causing a minor injury (you were pushed and hurt your elbow).\n\n' +
      'These sections show which offence the police are investigating. They do not mean anyone has been found guilty yet.',
    sources: [{ page: 1, section: 'Acts & Sections' }, { page: 3, section: 'Details of incident' }],
  },
  {
    keywords: ['who', 'people', 'person', 'accused', 'witness'],
    text:
      'People mentioned in the FIR:\n\n' +
      '• Complainant (the person who reported it): Ananya Rao, 29.\n' +
      '• Accused: two unknown persons on a black two-wheeler, wearing helmets.\n' +
      '• Witness: Mr. Suresh K., who runs a tea stall near the bus stop.\n' +
      '• Investigating officer: SI Prakash N.',
    sources: [{ page: 2, section: 'Complainant and accused' }, { page: 3, section: 'Witness and action taken' }],
  },
  {
    keywords: ['next', 'should', 'step'],
    text:
      'Things you can do next:\n\n' +
      '• Keep a copy of the FIR and your phone’s purchase bill safely.\n' +
      '• Note your FIR number (0412/2026) to ask the police station for updates.\n' +
      '• Tell the officer about the CCTV camera at the pharmacy opposite the bus stop.\n' +
      '• Keep any medical certificate for your elbow injury.\n\n' +
      'For advice on your situation, please consult a lawyer. You can find one in Lawyer Recommendation.',
    sources: [{ page: 2, section: 'Property stolen' }, { page: 3, section: 'Details of incident' }],
  },
]

// Used when no keyword matches.
const FIR_GENERAL_ANSWER: SampleAnswer = {
  keywords: [],
  text:
    'In simple words: this FIR records that your phone was snatched at a bus stop in Jayanagar by two unknown people on a bike, and that you were pushed and slightly hurt.\n\n' +
    'The police registered the case under theft and causing hurt, and SI Prakash N. is investigating. ' +
    'A tea-stall owner saw the incident, and there is a CCTV camera nearby, which may help identify the people.',
  sources: [{ page: 1, section: 'FIR details' }, { page: 3, section: 'Details of incident' }],
}

const SUPPORTING_ANSWER: SampleAnswer = {
  keywords: [],
  text:
    'This is a supporting document. It is a purchase invoice for a smartphone costing ₹27,000, bought on 14 March 2026.\n\n' +
    'It is useful because it proves that you owned the phone and shows its value. Keep the original safe and share a copy with the police or your lawyer.',
  sources: [{ page: 1, section: 'Invoice details' }],
}

// Picks a sample answer for the question, and adds the document name to each source.
export function getSampleAnswer(question: string, document: UploadedDocument): { text: string; sources: AnswerSource[] } {
  const lowerCaseQuestion = question.toLowerCase()

  let chosen = SUPPORTING_ANSWER
  if (document.category === 'FIR') {
    chosen = FIR_GENERAL_ANSWER
    // Find the first answer whose keywords appear in the question.
    for (const answer of FIR_ANSWERS) {
      const matches = answer.keywords.some((keyword) => lowerCaseQuestion.includes(keyword))
      if (matches) {
        chosen = answer
        break
      }
    }
  }

  const sources = chosen.sources.map((source) => ({
    documentName: document.name,
    page: source.page,
    section: source.section,
  }))

  return { text: chosen.text, sources: sources }
}
