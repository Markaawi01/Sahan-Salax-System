import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import { FiCalendar, FiMapPin, FiUsers } from 'react-icons/fi'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import LoadingState from '../../components/ui/LoadingState'
import EmptyState from '../../components/ui/EmptyState'
import ErrorState from '../../components/ui/ErrorState'
import { buttonBaseClass, buttonSizes, buttonVariants } from '../../components/ui/Button'
import Calendar from '../../components/booking/Calendar'
import TimeSlot from '../../components/booking/TimeSlot'
import TimeSlotGrid from '../../components/booking/TimeSlotGrid'
import BookingSummary from '../../components/booking/BookingSummary'
import RecurringDatesPicker from '../../components/booking/RecurringDatesPicker'
import { fetchStadiumById } from '../../lib/stadiums'
import { fetchTimeSlots, toDateKey } from '../../lib/availability'

const FULL_DATE_LABEL = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  day: 'numeric',
  month: 'long',
  year: 'numeric',
})

// Booking flow steps 4-6: Select Date -> View Available Time Slots ->
// Select Time Slot. Lives at the existing /stadiums/:stadiumId/book route
// (StadiumDetailsPage already links here as "Check availability") rather
// than a separate /availability route, so there is a single entry point
// into the booking journey. The next step (customer information) is a
// separate /stadiums/:stadiumId/book/details route so this page stays
// focused on availability only.
export default function AvailabilityPage() {
  const { stadiumId } = useParams()
  const navigate = useNavigate()

  const [stadium, setStadium] = useState(null)
  const [stadiumStatus, setStadiumStatus] = useState('loading') // loading | error | success

  // Today's date is selected by default; the customer picks any other date
  // from the calendar below. For a one-time booking this is simply THE
  // date; for a recurring booking it's the date that determines the
  // repeating weekday (see the "Booking type" section and
  // RecurringDatesPicker further down).
  const [selectedDate, setSelectedDate] = useState(() => toDateKey(new Date()))

  const [availability, setAvailability] = useState(null) // { hasSchedule, slots } | null
  const [availabilityStatus, setAvailabilityStatus] = useState('loading') // loading | error | success

  const [selectedSlot, setSelectedSlot] = useState(null)

  // 'one-time' (existing flow, unchanged) vs 'recurring' (weekly, repeating
  // on the same weekday/time-of-day as whatever's selected below — see
  // RecurringDatesPicker). Both types share the same date+time selection
  // UI: picking a date on the calendar picks that date's weekday for a
  // recurring series, exactly like it picks a single date for a one-time
  // booking.
  const [bookingType, setBookingType] = useState('one-time')
  const [recurringDates, setRecurringDates] = useState([])

  function handleBookingTypeChange(type) {
    setBookingType(type)
    setRecurringDates([])
  }

  const loadStadium = useCallback(() => {
    setStadiumStatus('loading')
    fetchStadiumById(stadiumId)
      .then((data) => {
        setStadium(data)
        setStadiumStatus('success')
      })
      .catch(() => {
        setStadiumStatus('error')
      })
  }, [stadiumId])

  useEffect(() => {
    loadStadium()
  }, [loadStadium])

  const loadAvailability = useCallback(() => {
    setAvailabilityStatus('loading')
    fetchTimeSlots(stadiumId, selectedDate)
      .then((data) => {
        setAvailability(data)
        setAvailabilityStatus('success')
      })
      .catch(() => {
        setAvailabilityStatus('error')
      })
  }, [stadiumId, selectedDate])

  useEffect(() => {
    loadAvailability()
  }, [loadAvailability])

  // Changing the date invalidates whatever slot was selected for the
  // previous date, and any recurring-dates review built off the old
  // date/slot (RecurringDatesPicker unmounts along with the slot below,
  // which resets its own state — this just keeps the parent's copy honest
  // in the meantime).
  useEffect(() => {
    setSelectedSlot(null)
    setRecurringDates([])
  }, [selectedDate])

  const selectedDateLabel = useMemo(() => {
    const date = new Date(`${selectedDate}T00:00:00`)
    return FULL_DATE_LABEL.format(date)
  }, [selectedDate])

  const slots = availability?.slots ?? []
  const hasAvailableSlot = slots.some((slot) => slot.status === 'available')

  function handleSelectSlot(slot) {
    setSelectedSlot((current) => (current?.id === slot.id ? null : slot))
  }

  function handleContinue() {
    if (!selectedSlot) return

    if (bookingType === 'recurring') {
      if (recurringDates.length === 0) return
      navigate(`/stadiums/${stadiumId}/book/details`, {
        state: {
          stadiumId,
          stadiumName: stadium?.name,
          price: stadium?.price,
          bookingType: 'recurring',
          dates: recurringDates,
          slot: selectedSlot,
        },
      })
      return
    }

    navigate(`/stadiums/${stadiumId}/book/details`, {
      state: {
        stadiumId,
        stadiumName: stadium?.name,
        price: stadium?.price,
        bookingType: 'one-time',
        date: selectedDate,
        dateLabel: selectedDateLabel,
        slot: selectedSlot,
      },
    })
  }

  const canContinue = Boolean(
    selectedSlot && (bookingType === 'one-time' || recurringDates.length > 0),
  )

  if (stadiumStatus === 'loading') {
    return (
      <section className="px-4 py-8 sm:px-6 lg:px-8">
        <LoadingState label="Loading stadium…" />
      </section>
    )
  }

  if (stadiumStatus === 'error') {
    return (
      <section className="px-4 py-8 sm:px-6 lg:px-8">
        <ErrorState
          message="We couldn't load this stadium right now. Please try again."
          onRetry={loadStadium}
        />
      </section>
    )
  }

  if (!stadium) {
    return (
      <section className="px-4 py-8 sm:px-6 lg:px-8">
        <EmptyState
          title="Stadium not found"
          message="This stadium may have been removed or the link is incorrect."
          action={
            <Link
              to="/stadiums"
              className={`${buttonBaseClass} ${buttonSizes.sm} ${buttonVariants.outline}`}
            >
              Back to all stadiums
            </Link>
          }
        />
      </section>
    )
  }

  // Front-line UX gate for a paused stadium — create_booking() rejects this
  // server-side too (see supabase/schema.sql), but a customer should never
  // be let through date/time selection just to hit that rejection at the
  // very end of the flow.
  if (stadium.accepting_bookings === false) {
    return (
      <section className="mx-auto max-w-2xl px-4 py-8 sm:px-6 lg:px-8">
        <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted">
          <Link to={`/stadiums/${stadium.id}`} className="hover:text-foreground">
            &lsaquo; {stadium.name}
          </Link>
        </nav>
        <EmptyState
          icon={FiCalendar}
          title="Not accepting bookings"
          message={`${stadium.name} isn't currently accepting bookings. Please check back later or browse other stadiums.`}
          action={
            <Link
              to="/stadiums"
              className={`${buttonBaseClass} ${buttonSizes.sm} ${buttonVariants.outline}`}
            >
              Browse other stadiums
            </Link>
          }
        />
      </section>
    )
  }

  return (
    <section className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted">
        <Link to={`/stadiums/${stadium.id}`} className="hover:text-foreground">
          &lsaquo; {stadium.name}
        </Link>
      </nav>

      {/* Stadium context — brief, not a repeat of the full details page */}
      <header className="mb-6 flex flex-wrap items-start justify-between gap-3 rounded-xl border border-border bg-surface p-4">
        <div>
          <h1 className="text-xl">{stadium.name}</h1>
          <div className="mt-1 flex flex-wrap items-center gap-3 text-sm text-muted">
            {stadium.location && (
              <span className="inline-flex items-center gap-1.5">
                <FiMapPin className="h-4 w-4" aria-hidden="true" />
                {stadium.location}
              </span>
            )}
            {stadium.capacity && (
              <span className="inline-flex items-center gap-1.5">
                <FiUsers className="h-4 w-4" aria-hidden="true" />
                {stadium.capacity} players
              </span>
            )}
          </div>
        </div>
        {stadium.stadium_type && <Badge variant="primary">{stadium.stadium_type}</Badge>}
      </header>

      <div className="grid gap-8 lg:grid-cols-[2fr_1fr]">
        <div className="flex min-w-0 flex-col gap-6">
          {/* Booking type */}
          <div>
            <h2 className="text-base font-semibold text-foreground">Booking type</h2>
            <div className="mt-3 flex flex-wrap gap-2" role="group" aria-label="Booking type">
              <button
                type="button"
                aria-pressed={bookingType === 'one-time'}
                onClick={() => handleBookingTypeChange('one-time')}
                className={`${buttonBaseClass} ${buttonSizes.sm} ${
                  bookingType === 'one-time' ? buttonVariants.primary : buttonVariants.outline
                }`}
              >
                One-time
              </button>
              <button
                type="button"
                aria-pressed={bookingType === 'recurring'}
                onClick={() => handleBookingTypeChange('recurring')}
                className={`${buttonBaseClass} ${buttonSizes.sm} ${
                  bookingType === 'recurring' ? buttonVariants.primary : buttonVariants.outline
                }`}
              >
                Recurring (weekly)
              </button>
            </div>
            {bookingType === 'recurring' && (
              <p className="mt-2 text-sm text-muted">
                Pick a date below to choose the weekday this repeats on, then a time slot.
              </p>
            )}
          </div>

          {/* Date selection */}
          <div>
            <h2 id="date-heading" className="text-base font-semibold text-foreground">
              Select a date
            </h2>
            <div className="mt-3">
              <Calendar stadiumId={stadiumId} selectedDate={selectedDate} onSelect={setSelectedDate} />
            </div>
            <p className="mt-3 text-sm">
              <span className="text-muted">Selected date: </span>
              <span className="font-medium text-foreground">{selectedDateLabel}</span>
            </p>
          </div>

          {/* Time slots for the selected date */}
          <div>
            <h2 className="text-base font-semibold text-foreground">
              Available times for {selectedDateLabel}
            </h2>

            <div className="mt-3">
              {availabilityStatus === 'loading' && <LoadingState label="Loading available times…" />}

              {availabilityStatus === 'error' && (
                <ErrorState
                  message="We couldn't load availability for this date. Please try again."
                  onRetry={loadAvailability}
                />
              )}

              {availabilityStatus === 'success' && !availability.hasSchedule && (
                <EmptyState
                  icon={FiCalendar}
                  title="Stadium closed"
                  message="This stadium does not operate on this day. Please select another date."
                />
              )}

              {availabilityStatus === 'success' && availability.hasSchedule && slots.length > 0 && !hasAvailableSlot && (
                <EmptyState
                  icon={FiCalendar}
                  title="Fully booked"
                  message="All available time slots for this day have already been reserved. Please select another date."
                />
              )}

              {availabilityStatus === 'success' && availability.hasSchedule && hasAvailableSlot && (
                <TimeSlotGrid>
                  {slots.map((slot) => (
                    <TimeSlot
                      key={slot.id}
                      label={slot.label}
                      status={slot.status}
                      selected={selectedSlot?.id === slot.id}
                      onSelect={() => handleSelectSlot(slot)}
                    />
                  ))}
                </TimeSlotGrid>
              )}
            </div>
          </div>

          {/* Recurring booking: duration + per-date review, once a date and
              time-of-day are both picked above. */}
          {bookingType === 'recurring' && selectedSlot && (
            <RecurringDatesPicker
              stadiumId={stadiumId}
              startDate={selectedDate}
              slot={selectedSlot}
              onSelectionChange={setRecurringDates}
            />
          )}
        </div>

        {/* Selection summary */}
        <aside className="self-start">
          <BookingSummary
            stadiumName={stadium.name}
            date={bookingType === 'one-time' ? selectedDateLabel : undefined}
            dates={bookingType === 'recurring' ? recurringDates : undefined}
            time={selectedSlot?.label}
            bookingType={bookingType === 'recurring' ? 'Recurring (weekly)' : 'One-time booking'}
            price={stadium.price}
            footer={
              <div className="flex w-full flex-col gap-2">
                {!selectedSlot && (
                  <p className="text-xs text-muted">Select an available time slot to continue.</p>
                )}
                {selectedSlot && bookingType === 'recurring' && recurringDates.length === 0 && (
                  <p className="text-xs text-muted">Select at least one date above to continue.</p>
                )}
                <Button fullWidth disabled={!canContinue} onClick={handleContinue}>
                  Continue
                </Button>
              </div>
            }
          />
        </aside>
      </div>
    </section>
  )
}
