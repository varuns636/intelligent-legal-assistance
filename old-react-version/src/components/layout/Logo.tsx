import { Scale } from 'lucide-react'

export function Logo({ compact }: { compact?: boolean }) {
  return (
    <div className="flex items-center gap-2.5">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-accent text-white">
        <Scale className="size-4.5" aria-hidden />
      </span>
      {!compact && (
        <span className="leading-tight">
          <span className="block font-serif text-[0.95rem] font-semibold text-ink">Intelligent Legal</span>
          <span className="block text-xs text-ink-muted">Assistance</span>
        </span>
      )}
    </div>
  )
}
