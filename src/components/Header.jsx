import { useState } from 'react'
import { Link, NavLink } from 'react-router'
import { FiMenu, FiX } from 'react-icons/fi'
import { useAuth } from '../context/AuthContext'
import { buttonBaseClass, buttonSizes, buttonVariants } from './ui/Button'

const navLinkClass = ({ isActive }) =>
  `text-sm font-medium transition-colors ${
    isActive ? 'text-primary-700' : 'text-muted hover:text-foreground'
  }`

// Label shown next to the signed-in user's name ("Omar: Owner"). Admins
// aren't advertised anywhere unauthenticated (see the /admin/signin routing
// comment in App.jsx), but once someone IS signed in as one, showing it here
// matches the spirit of "show who's using the system".
const ROLE_LABEL = {
  owner: 'Owner',
  admin: 'Admin',
  customer: 'Customer',
}

// Route-aware nav link shown per resolved role: a customer only ever sees
// "My Bookings", an owner only ever sees "Owner Dashboard", an admin only
// ever sees their own "Admin Dashboard" — never all three regardless of who
// is actually signed in.
function RoleNavLink({ role, className, onClick }) {
  if (role === 'customer') {
    return (
      <NavLink to="/bookings" className={className} onClick={onClick}>
        My Bookings
      </NavLink>
    )
  }
  if (role === 'owner') {
    return (
      <NavLink to="/owner" className={className} onClick={onClick}>
        Owner Dashboard
      </NavLink>
    )
  }
  if (role === 'admin') {
    return (
      <NavLink to="/admin" className={className} onClick={onClick}>
        Admin Dashboard
      </NavLink>
    )
  }
  return null
}

export default function Header() {
  const { user, role, roleLoading, displayName, signOut } = useAuth()
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <header className="border-b border-border bg-surface">
      <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6 lg:px-8">
        <Link to="/" className="flex items-center gap-2 text-lg font-bold text-foreground">
          <span className="flex h-8 w-8 items-center justify-center rounded-md bg-primary-600 text-sm font-bold text-white">
            SS
          </span>
          Sahan Salax
        </Link>

        <nav className="hidden items-center gap-6 md:flex" aria-label="Main navigation">
          <NavLink to="/about" className={navLinkClass}>
            About
          </NavLink>
          <NavLink to="/contact" className={navLinkClass}>
            Contact
          </NavLink>
          <NavLink to="/stadiums" className={navLinkClass}>
            Stadiums
          </NavLink>
          {user ? (
            <>
              {roleLoading ? (
                <span className="text-sm text-muted">Loading…</span>
              ) : (
                <>
                  <RoleNavLink role={role} className={navLinkClass} />
                  {displayName && (
                    <span className="text-sm font-medium text-foreground">
                      {displayName}: <span className="text-muted">{ROLE_LABEL[role]}</span>
                    </span>
                  )}
                </>
              )}
              <button
                type="button"
                onClick={() => signOut()}
                className={`${buttonBaseClass} ${buttonSizes.sm} ${buttonVariants.outline}`}
              >
                Sign Out
              </button>
            </>
          ) : (
            <>
              <NavLink to="/owner/signin" className={navLinkClass}>
                Stadium Owner
              </NavLink>
              <NavLink to="/signin" className={navLinkClass}>
                Sign In
              </NavLink>
              <Link to="/signup" className={`${buttonBaseClass} ${buttonSizes.sm} ${buttonVariants.primary}`}>
                Sign Up
              </Link>
            </>
          )}
        </nav>

        <button
          type="button"
          className="inline-flex items-center justify-center rounded-md p-2 text-foreground hover:bg-neutral-100 md:hidden"
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <FiX className="h-6 w-6" /> : <FiMenu className="h-6 w-6" />}
        </button>
      </div>

      {menuOpen && (
        <nav className="border-t border-border px-4 py-3 md:hidden" aria-label="Main navigation">
          <div className="flex flex-col gap-3">
            <NavLink to="/about" className={navLinkClass} onClick={() => setMenuOpen(false)}>
              About
            </NavLink>
            <NavLink to="/contact" className={navLinkClass} onClick={() => setMenuOpen(false)}>
              Contact
            </NavLink>
            <NavLink to="/stadiums" className={navLinkClass} onClick={() => setMenuOpen(false)}>
              Stadiums
            </NavLink>
            {user ? (
              <>
                {roleLoading ? (
                  <span className="text-sm text-muted">Loading…</span>
                ) : (
                  <>
                    {displayName && (
                      <span className="text-sm font-medium text-foreground">
                        {displayName}: <span className="text-muted">{ROLE_LABEL[role]}</span>
                      </span>
                    )}
                    <RoleNavLink role={role} className={navLinkClass} onClick={() => setMenuOpen(false)} />
                  </>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false)
                    signOut()
                  }}
                  className="text-left text-sm font-medium text-muted hover:text-foreground"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <NavLink to="/owner/signin" className={navLinkClass} onClick={() => setMenuOpen(false)}>
                  Stadium Owner
                </NavLink>
                <NavLink to="/signin" className={navLinkClass} onClick={() => setMenuOpen(false)}>
                  Sign In
                </NavLink>
                <NavLink to="/signup" className={navLinkClass} onClick={() => setMenuOpen(false)}>
                  Sign Up
                </NavLink>
              </>
            )}
          </div>
        </nav>
      )}
    </header>
  )
}
