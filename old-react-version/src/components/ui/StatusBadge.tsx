import type { CaseStatus } from '../../types'
import { Badge, type BadgeTone } from './Badge'

// Which colour to use for each case status.
const STATUS_COLOURS: Record<CaseStatus, BadgeTone> = {
  'In progress': 'accent',
  'Hearing scheduled': 'warning',
  'Awaiting documents': 'danger',
  Closed: 'neutral',
}

export function StatusBadge({ status }: { status: CaseStatus }) {
  return <Badge tone={STATUS_COLOURS[status]}>{status}</Badge>
}
