import { FileText } from 'lucide-react'
import type { UploadedDocument } from '../../types'
import { formatDate } from '../../utils/date'
import { cn, formatFileSize } from '../../utils/format'
import { Badge } from '../ui/Badge'

interface DocumentListProps {
  documents: UploadedDocument[]
  selectedId: string
  onSelect: (document: UploadedDocument) => void
}

// The list of uploaded document names. Clicking one shows its extracted details.
export function DocumentList({ documents, selectedId, onSelect }: DocumentListProps) {
  if (documents.length === 0) {
    return <p className="text-sm text-ink-muted">No documents uploaded yet.</p>
  }

  return (
    <ul className="space-y-2">
      {documents.map((doc) => (
        <li key={doc.id}>
          <button
            onClick={() => onSelect(doc)}
            className={cn(
              'flex w-full items-center gap-3 rounded-xl border p-3 text-left transition-colors',
              doc.id === selectedId ? 'border-accent bg-accent-soft/50' : 'border-line hover:bg-subtle',
            )}
          >
            <FileText className="size-4 shrink-0 text-ink-muted" aria-hidden />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm text-ink">{doc.name}</span>
              <span className="block text-xs text-ink-muted">
                {formatFileSize(doc.sizeBytes)} · {formatDate(doc.uploadedAt)}
              </span>
            </span>
            <Badge tone={doc.category === 'FIR' ? 'accent' : 'neutral'}>{doc.category === 'FIR' ? 'FIR' : 'Supporting'}</Badge>
          </button>
        </li>
      ))}
    </ul>
  )
}
