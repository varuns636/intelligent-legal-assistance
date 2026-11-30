import type { LegalCase } from '../../types'
import { formatDate } from '../../utils/date'
import { Card } from '../ui/Card'
import { StatusBadge } from '../ui/StatusBadge'

// The main details of one case.
export function CaseInfo({ legalCase }: { legalCase: LegalCase }) {
  const rows = [
    { label: 'Category', value: legalCase.category },
    { label: 'Reference number', value: legalCase.referenceNumber },
    { label: 'Handled by', value: legalCase.court },
    { label: 'Location', value: legalCase.location },
    { label: 'Filed on', value: formatDate(legalCase.filedOn) },
  ]

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h2 className="font-serif text-xl font-semibold text-ink">{legalCase.title}</h2>
        <StatusBadge status={legalCase.status} />
      </div>
      <p className="mt-2 text-sm leading-relaxed text-ink-soft">{legalCase.description}</p>
      <dl className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {rows.map((row) => (
          <div key={row.label}>
            <dt className="text-xs text-ink-muted">{row.label}</dt>
            <dd className="text-sm text-ink">{row.value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  )
}
