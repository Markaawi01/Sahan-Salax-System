import { useCallback, useEffect, useMemo, useState } from 'react'
import { FiCalendar, FiUsers } from 'react-icons/fi'
import Badge from '../../components/ui/Badge'
import Card, { CardBody } from '../../components/ui/Card'
import LoadingState from '../../components/ui/LoadingState'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'
import Table, {
  TableBody,
  TableCell,
  TableHead,
  TableHeaderCell,
  TableRow,
} from '../../components/ui/Table'
import BookingDatesCell from '../../components/booking/BookingDatesCell'
import { fetchAllBookingsForAdmin } from '../../lib/bookings'
import { fetchAllStadiumsForAdmin } from '../../lib/admins'
import { formatStadiumPrice } from '../../lib/stadiums'

// Same status vocabulary/labels used elsewhere (MyBookingsPage,
// OwnerBookingsPage, BookingConfirmationPage) — display only, never hides a
// row.
const STATUS_BADGE = {
  pending: { label: 'Pending', variant: 'warning' },
  confirmed: { label: 'Confirmed', variant: 'success' },
  cancelled: { label: 'Cancelled', variant: 'error' },
}

// A single number + label, no plot — nothing to compute a categorical/
// sequential palette for. Value stays in the plain foreground text token,
// exactly like every other number in this app (never a series color).
function StatTile({ icon: Icon, label, value }) {
  return (
    <Card>
      <CardBody className="flex items-center gap-4">
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-primary-50 text-primary-700">
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <div>
          <p className="text-2xl font-semibold text-foreground">{value}</p>
          <p className="text-sm text-muted">{label}</p>
        </div>
      </CardBody>
    </Card>
  )
}

// Admin reporting: system-wide stats, every booking, and every stadium.
// Both fetches rely on server-side admin-only RLS policies
// (bookings_select_admin, owners_select_admin — see supabase/schema.sql) to
// actually return everything; this page is purely the display layer.
export default function AdminReportsPage() {
  const [bookings, setBookings] = useState([])
  const [stadiums, setStadiums] = useState([])
  const [status, setStatus] = useState('loading') // loading | error | success

  const load = useCallback(() => {
    setStatus('loading')
    Promise.all([fetchAllBookingsForAdmin(), fetchAllStadiumsForAdmin()])
      .then(([bookingsData, stadiumsData]) => {
        setBookings(bookingsData)
        setStadiums(stadiumsData)
        setStatus('success')
      })
      .catch(() => setStatus('error'))
  }, [])

  useEffect(() => {
    load()
  }, [load])

  // "Active" bookings = status 'confirmed' (there is no separate
  // in-progress/upcoming distinction yet — see create_booking() in
  // supabase/schema.sql, every new booking lands as 'confirmed' directly).
  const activeBookings = useMemo(() => bookings.filter((booking) => booking.status === 'confirmed'), [
    bookings,
  ])
  const activeCustomerCount = useMemo(
    () => new Set(activeBookings.map((booking) => booking.customerId).filter(Boolean)).size,
    [activeBookings],
  )

  if (status === 'loading') {
    return (
      <section className="mx-auto max-w-6xl px-6 py-8">
        <LoadingState label="Loading reports…" />
      </section>
    )
  }

  if (status === 'error') {
    return (
      <section className="mx-auto max-w-6xl px-6 py-8">
        <ErrorState message="We couldn't load reports right now. Please try again." onRetry={load} />
      </section>
    )
  }

  return (
    <section className="mx-auto max-w-6xl px-6 py-8">
      <header className="mb-6">
        <h1>Reports</h1>
        <p className="mt-1 text-muted">System-wide bookings and stadiums, across every owner.</p>
      </header>

      <div className="mb-8 grid gap-4 sm:grid-cols-2">
        <StatTile icon={FiCalendar} label="Active bookings" value={activeBookings.length} />
        <StatTile icon={FiUsers} label="Customers with an active booking" value={activeCustomerCount} />
      </div>

      <div className="mb-10">
        <h2 className="mb-3 text-lg font-semibold text-foreground">All bookings</h2>
        {bookings.length === 0 ? (
          <EmptyState icon={FiCalendar} title="No bookings yet" message="Bookings will show up here once customers start booking." />
        ) : (
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>Customer</TableHeaderCell>
                <TableHeaderCell>Stadium</TableHeaderCell>
                <TableHeaderCell>Date</TableHeaderCell>
                <TableHeaderCell>Time</TableHeaderCell>
                <TableHeaderCell>Status</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {bookings.map((booking) => {
                const statusBadge = STATUS_BADGE[booking.status] ?? {
                  label: booking.status,
                  variant: 'neutral',
                }
                return (
                  <TableRow key={booking.id}>
                    <TableCell className="font-medium text-foreground">
                      {booking.customerInfo?.fullName ?? '—'}
                    </TableCell>
                    <TableCell>{booking.stadiumName ?? '—'}</TableCell>
                    <TableCell>
                      <BookingDatesCell slots={booking.slots} />
                    </TableCell>
                    <TableCell>{booking.label ?? '—'}</TableCell>
                    <TableCell>
                      <Badge variant={statusBadge.variant}>{statusBadge.label}</Badge>
                    </TableCell>
                  </TableRow>
                )
              })}
            </TableBody>
          </Table>
        )}
      </div>

      <div>
        <h2 className="mb-3 text-lg font-semibold text-foreground">All stadiums</h2>
        {stadiums.length === 0 ? (
          <EmptyState title="No stadiums yet" message="Stadiums will show up here once owners start adding them." />
        ) : (
          <Table>
            <TableHead>
              <TableRow>
                <TableHeaderCell>Name</TableHeaderCell>
                <TableHeaderCell>Owner</TableHeaderCell>
                <TableHeaderCell>Type</TableHeaderCell>
                <TableHeaderCell>Capacity</TableHeaderCell>
                <TableHeaderCell>Price</TableHeaderCell>
                <TableHeaderCell>Location</TableHeaderCell>
                <TableHeaderCell>Bookings</TableHeaderCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {stadiums.map((stadium) => (
                <TableRow key={stadium.id}>
                  <TableCell className="font-medium text-foreground">{stadium.name}</TableCell>
                  <TableCell>{stadium.owners?.full_name || '—'}</TableCell>
                  <TableCell>{stadium.stadium_type || '—'}</TableCell>
                  <TableCell>{stadium.capacity ?? '—'}</TableCell>
                  <TableCell>{formatStadiumPrice(stadium.price) ?? '—'}</TableCell>
                  <TableCell>{stadium.location || '—'}</TableCell>
                  <TableCell>
                    {stadium.accepting_bookings === false ? (
                      <Badge variant="warning">Paused</Badge>
                    ) : (
                      <Badge variant="success">Accepting</Badge>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </section>
  )
}
