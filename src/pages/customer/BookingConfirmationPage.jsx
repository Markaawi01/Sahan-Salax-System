import { useCallback, useEffect, useState } from 'react'
import { Link, useLocation, useParams } from 'react-router'
import { FiCheckCircle, FiCalendar } from 'react-icons/fi'
import Badge from '../../components/ui/Badge'
import LoadingState from '../../components/ui/LoadingState'
import ErrorState from '../../components/ui/ErrorState'
import EmptyState from '../../components/ui/EmptyState'
import Card, { CardBody, CardHeader } from '../../components/ui/Card'
import { buttonBaseClass, buttonSizes, buttonVariants } from '../../components/ui/Button'
import { fetchBookingById } from '../../lib/bookings'
import { formatStadiumPrice } from '../../lib/stadiums'

const FULL_DATE_LABEL = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

// Labels/colors for the RPC's per-date `results` (see createRecurringBooking
// in src/lib/bookings.js) — only shown when that router state is available
// (see the `results` derivation below). Distinct from STATUS_BADGE (a
// booking's overall `status`); this is per-date outcome vocabulary from
// create_recurring_booking() in supabase/schema.sql.
const RESULT_BADGE = {
  booked: { label: 'Confirmed', variant: 'success' },
  already_booked: { label: 'Already booked', variant: 'error' },
  outside_hours: { label: 'Outside hours', variant: 'warning' },
  not_available: { label: 'Not available', variant: 'warning' },
  slot_mismatch: { label: 'Time changed', variant: 'warning' },
}

// A booking's `status` comes straight from the `bookings` table — every
// booking created by BookingDetailsPage now lands as 'confirmed' directly
// (see create_booking() in supabase/schema.sql; there is no owner-approval
// step per booking, only owner *accounts* require admin approval). This map
// exists purely for label/color, not to invent new statuses; unrecognized
// values still render (as a neutral badge with the raw value) rather than
// disappearing.
const STATUS_BADGE = {
  pending: { label: 'Pending', variant: 'warning' },
  confirmed: { label: 'Confirmed', variant: 'success' },
  cancelled: { label: 'Cancelled', variant: 'error' },
}

// `bookings.booking_type` (see supabase/schema.sql) is the source of truth
// for this label — 'one_time' is the column's own default value. Kept
// separate from `isRecurring` below (which drives layout — single Date row
// vs. the multi-date list — off `slots.length` instead): a recurring
// booking that only ended up with one surviving date should still say
// "Recurring" here even though it displays like a one-time booking's single
// date, since that's what it actually is.
const BOOKING_TYPE_LABEL = {
  recurring: 'Recurring (weekly)',
  one_time: 'One-time booking',
  monthly: 'Monthly booking',
}

// Headline copy per status, so a 'confirmed' booking never reads as "still
// awaiting something" next to its green badge. Falls back to generic
// wording for any other/future status rather than assuming one.
const HEADLINE_COPY = {
  confirmed: {
    title: 'Booking Confirmed',
    message: 'Your booking is confirmed. We look forward to seeing you on the pitch.',
  },
  pending: {
    title: 'Booking Received',
    message: 'Your booking has been submitted and is awaiting confirmation from the stadium.',
  },
  cancelled: {
    title: 'Booking Cancelled',
    message: 'This booking has been cancelled.',
  },
}

function formatDateLabel(dateIso) {
  if (!dateIso) return null
  return FULL_DATE_LABEL.format(new Date(`${dateIso}T00:00:00`))
}

