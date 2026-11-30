import { useSearchParams } from 'react-router-dom'
import { AddUpdateForm } from '../components/cases/AddUpdateForm'
import { CaseInfo } from '../components/cases/CaseInfo'
import { HearingList } from '../components/cases/HearingList'
import { UpdateList } from '../components/cases/UpdateList'
import { Card } from '../components/ui/Card'
import { PageHeader } from '../components/ui/PageHeader'
import { StatusBadge } from '../components/ui/StatusBadge'
import { useAppData } from '../context/AppDataContext'
import { isUpcoming } from '../utils/date'
import { cn } from '../utils/format'

/*
 * MODULE 4: CASE TRACKING
 *
 * Left: the list of the user's cases. Right: the selected case's details, upcoming hearings,
 * progress updates (oldest first) and a form to add a new update.
 * The selected case is kept in the URL (/cases?case=case-3), so the dashboard can link to a case.
 * Updates are entered manually — there is no live court tracking.
 */
export function CaseTrackingPage() {
  const { cases, hearings, updates } = useAppData()
  const [searchParams, setSearchParams] = useSearchParams()

  // Use the case from the URL, or the first case if none is given.
  const selectedId = searchParams.get('case') ?? cases[0]?.id
  const selectedCase = cases.find((legalCase) => legalCase.id === selectedId)

  // Upcoming hearings for this case, soonest first.
  const caseHearings = hearings.filter((hearing) => hearing.caseId === selectedId && isUpcoming(hearing.date))
  caseHearings.sort((a, b) => a.date.localeCompare(b.date))

  // Progress updates for this case, in chronological order (oldest first).
  const caseUpdates = updates.filter((update) => update.caseId === selectedId)
  caseUpdates.sort((a, b) => a.date.localeCompare(b.date))

  return (
    <>
      <PageHeader title="Case Tracking" description="See the status of your cases, upcoming hearings and progress updates." />

      <div className="grid gap-6 lg:grid-cols-3">
        {/* List of cases */}
        <Card className="p-3 lg:self-start">
          <ul className="space-y-1">
            {cases.map((legalCase) => (
              <li key={legalCase.id}>
                <button
                  onClick={() => setSearchParams({ case: legalCase.id })}
                  className={cn(
                    'w-full rounded-lg p-3 text-left transition-colors',
                    legalCase.id === selectedId ? 'bg-accent-soft' : 'hover:bg-subtle',
                  )}
                >
                  <span className="block text-sm font-medium text-ink">{legalCase.title}</span>
                  <span className="mt-1 block">
                    <StatusBadge status={legalCase.status} />
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </Card>

        {/* Selected case */}
        <div className="space-y-6 lg:col-span-2">
          {selectedCase ? (
            <>
              <CaseInfo legalCase={selectedCase} />
              <HearingList hearings={caseHearings} />
              <UpdateList updates={caseUpdates} />
              {/* key={...} makes React start a fresh, empty form when another case is selected */}
              <AddUpdateForm key={selectedCase.id} legalCase={selectedCase} />
            </>
          ) : (
            <Card className="p-6 text-sm text-ink-muted">Case not found. Please choose a case from the list.</Card>
          )}
        </div>
      </div>
    </>
  )
}
