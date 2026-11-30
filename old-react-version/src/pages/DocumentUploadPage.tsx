import { Loader2 } from 'lucide-react'
import { useState } from 'react'
import { DocumentList } from '../components/documents/DocumentList'
import { ExtractionView } from '../components/documents/ExtractionView'
import { UploadForm } from '../components/documents/UploadForm'
import { Card, SectionHeader } from '../components/ui/Card'
import { PageHeader } from '../components/ui/PageHeader'
import { useAppData } from '../context/AppDataContext'
import { useToast } from '../context/ToastContext'
import { buildDocument, extractDocument } from '../services/documentService'
import type { DocumentCategory, DocumentExtraction, UploadedDocument } from '../types'

/*
 * MODULE 1: DOCUMENT UPLOAD
 *
 * 1. The user picks a document type and a PDF, then presses Upload (UploadForm).
 * 2. We save the document's name, type and size with addDocument().
 * 3. We "extract" its details with extractDocument() — SIMULATED, returns sample data.
 * 4. The details and text are shown with ExtractionView.
 */
export function DocumentUploadPage() {
  const { documents, addDocument } = useAppData()
  const { notify } = useToast()

  // Newest documents first.
  const sortedDocuments = [...documents].sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt))

  // The document whose details are shown (null = none chosen yet).
  const [selectedDocument, setSelectedDocument] = useState<UploadedDocument | null>(null)
  const [extraction, setExtraction] = useState<DocumentExtraction | null>(null)
  const [isExtracting, setIsExtracting] = useState(false)

  // Shows a document's details. Extraction takes a moment, so we show "Extracting…" until it is done.
  async function showDocument(document: UploadedDocument) {
    setSelectedDocument(document)
    setIsExtracting(true)
    const result = await extractDocument(document)
    setExtraction(result)
    setIsExtracting(false)
  }

  function handleUpload(file: File, category: DocumentCategory) {
    const newDocument = buildDocument(file, category)
    addDocument(newDocument)
    notify('“' + file.name + '” uploaded.')
    showDocument(newDocument)
  }

  return (
    <>
      <PageHeader
        title="Document Upload"
        description="Upload your FIR and supporting documents as PDF files. We show the important details found in each document."
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6">
          <UploadForm onUpload={handleUpload} />
          <Card className="p-5">
            <SectionHeader title={'Uploaded documents (' + documents.length + ')'} />
            <div className="mt-4">
              <DocumentList documents={sortedDocuments} selectedId={selectedDocument?.id ?? ''} onSelect={showDocument} />
            </div>
          </Card>
        </div>

        <div className="lg:col-span-2">
          {isExtracting && (
            <Card className="flex items-center gap-3 p-6 text-sm text-ink-soft" aria-live="polite">
              <Loader2 className="size-5 animate-spin text-accent" aria-hidden />
              Extracting text from {selectedDocument?.name}…
            </Card>
          )}
          {!isExtracting && selectedDocument && extraction && <ExtractionView document={selectedDocument} extraction={extraction} />}
          {!isExtracting && !selectedDocument && (
            <Card className="p-6 text-sm text-ink-muted">Upload a document or choose one from the list to see its details.</Card>
          )}
        </div>
      </div>
    </>
  )
}
