import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router'
import { FiCalendar } from 'react-icons/fi'
import Badge from '../../components/ui/Badge'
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
import { buttonBaseClass, buttonSizes, buttonVariants } from '../../components/ui/Button'
import BookingDatesCell from '../../components/booking/BookingDatesCell'
import { fetchBookingsByCustomer } from '../../lib/bookings'

const SHORT_DATE_LABEL = new Intl.DateTimeFormat('en-US', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

// Same status vocabulary/labels as BookingConfirmationPage — `status` is
// purely a display label here (see fetchBookingsByCustomer's comment); it
// never hides a booking from this list.
const STATUS_BADGE = {
  pending: { label: 'Pending', variant: 'warning' },
  confirmed: { label: 'Confirmed', variant: 'success' },
  cancelled: { label: 'Cancelled', variant: 'error' },
}

function formatCreatedAt(value) {
  if (!value) return '—'
  return SHORT_DATE_LABEL.format(new Date(value))
}

// Customer account: booking status and booking history. Only reachable once
// signed in (ProtectedRoute on /bookings), so "no bookings yet" here is
// always distinct from "not signed in" — never conflate the two.
export default function MyBookingsPage() {
  const [bookings, setBookings] = useState([])
  const [status, setStatus] = useState('loading') // loading | error | success

  const loadBookings = useCallback(() => {
    setStatus('loading')
    fetchBookingsByCustomer()
      .then((data) => {
        setBookings(data)
        setStatus('success')
      })
      .catch(() => setStatus('error'))
  }, [])

  useEffect(() => {
    loadBookings()
  }, [loadBookings])

  return (
    <section className="mx-auto max-w-5xl px-6 py-8">
      <header className="mb-6">
        <h1>My Bookings</h1>
        <p className="mt-1 text-muted">Your booking history and status.</p>
      </header>

      {status === 'loading' && <LoadingState label="Loading your bookings…" />}

      {status === 'error' && (
        <ErrorState
          message="We couldn't load your bookings right now. Please try again."
          onRetry={loadBookings}
        />
      )}

      {status === 'success' && bookings.length === 0 && (
        <EmptyState
          icon={FiCalendar}
          title="No bookings yet"
          message="Once you book a stadium, it will show up here."
          action={
            <Link to="/stadiums" className={`${buttonBaseClass} ${buttonSizes.sm} ${buttonVariants.primary}`}>
              Browse stadiums
            </Link>
          }
        />
      )}

      {status === 'success' && bookings.length > 0 && (
        <Table>
          <TableHead>
            <TableRow>
              <TableHeaderCell>Stadium</TableHeaderCell>
              <TableHeaderCell>Date</TableHeaderCell>
              <TableHeaderCell>Time</TableHeaderCell>
              <TableHeaderCell>Status</TableHeaderCell>
              <TableHeaderCell>Booked on</TableHeaderCell>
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
                    {booking.stadiumName ?? '—'}
                  </TableCell>
                  <TableCell>
                    <BookingDatesCell slots={booking.slots} />
                  </TableCell>
                  <TableCell>{booking.label ?? '—'}</TableCell>
                  <TableCell>
                    <Badge variant={statusBadge.variant}>{statusBadge.label}</Badge>
                  </TableCell>
                  <TableCell className="text-muted">{formatCreatedAt(booking.createdAt)}</TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      )}
    </section>
  )
}
