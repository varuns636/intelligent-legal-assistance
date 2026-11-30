import { getSampleExtraction } from '../data/mockDocuments'
import type { DocumentCategory, DocumentExtraction, UploadedDocument } from '../types'
import { createId } from '../utils/format'
import { delay } from './delay'

// 10 MB written in bytes (1 MB = 1024 × 1024 bytes).
const MAX_FILE_SIZE = 10 * 1024 * 1024

// Returns an error message if the file is not allowed, or null if it is fine.
export function validatePdf(file: File): string | null {
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
  if (!isPdf) {
    return 'Only PDF files can be uploaded. Please choose a PDF.'
  }
  if (file.size > MAX_FILE_SIZE) {
    return 'This file is larger than 10 MB. Please choose a smaller PDF.'
  }
  return null
}

// Creates the record that describes an uploaded file (its name, type and size — not the file itself).
export function buildDocument(file: File, category: DocumentCategory): UploadedDocument {
  return {
    id: createId('doc'),
    name: file.name,
    category: category,
    sizeBytes: file.size,
    uploadedAt: new Date().toISOString(),
  }
}

/**
 * SIMULATED text extraction. The PDF is NOT read in this frontend demo.
 * After a short pause it returns sample text and details for the document's category.
 * Later: the Python backend will read the PDF with PyMuPDF and return the real text.
 */
export async function extractDocument(document: UploadedDocument): Promise<DocumentExtraction> {
  await delay(1200)
  return getSampleExtraction(document.category)
}
