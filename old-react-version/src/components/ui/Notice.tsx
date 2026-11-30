import { AlertTriangle, Info, ShieldAlert } from 'lucide-react'
import type { ReactNode } from 'react'
import { cn } from '../../utils/format'

type Tone = 'info' | 'warning' | 'caution'

const styles: Record<Tone, { wrap: string; icon: typeof Info }> = {
  info: { wrap: 'border-accent-line bg-accent-soft text-accent-strong', icon: Info },
  warning: { wrap: 'border-warning/25 bg-warning-soft text-warning', icon: AlertTriangle },
  caution: { wrap: 'border-line bg-subtle text-ink-soft', icon: ShieldAlert },
}

export function Notice({
  tone = 'info',
  title,
  children,
  className,
}: {
  tone?: Tone
  title?: string
  children: ReactNode
  className?: string
}) {
  const { wrap, icon: Icon } = styles[tone]
  return (
    <div role="note" className={cn('flex gap-3 rounded-xl border px-4 py-3 text-sm', wrap, className)}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="leading-relaxed">
        {title && <p className="font-semibold">{title}</p>}
        <div className={cn(title && 'mt-0.5', 'opacity-95')}>{children}</div>
      </div>
    </div>
  )
}
