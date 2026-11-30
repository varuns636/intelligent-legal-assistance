const ONE_DAY_IN_MS = 24 * 60 * 60 * 1000

// ISO date-time for "N days from now" at the given hour (negative N = in the past).
// Used to create sample data that is always relative to today.
export function daysFromNow(days: number, hour = 10, minute = 0): string {
  const date = new Date(Date.now() + days * ONE_DAY_IN_MS)
  date.setHours(hour, minute, 0, 0)
  return date.toISOString()
}

// "24 Nov 2026"
export function formatDate(isoDate: string): string {
  return new Date(isoDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })
}

// "24 Nov 2026, 10:30 am"
export function formatDateTime(isoDate: string): string {
  return new Date(isoDate).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  })
}

// true if the date is today or later.
export function isUpcoming(isoDate: string): boolean {
  const startOfToday = new Date()
  startOfToday.setHours(0, 0, 0, 0)
  return new Date(isoDate).getTime() >= startOfToday.getTime()
}

// Turns a date into "Today", "Tomorrow" or "In 5 days".
export function daysUntil(isoDate: string): string {
  const target = new Date(isoDate)
  target.setHours(0, 0, 0, 0)
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const days = Math.round((target.getTime() - today.getTime()) / ONE_DAY_IN_MS)
  if (days === 0) return 'Today'
  if (days === 1) return 'Tomorrow'
  return 'In ' + days + ' days'
}
