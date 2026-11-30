import { CalendarClock } from 'lucide-react'
import type { Hearing } from '../../types'
import { daysUntil, formatDateTime } from '../../utils/date'
import { Badge } from '../ui/Badge'
import { Card, SectionHeader } from '../ui/Card'

// Upcoming hearing dates for the selected case (already filtered and sorted by the page).
export function HearingList({ hearings }: { hearings: Hearing[] }) {
  return (
    <Card className="p-5">
      <SectionHeader title="Upcoming hearings" />
      {hearings.length === 0 ? (
        <p className="mt-3 text-sm text-ink-muted">No upcoming hearings. You can add one with a progress update.</p>
      ) : (
        <ul className="mt-3 space-y-3">
          {hearings.map((hearing) => (
            <li key={hearing.id} className="flex gap-3 rounded-xl border border-line p-3">
              <CalendarClock className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
              <div className="min-w-0">
                <p className="flex flex-wrap items-center gap-2 text-sm font-medium text-ink">
                  {formatDateTime(hearing.date)}
                  <Badge tone="warning">{daysUntil(hearing.date)}</Badge>
                </p>
                <p className="text-sm text-ink-soft">{hearing.purpose}</p>
                <p className="text-xs text-ink-muted">{hearing.place}</p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Card>
  )
}
