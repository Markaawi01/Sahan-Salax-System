import { Link } from 'react-router'

export default function OwnerDashboardPage() {
  return (
    <section className="px-6 py-8">
      <h1>Owner Dashboard</h1>
      <nav className="flex flex-col gap-2">
        <Link to="/owner/stadiums">Manage Stadiums</Link>
        <Link to="/owner/bookings">View Bookings</Link>
      </nav>
    </section>
  )
}
