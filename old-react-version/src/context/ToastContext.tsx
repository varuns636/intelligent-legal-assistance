import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react'
import { createContext, useContext, useState, type ReactNode } from 'react'
import { cn, createId } from '../utils/format'

type ToastTone = 'success' | 'error' | 'info'
interface Toast {
  id: string
  message: string
  tone: ToastTone
}

interface ToastApi {
  notify: (message: string, tone?: ToastTone) => void
}

const ToastContext = createContext<ToastApi | null>(null)

const icons = { success: CheckCircle2, error: AlertCircle, info: Info }
const tones = {
  success: 'text-success',
  error: 'text-danger',
  info: 'text-accent',
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])

  // Removes one message from the screen.
  function dismiss(id: string) {
    setToasts((oldList) => oldList.filter((toast) => toast.id !== id))
  }

  // Shows a message in the corner, then hides it after 4 seconds.
  // Example: notify('Case created.')  or  notify('Something went wrong.', 'error')
  function notify(message: string, tone: ToastTone = 'success') {
    const id = createId('toast')
    const newToast = { id: id, message: message, tone: tone }
    // slice(-2) keeps only the last 2 old messages, so at most 3 are shown at once.
    setToasts((oldList) => [...oldList.slice(-2), newToast])
    window.setTimeout(() => dismiss(id), 4000)
  }

  return (
    <ToastContext.Provider value={{ notify }}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4 sm:inset-x-auto sm:right-6 sm:bottom-6 sm:items-end"
      >
        {toasts.map((t) => {
          const Icon = icons[t.tone]
          return (
            <div
              key={t.id}
              role="status"
              className="toast-in pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-sm shadow-lg shadow-ink/5"
            >
              <Icon className={cn('mt-0.5 size-4 shrink-0', tones[t.tone])} aria-hidden />
              <p className="flex-1 text-ink">{t.message}</p>
              <button
                onClick={() => dismiss(t.id)}
                className="rounded p-0.5 text-ink-muted hover:text-ink"
                aria-label="Dismiss message"
              >
                <X className="size-4" />
              </button>
            </div>
          )
        })}
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext)
  if (!ctx) throw new Error('useToast must be used inside ToastProvider')
  return ctx
}
