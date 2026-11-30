import { X } from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { cn } from '../../utils/format'
import { Logo } from './Logo'
import { NAV_ITEMS } from './navItems'

interface SidebarProps {
  mobileOpen: boolean // only used on small screens
  onCloseMobile: () => void
}

/*
 * The left-hand menu.
 * - On large screens (lg:) it is always visible.
 * - On phones it is hidden off-screen (-translate-x-full) and slides in when mobileOpen is true.
 * NavLink (from React Router) tells us whether its link is the current page (isActive),
 * which we use to highlight the active item.
 */
export function Sidebar({ mobileOpen, onCloseMobile }: SidebarProps) {
  return (
    <>
      {/* Dark background behind the menu on phones. Clicking it closes the menu. */}
      {mobileOpen && <div className="fixed inset-0 z-40 bg-ink/30 lg:hidden" onClick={onCloseMobile} aria-hidden />}

      <aside
        aria-label="Main navigation"
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-line bg-surface transition-transform',
          'lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:translate-x-0',
          mobileOpen ? 'translate-x-0' : '-translate-x-full',
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-line px-4">
          <Logo />
          <button onClick={onCloseMobile} className="rounded-lg p-1.5 text-ink-muted hover:bg-subtle lg:hidden" aria-label="Close menu">
            <X className="size-5" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4">
          <ul className="space-y-1">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon
              return (
                <li key={item.link}>
                  <NavLink
                    to={item.link}
                    end={item.link === '/'} // without this, "/" would match every page
                    onClick={onCloseMobile}
                    className={({ isActive }) =>
                      cn(
                        'flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium transition-colors',
                        isActive ? 'bg-accent-soft text-accent-strong' : 'text-ink-soft hover:bg-subtle hover:text-ink',
                      )
                    }
                  >
                    <Icon className="size-[1.15rem] shrink-0" aria-hidden />
                    {item.label}
                  </NavLink>
                </li>
              )
            })}
          </ul>
        </nav>

        <p className="border-t border-line p-4 text-xs leading-relaxed text-ink-muted">
          Frontend demonstration. AI features use sample data until the backend is connected.
        </p>
      </aside>
    </>
  )
}
