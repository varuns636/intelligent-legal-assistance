import { CalendarClock, FileText } from 'lucide-react'
import { Link } from 'react-router-dom'
import { QuickLinks } from '../components/dashboard/QuickLinks'
import { Card, SectionHeader } from '../components/ui/Card'
import { PageHeader } from '../components/ui/PageHeader'
import { StatusBadge } from '../components/ui/StatusBadge'
import { useAppData } from '../context/AppDataContext'
import { daysUntil, formatDate, formatDateTime, isUpcoming } from '../utils/date'
import { formatFileSize } from '../utils/format'

// The home page: a short overview of the four modules.
export function DashboardPage() {
  const { userName, cases, hearings, documents, getCase } = useAppData()

  // The next hearing: keep only future hearings, sort soonest first, take the first one.
  const upcomingHearings = hearings.filter((hearing) => isUpcoming(hearing.date))
  upcomingHearings.sort((a, b) => a.date.localeCompare(b.date))
  const nextHearing = upcomingHearings[0] // undefined if there are none

  // The three most recently uploaded documents.
  const recentDocuments = [...documents].sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt)).slice(0, 3)

  return (
    <div className="space-y-6">
      <PageHeader title={'Welcome, ' + userName} description="An overview of your cases, documents and hearings." />

      {/* min-w-0 on the cards lets long titles shrink (and be cut off with "…") on small screens */}
      <div className="grid gap-6 lg:grid-cols-3">
        {/* Total cases + status of each case */}
        <Card className="min-w-0 p-5 lg:col-span-2">
          <SectionHeader
            title={'Your cases (' + cases.length + ')'}
            description="Current status of each case"
            action={
              <Link to="/cases" className="text-sm font-medium text-accent hover:text-accent-strong">
                Open Case Tracking
              </Link>
            }
          />
          <ul className="mt-4 divide-y divide-line">
            {cases.map((legalCase) => (
              <li key={legalCase.id}>
                <Link to={'/cases?case=' + legalCase.id} className="-mx-2 flex items-center justify-between gap-3 rounded-lg px-2 py-3 hover:bg-subtle">
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-medium text-ink">{legalCase.title}</span>
                    <span className="block text-xs text-ink-muted">{legalCase.referenceNumber}</span>
                  </span>
                  <StatusBadge status={legalCase.status} />
                </Link>
              </li>
            ))}
          </ul>
        </Card>

        {/* Next hearing */}
        <Card className="min-w-0 p-5">
          <SectionHeader title="Upcoming hearing" />
          {nextHearing ? (
            <div className="mt-4 rounded-xl border border-warning/25 bg-warning-soft p-4">
              <p className="flex items-center gap-2 text-sm font-semibold text-warning">
                <CalendarClock className="size-4" aria-hidden /> {daysUntil(nextHearing.date)}
              </p>
              <p className="mt-2 text-sm font-medium text-ink">{formatDateTime(nextHearing.date)}</p>
              <p className="text-sm text-ink-soft">{nextHearing.place}</p>
              <p className="mt-2 text-xs text-ink-muted">{getCase(nextHearing.caseId)?.title}</p>
            </div>
          ) : (
            <p className="mt-4 text-sm text-ink-muted">No upcoming hearings.</p>
          )}
        </Card>
      </div>

      {/* Recent documents */}
      <Card className="p-5">
        <SectionHeader
          title="Recently uploaded documents"
          action={
            <Link to="/documents" className="text-sm font-medium text-accent hover:text-accent-strong">
              Upload a document
            </Link>
          }
        />
        {recentDocuments.length === 0 ? (
          <p className="mt-4 text-sm text-ink-muted">No documents uploaded yet.</p>
        ) : (
          <ul className="mt-4 grid gap-3 sm:grid-cols-3">
            {recentDocuments.map((doc) => (
              <li key={doc.id} className="flex items-start gap-3 rounded-xl border border-line p-3">
                <FileText className="mt-0.5 size-4 shrink-0 text-ink-muted" aria-hidden />
                <span className="min-w-0">
                  <span className="block truncate text-sm text-ink">{doc.name}</span>
                  <span className="block text-xs text-ink-muted">
                    {doc.category} · {formatFileSize(doc.sizeBytes)} · {formatDate(doc.uploadedAt)}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <section>
        <h2 className="mb-3 text-base font-semibold text-ink">Project modules</h2>
        <QuickLinks />
      </section>
    </div>
  )
}
