import type { ProgressUpdate } from '../../types'
import { formatDateTime } from '../../utils/date'
import { Card, SectionHeader } from '../ui/Card'

// Progress updates in chronological order (oldest first), drawn as a simple vertical timeline.
export function UpdateList({ updates }: { updates: ProgressUpdate[] }) {
  return (
    <Card className="p-5">
      <SectionHeader title="Progress updates" description="Oldest first. Updates are added by you — there is no live court tracking." />
      {updates.length === 0 ? (
        <p className="mt-3 text-sm text-ink-muted">No updates yet.</p>
      ) : (
        <ol className="mt-4 border-l-2 border-line pl-5">
          {updates.map((update) => (
            <li key={update.id} className="relative pb-5 last:pb-0">
              {/* The small dot on the timeline line */}
              <span className="absolute top-1.5 -left-[1.6rem] size-2.5 rounded-full border-2 border-surface bg-accent" aria-hidden />
              <p className="text-xs text-ink-muted">{formatDateTime(update.date)}</p>
              <p className="mt-0.5 text-sm text-ink">{update.note}</p>
            </li>
          ))}
        </ol>
      )}
    </Card>
  )
}
