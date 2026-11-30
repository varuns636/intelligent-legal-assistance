import { FileCheck2, X } from 'lucide-react'
import { useState } from 'react'
import { validatePdf } from '../../services/documentService'
import type { DocumentCategory } from '../../types'
import { formatFileSize } from '../../utils/format'
import { Button } from '../ui/Button'
import { Card, SectionHeader } from '../ui/Card'
import { Field, Select } from '../ui/Field'
import { UploadDropzone } from './UploadDropzone'

// The "Upload a document" card: choose a type (FIR or supporting), choose a PDF, press Upload.
export function UploadForm({ onUpload }: { onUpload: (file: File, category: DocumentCategory) => void }) {
  const [category, setCategory] = useState<DocumentCategory>('FIR')
  const [chosenFile, setChosenFile] = useState<File | null>(null)
  const [errorMessage, setErrorMessage] = useState('')

  function handleFileChosen(file: File) {
    const problem = validatePdf(file) // not a PDF, or too big?
    if (problem) {
      setErrorMessage(problem)
      setChosenFile(null)
      return
    }
    setErrorMessage('')
    setChosenFile(file)
  }

  function handleUploadClick() {
    if (chosenFile === null) return
    onUpload(chosenFile, category)
    setChosenFile(null) // clear the form for the next upload
  }

  return (
    <Card className="p-5">
      <SectionHeader title="Upload a document" description="Your file stays in this browser. Nothing is sent to a server in this demo." />

      <Field label="Type of document" htmlFor="doc-category" className="mt-4">
        <Select id="doc-category" value={category} onChange={(e) => setCategory(e.target.value as DocumentCategory)}>
          <option value="FIR">FIR (First Information Report)</option>
          <option value="Supporting document">Supporting document (bill, certificate, statement…)</option>
        </Select>
      </Field>

      <div className="mt-4">
        {chosenFile === null ? (
          <UploadDropzone onFile={handleFileChosen} />
        ) : (
          <div className="flex items-center gap-3 rounded-xl border border-line bg-canvas p-3">
            <FileCheck2 className="size-5 shrink-0 text-accent" aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-ink">{chosenFile.name}</p>
              <p className="text-xs text-ink-muted">{formatFileSize(chosenFile.size)}</p>
            </div>
            <button onClick={() => setChosenFile(null)} className="rounded-md p-1 text-ink-muted hover:bg-subtle" aria-label="Remove file">
              <X className="size-4" />
            </button>
          </div>
        )}
        {errorMessage && (
          <p className="mt-2 text-sm text-danger" role="alert">
            {errorMessage}
          </p>
        )}
      </div>

      <Button className="mt-4 w-full" onClick={handleUploadClick} disabled={chosenFile === null}>
        Upload and extract details
      </Button>
    </Card>
  )
}