// Booking flow step: Booking Confirmation. Reached after BookingDetailsPage
// successfully creates a booking via createBooking() (src/lib/bookings.js)
// and navigates here with the real booking id in the URL — this page always
// fetches the booking fresh via fetchBookingById() rather than trusting
// router state, so a reload/shared link still works.
export default function BookingConfirmationPage() {
  const { bookingId } = useParams()
  const location = useLocation()

  const [booking, setBooking] = useState(null)
  const [status, setStatus] = useState('loading') // loading | error | success

  // Per-date `results` from create_recurring_booking() (see
  // BookingDetailsPage's navigate() call) — only present on the navigation
  // that immediately follows creating a recurring booking, never on a
  // refresh/shared link. Guarded by bookingId so state left over from a
  // different booking's navigation is never misread as this one's. When
  // absent, the baseline below (every date in `booking.slots`) is still a
  // complete, accurate "what got confirmed" answer on its own — every slot
  // that made it into booking_slots succeeded, by definition.
  const results = location.state?.bookingId === bookingId ? location.state?.results : null

  const loadBooking = useCallback(() => {
    setStatus('loading')
    fetchBookingById(bookingId)
      .then((data) => {
        setBooking(data)
        setStatus('success')
      })
      .catch(() => {
        setStatus('error')
      })
  }, [bookingId])

  useEffect(() => {
    loadBooking()
  }, [loadBooking])

  if (status === 'loading') {
    return (
      <section className="mx-auto max-w-2xl px-4 py-8 sm:px-6 lg:px-8">
        <LoadingState label="Loading your booking…" />
      </section>
    )
  }

  if (status === 'error') {
    return (
      <section className="mx-auto max-w-2xl px-4 py-8 sm:px-6 lg:px-8">
        <ErrorState
          message="We couldn't load this booking right now. Please try again."
          onRetry={loadBooking}
        />
      </section>
    )
  }

  if (!booking) {
    return (
      <section className="mx-auto max-w-2xl px-4 py-8 sm:px-6 lg:px-8">
        <EmptyState
          icon={FiCalendar}
          title="Booking not found"
          message="This booking may have been removed or the link is incorrect."
          action={
            <Link to="/stadiums" className={`${buttonBaseClass} ${buttonSizes.sm} ${buttonVariants.outline}`}>
              Browse stadiums
            </Link>
          }
        />
      </section>
    )
  }

  const statusBadge = STATUS_BADGE[booking.status] ?? { label: booking.status, variant: 'neutral' }
  const headline = HEADLINE_COPY[booking.status] ?? {
    title: 'Booking Received',
    message: 'Your booking has been submitted.',
  }
  const isRecurring = booking.slots.length > 1
  const bookingTypeLabel = BOOKING_TYPE_LABEL[booking.bookingType] ?? 'One-time booking'
  const formattedPrice = formatStadiumPrice(booking.stadiumPrice)
  const formattedTotal =
    booking.stadiumPrice !== null && booking.stadiumPrice !== undefined
      ? formatStadiumPrice(Number(booking.stadiumPrice) * booking.slots.length)
      : null

  return (
    <section className="mx-auto max-w-2xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-col items-center gap-2 text-center">
        <FiCheckCircle className="h-12 w-12 text-success" aria-hidden="true" />
        <h1>{headline.title}</h1>
        <p className="max-w-sm text-sm text-muted">{headline.message}</p>
      </div>

      <Card className="mt-6">
        <CardHeader className="flex items-center justify-between gap-3">
          <h3 className="text-base font-semibold text-foreground">Booking Summary</h3>
          <Badge variant={statusBadge.variant}>{statusBadge.label}</Badge>
        </CardHeader>
        <CardBody className="flex flex-col gap-3">
          <SummaryRow label="Booking ID" value={booking.id} />
          <SummaryRow label="Stadium" value={booking.stadiumName} />
          {!isRecurring && <SummaryRow label="Date" value={formatDateLabel(booking.date)} />}
          <SummaryRow label="Time" value={booking.label} />
          <SummaryRow label="Booking type" value={bookingTypeLabel} />
          {formattedPrice && (
            <SummaryRow label={isRecurring ? 'Price per session' : 'Price'} value={formattedPrice} />
          )}
          {isRecurring && formattedTotal && (
            <SummaryRow
              label={`Total (${booking.slots.length} × ${formattedPrice})`}
              value={<span className="text-base font-semibold">{formattedTotal}</span>}
            />
          )}

          {isRecurring && (
            <div className="mt-1 border-t border-border pt-3">
              <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted">
                Dates ({booking.slots.length} confirmed
                {results ? ` of ${results.length} requested` : ''})
              </p>
              <DatesList slots={booking.slots} results={results} />
            </div>
          )}

          <div className="mt-2 border-t border-border pt-3">
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted">
              Customer information
            </p>
            <div className="flex flex-col gap-3">
              <SummaryRow label="Full name" value={booking.customerInfo?.fullName} />
              <SummaryRow label="Phone" value={booking.customerInfo?.phone} />
              {booking.customerInfo?.notes && (
                <SummaryRow label="Notes" value={booking.customerInfo.notes} />
              )}
            </div>
          </div>
        </CardBody>
      </Card>

      <div className="mt-6 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
        <Link to="/bookings" className={`${buttonBaseClass} ${buttonSizes.md} ${buttonVariants.primary}`}>
          View my bookings
        </Link>
        <Link to="/stadiums" className={`${buttonBaseClass} ${buttonSizes.md} ${buttonVariants.outline}`}>
          Browse more stadiums
        </Link>
      </div>
    </section>
  )
}

function SummaryRow({ label, value }) {
  return (
    <div className="flex items-start justify-between gap-4 text-sm">
      <span className="shrink-0 text-muted">{label}</span>
      <span className="break-words text-right font-medium text-foreground">{value ?? '—'}</span>
    </div>
  )
}

// Every date in a recurring booking's series. With `results` (only present
// right after creation — see the comment above `results`), shows every
// requested date, including ones that did NOT make it in, each labeled with
// why. Without it (e.g. after a refresh), falls back to the baseline that's
// always re-derivable from the booking itself: every date in `slots` DID
// succeed, by definition of having a booking_slots row at all.
function DatesList({ slots, results }) {
  if (results && results.length > 0) {
    return (
      <ul className="flex flex-col gap-2">
        {results.map((result) => {
          const badge = RESULT_BADGE[result.status] ?? { label: result.status, variant: 'neutral' }
          return (
            <li key={result.date} className="flex items-center justify-between gap-3 text-sm">
              <span className="text-foreground">{formatDateLabel(result.date)}</span>
              <Badge variant={badge.variant}>{badge.label}</Badge>
            </li>
          )
        })}
      </ul>
    )
  }

  return (
    <ul className="flex flex-col gap-2">
      {slots.map((slot) => (
        <li key={slot.date} className="flex items-center justify-between gap-3 text-sm">
          <span className="text-foreground">{formatDateLabel(slot.date)}</span>
          <Badge variant="success">Confirmed</Badge>
        </li>
      ))}
    </ul>
  )
}
