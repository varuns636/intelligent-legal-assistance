import { LogOut, Menu } from 'lucide-react'
import { useLocation } from 'react-router-dom'
import { useAppData } from '../../context/AppDataContext'
import { Button } from '../ui/Button'
import { NAV_ITEMS } from './navItems'

// The bar at the top of every page: menu button (phones), page name, user name and Log out.
export function Topbar({ onOpenMenu }: { onOpenMenu: () => void }) {
  const { userName, logout } = useAppData()
  const { pathname } = useLocation()

  // Find the menu item for the current URL to show its name, e.g. "Case Tracking".
  const currentItem = NAV_ITEMS.find((item) => item.link === pathname)
  const pageName = currentItem ? currentItem.label : ''

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-line bg-surface px-4 sm:px-6">
      <button onClick={onOpenMenu} className="-ml-1 rounded-lg p-2 text-ink-soft hover:bg-subtle lg:hidden" aria-label="Open menu">
        <Menu className="size-5" />
      </button>
      <p className="flex-1 truncate text-sm font-medium text-ink">{pageName}</p>
      <span className="hidden text-sm text-ink-muted sm:inline">Signed in as {userName}</span>
      <Button variant="ghost" size="sm" onClick={logout} icon={<LogOut className="size-4" />}>
        Log out
      </Button>
    </header>
  )
}
