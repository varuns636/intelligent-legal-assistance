import { useEffect, useState } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import { useAppData } from '../../context/AppDataContext'
import { Sidebar } from './Sidebar'
import { Topbar } from './Topbar'

/*
 * The frame around every page: sidebar on the left, top bar above, page content in the middle.
 * <Outlet /> is where React Router puts the current page (Dashboard, Document Upload, …).
 *
 * If nobody is logged in, the user is sent to the login page instead.
 */
export function AppLayout() {
  const { userName, resetDemoData } = useAppData()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const { pathname } = useLocation()

  // Scroll back to the top whenever the page changes.
  useEffect(() => {
    window.scrollTo(0, 0)
  }, [pathname])

  if (userName === '') {
    return <Navigate to="/login" replace />
  }

  return (
    <div className="flex min-h-screen">
      <Sidebar mobileOpen={mobileMenuOpen} onCloseMobile={() => setMobileMenuOpen(false)} />
      <div className="flex min-w-0 flex-1 flex-col">
        <Topbar onOpenMenu={() => setMobileMenuOpen(true)} />
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">
          <Outlet />
        </main>
        <footer className="flex flex-col items-center justify-between gap-2 border-t border-line px-4 py-4 text-xs text-ink-muted sm:flex-row sm:px-6">
          <span>Information here is general and is not a substitute for advice from a qualified lawyer.</span>
          <button onClick={resetDemoData} className="font-medium text-accent hover:text-accent-strong">
            Reset demo data
          </button>
        </footer>
      </div>
    </div>
  )
}
