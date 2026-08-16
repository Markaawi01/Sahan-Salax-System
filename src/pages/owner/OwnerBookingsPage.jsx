import { useCallback, useEffect, useMemo, useState } from 'react'
import { FiCalendar } from 'react-icons/fi'
import Badge from '../../components/ui/Badge'
import Label from '../../components/ui/Label'
import Input from '../../components/ui/Input'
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
import { fetchCurrentOwner } from '../../lib/owners'
import { fetchBookingsByOwner } from '../../lib/bookings'

// Same status vocabulary/labels used elsewhere (BookingConfirmationPage,
// MyBookingsPage) — display only, never hides a row.
const STATUS_BADGE = {
  pending: { label: 'Pending', variant: 'warning' },
  confirmed: { label: 'Confirmed', variant: 'success' },
  cancelled: { label: 'Cancelled', variant: 'error' },
}

// Bookings across the owner's stadium(s), with a single-date filter. The
// owner may have one stadium or several — fetchBookingsByOwner() already
// pools every stadium's bookings into one list (see src/lib/bookings.js),
// so this page doesn't need to loop per stadium.
export default function OwnerBookingsPage() {
  const [bookings, setBookings] = useState([])
  const [status, setStatus] = useState('loading') // loading | error | success
  const [dateFilter, setDateFilter] = useState('')

  const loadBookings = useCallback(() => {
    setStatus('loading')
    fetchCurrentOwner()
      .then((owner) => {
        if (!owner) throw new Error('Not signed in as a stadium owner.')
        return fetchBookingsByOwner(owner.id)
      })
      .then((data) => {
        setBookings(data)
        setStatus('success')
      })
      .catch(() => setStatus('error'))
  }, [])

  useEffect(() => {
    loadBookings()
  }, [loadBookings])

  // Fetched once per load; the date filter itself is applied client-side —
  // this dataset is small-scale for a stadium app, so a second round-trip
  // per date change isn't worth it. Matches against every date in
  // `booking.slots`, not just `booking.date` (the first one) — a recurring
  // booking should still show up when the owner filters to any one of its
  // occurrence dates, not only its earliest.
  const visibleBookings = useMemo(() => {
    if (!dateFilter) return bookings
    return bookings.filter((booking) => booking.slots?.some((slot) => slot.date === dateFilter))
  }, [bookings, dateFilter])

  return (
    <section className="mx-auto max-w-6xl px-6 py-8">
      <header className="mb-6">
        <h1>Bookings</h1>
        <p className="mt-1 text-muted">Bookings across all of your stadiums.</p>
      </header>

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div>
          <Label htmlFor="booking-date-filter">Filter by date</Label>
          <Input
            id="booking-date-filter"
            type="date"
            value={dateFilter}
            onChange={(event) => setDateFilter(event.target.value)}
          />
        </div>
        {dateFilter && (
          <button
            type="button"
            onClick={() => setDateFilter('')}
            className={`${buttonBaseClass} ${buttonSizes.sm} ${buttonVariants.outline}`}
          >
            Clear filter
          </button>
        )}
      </div>

      {status === 'loading' && <LoadingState label="Loading bookings…" />}

      {status === 'error' && (
        <ErrorState
          message="We couldn't load your bookings right now. Please try again."
          onRetry={loadBookings}
        />
      )}

      {status === 'success' && visibleBookings.length === 0 && (
        <EmptyState
          icon={FiCalendar}
          title={dateFilter ? 'No bookings on this date' : 'No bookings yet'}
          message={
            dateFilter
              ? 'Try a different date, or clear the filter to see every booking.'
              : "Once customers book your stadiums, they'll show up here."
          }
        />
      )}

      {status === 'success' && visibleBookings.length > 0 && (
        <Table>
          <TableHead>
            <TableRow>
              <TableHeaderCell>Stadium</TableHeaderCell>
              <TableHeaderCell>Date</TableHeaderCell>
              <TableHeaderCell>Time</TableHeaderCell>
              <TableHeaderCell>Customer</TableHeaderCell>
              <TableHeaderCell>Phone</TableHeaderCell>
              <TableHeaderCell>Status</TableHeaderCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {visibleBookings.map((booking) => {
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
                  <TableCell>{booking.customerInfo?.fullName ?? '—'}</TableCell>
                  <TableCell>{booking.customerInfo?.phone ?? '—'}</TableCell>
                  <TableCell>
                    <Badge variant={statusBadge.variant}>{statusBadge.label}</Badge>
                  </TableCell>
                </TableRow>
              )
            })}
          </TableBody>
        </Table>
      )}
    </section>
  )
}
