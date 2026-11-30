import type { DocumentExtraction, UploadedDocument } from '../../types'
import { Card, SectionHeader } from '../ui/Card'
import { Notice } from '../ui/Notice'

interface ExtractionViewProps {
  document: UploadedDocument
  extraction: DocumentExtraction
}

// Shows the important details and the full extracted text of one document.
export function ExtractionView({ document, extraction }: ExtractionViewProps) {
  return (
    <div className="space-y-4">
      <Notice tone="warning" title="Sample data">
        In this demo the PDF is not read. The details below are sample data for a {document.category === 'FIR' ? 'FIR' : 'supporting document'}.
        Always check details against your original document.
      </Notice>

      <Card className="p-5">
        <SectionHeader title="Important details" description={document.name} />
        <dl className="mt-4 divide-y divide-line">
          {extraction.details.map((detail) => (
            <div key={detail.label} className="grid gap-1 py-2.5 sm:grid-cols-3 sm:gap-4">
              <dt className="text-sm text-ink-muted">{detail.label}</dt>
              <dd className="text-sm text-ink sm:col-span-2">
                {detail.value}
                <span className="ml-2 text-xs text-ink-muted">(page {detail.page})</span>
              </dd>
            </div>
          ))}
        </dl>
      </Card>

      <Card className="p-5">
        <SectionHeader title="Extracted text" />
        {/* whitespace-pre-line keeps the line breaks from the text */}
        <p className="mt-3 rounded-lg bg-subtle p-4 font-mono text-xs leading-relaxed whitespace-pre-line text-ink-soft">
          {extraction.extractedText}
        </p>
      </Card>
    </div>
  )
}
