import { FileUp } from 'lucide-react'
import { useRef, useState, type DragEvent } from 'react'
import { cn } from '../../utils/format'
import { Button } from '../ui/Button'

// A box where the user can drag and drop a PDF, or click "Browse files" to choose one.
export function UploadDropzone({ onFile }: { onFile: (file: File) => void }) {
  // useRef gives us access to the hidden <input type="file"> so the button can open it.
  const inputRef = useRef<HTMLInputElement>(null)
  // true while a file is being dragged over the box (used to change its colour).
  const [dragging, setDragging] = useState(false)

  // Runs when the user lets go of a dragged file over the box.
  function handleDrop(event: DragEvent) {
    event.preventDefault() // stop the browser from opening the PDF itself
    setDragging(false)
    const droppedFiles = event.dataTransfer.files
    if (droppedFiles.length > 0) {
      onFile(droppedFiles[0]) // we only use the first file
    }
  }

  return (
    <div
      onDragOver={(event) => {
        event.preventDefault() // needed so that dropping is allowed
        setDragging(true)
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={handleDrop}
      className={cn(
        'flex flex-col items-center rounded-xl border-2 border-dashed px-6 py-8 text-center transition-colors',
        dragging ? 'border-accent bg-accent-soft/60' : 'border-line-strong bg-canvas',
      )}
    >
      <FileUp className="size-6 text-accent" aria-hidden />
      <p className="mt-3 text-sm font-medium text-ink">Drag and drop a PDF here</p>
      <p className="mt-1 text-xs text-ink-muted">PDF only · up to 10 MB</p>
      <Button variant="secondary" size="sm" className="mt-4" onClick={() => inputRef.current?.click()}>
        Browse files
      </Button>
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,application/pdf"
        className="sr-only"
        tabIndex={-1}
        aria-label="Choose a PDF to upload"
        onChange={(event) => {
          const pickedFiles = event.target.files
          if (pickedFiles && pickedFiles.length > 0) {
            onFile(pickedFiles[0])
          }
          event.target.value = '' // reset, so choosing the same file again still works
        }}
      />
    </div>
  )
}
