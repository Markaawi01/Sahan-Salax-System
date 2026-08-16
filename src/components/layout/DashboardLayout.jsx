import { useState } from 'react'
import { NavLink, useLocation } from 'react-router'
import { FiMenu, FiX } from 'react-icons/fi'
import Header from '../Header'

// Reusable authenticated shell (header + sidebar + content) meant to serve
// the customer account area, the stadium-owner dashboard, and the admin
// area alike. The nav items below are placeholders, not a final information
// architecture — swap them out once that's decided; the shell itself
// doesn't need to change.
const CUSTOMER_NAV = [{ to: '/bookings', label: 'My Bookings' }]

const OWNER_NAV = [
  { to: '/owner', label: 'Overview' },
  { to: '/owner/stadiums', label: 'Manage Stadiums' },
  { to: '/owner/bookings', label: 'Bookings' },
]

const ADMIN_NAV = [
  { to: '/admin', label: 'Owner Approvals' },
  { to: '/admin/reports', label: 'Reports' },
  { to: '/admin/contact-messages', label: 'Contact Messages' },
]

// Renders the same shared <Header /> used by PublicLayout above this shell's
// own sidebar/content, so identity/nav/sign-out are visible everywhere a
// signed-in shell is shown, not just on public pages. Header already ships
// its own mobile menu (main site nav) with its own hamburger button, so the
// bar below is deliberately slimmer than before: it no longer repeats the
// "Sahan Salax" logo/link (Header already provides one) — it exists only to
// open the *section* sidebar (Owner Dashboard's Overview/Manage
// Stadiums/etc, Admin's nav, Customer's My Bookings), a different concern
// from Header's own main-nav toggle.
export default function DashboardLayout({ children }) {
  const location = useLocation()
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const navItems = location.pathname.startsWith('/owner')
    ? OWNER_NAV
    : location.pathname.startsWith('/admin')
      ? ADMIN_NAV
      : CUSTOMER_NAV

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Header />

      <div className="flex flex-1 flex-col md:flex-row">
        <div className="flex items-center justify-between border-b border-border bg-surface px-4 py-3 md:hidden">
          <span className="text-sm font-semibold text-foreground">Menu</span>
          <button
            type="button"
            onClick={() => setSidebarOpen((open) => !open)}
            aria-label={sidebarOpen ? 'Close section navigation' : 'Open section navigation'}
            aria-expanded={sidebarOpen}
            className="rounded-md p-2 text-foreground hover:bg-neutral-100"
          >
            {sidebarOpen ? <FiX className="h-5 w-5" /> : <FiMenu className="h-5 w-5" />}
          </button>
        </div>

        <aside
          className={`w-full shrink-0 border-b border-border bg-surface md:block md:w-64 md:border-b-0 md:border-r ${
            sidebarOpen ? 'block' : 'hidden'
          }`}
        >
          <nav className="flex flex-col gap-1 px-3 py-4" aria-label="Dashboard navigation">
            {navItems.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/admin'}
                onClick={() => setSidebarOpen(false)}
                className={({ isActive }) =>
                  `rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                    isActive
                      ? 'bg-primary-50 text-primary-700'
                      : 'text-muted hover:bg-neutral-100 hover:text-foreground'
                  }`
                }
              >
                {item.label}
              </NavLink>
            ))}
          </nav>
        </aside>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
      </div>
    </div>
  )
}
