import { Link } from 'react-router-dom'
import { NAV_ITEMS } from '../layout/navItems'

// A short description for each module's quick link.
const DESCRIPTIONS: Record<string, string> = {
  '/documents': 'Upload your FIR and supporting PDFs',
  '/explanation': 'Ask questions about your documents',
  '/lawyers': 'Find lawyers that suit your case',
  '/cases': 'Status, hearings and progress updates',
}

// Links to the four modules (every menu item except the Dashboard itself).
export function QuickLinks() {
  const moduleLinks = NAV_ITEMS.filter((item) => item.link !== '/')

  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {moduleLinks.map((item, index) => {
        const Icon = item.icon
        return (
          <Link
            key={item.link}
            to={item.link}
            className="rounded-xl border border-line bg-surface p-4 transition-colors hover:border-accent-line hover:bg-accent-soft/40"
          >
            <span className="flex size-10 items-center justify-center rounded-lg bg-accent-soft text-accent">
              <Icon className="size-5" aria-hidden />
            </span>
            <p className="mt-3 text-xs font-medium text-ink-muted">Module {index + 1}</p>
            <p className="text-sm font-semibold text-ink">{item.label}</p>
            <p className="mt-0.5 text-xs text-ink-muted">{DESCRIPTIONS[item.link]}</p>
          </Link>
        )
      })}
    </div>
  )
}
