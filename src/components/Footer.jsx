import { Link } from 'react-router'

export default function Footer() {
  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-6 text-sm text-muted sm:flex-row sm:px-6 lg:px-8">
        <p>© {new Date().getFullYear()} Sahan Salax Management System</p>
        <nav className="flex items-center gap-4" aria-label="Footer navigation">
          <Link to="/about" className="hover:text-foreground">
            About
          </Link>
          <Link to="/contact" className="hover:text-foreground">
            Contact
          </Link>
          <Link to="/stadiums" className="hover:text-foreground">
            Stadiums
          </Link>
          <Link to="/signin" className="hover:text-foreground">
            Sign In
          </Link>
        </nav>
      </div>
    </footer>
  )
}
