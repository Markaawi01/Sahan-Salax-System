import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import { FiCalendar } from 'react-icons/fi'
import Button, { buttonBaseClass, buttonSizes, buttonVariants } from '../../components/ui/Button'
import EmptyState from '../../components/ui/EmptyState'
import Label from '../../components/ui/Label'
import Input from '../../components/ui/Input'
import Textarea from '../../components/ui/Textarea'
import FieldError from '../../components/ui/FieldError'
import Card, { CardBody, CardFooter, CardHeader } from '../../components/ui/Card'
import BookingSummary from '../../components/booking/BookingSummary'
import { createBooking, createRecurringBooking } from '../../lib/bookings'

// Booking flow step 7-9: Booking Details -> Customer Information -> Review,
// all on one screen. Reached only via AvailabilityPage's "Continue" action,
// which hands off the selection through router state — either
// `{ stadiumId, stadiumName, price, bookingType: 'one-time', date, dateLabel,
// slot }` for the existing single-date flow, or
// `{ stadiumId, stadiumName, price, bookingType: 'recurring', dates, slot }`
// for a weekly-recurring series (`dates` is the customer's final, reviewed
// list of dates from RecurringDatesPicker) — no booking record exists yet at
// this point. `price` is display-only (shown in BookingSummary below) and
// may be null if the owner hasn't set one; nothing here submits a charge —
// see src/lib/bookings.js. A direct/refreshed visit without that state falls
// back to sending the customer back to availability.
//
// There is no payment step yet (see src/lib/bookings.js) — submitting this
// form creates the booking directly (status lands as 'confirmed') and takes
// the customer straight to the confirmation page.
export default function BookingDetailsPage() {
  const { stadiumId } = useParams()
  const location = useLocation()
  const navigate = useNavigate()
  const selection = location.state

  const [submitError, setSubmitError] = useState(null)

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm()

  const isRecurring = selection?.bookingType === 'recurring'

  const isValid = isRecurring
    ? Boolean(
        selection?.stadiumId &&
          selection?.stadiumName &&
          selection?.slot &&
          Array.isArray(selection?.dates) &&
          selection.dates.length > 0,
      )
    : Boolean(
        selection?.stadiumId && selection?.stadiumName && selection?.date && selection?.dateLabel && selection?.slot,
      )

  if (!isValid) {
    return (
      <section className="mx-auto max-w-2xl px-4 py-8 sm:px-6 lg:px-8">
        <EmptyState
          icon={FiCalendar}
          title="Your booking selection is incomplete."
          message="We couldn't find a selected stadium, date, and time for this booking. Please choose availability first."
          action={
            <Link
              to={`/stadiums/${stadiumId}/book`}
              className={`${buttonBaseClass} ${buttonSizes.sm} ${buttonVariants.outline}`}
            >
              Back to availability
            </Link>
          }
        />
      </section>
    )
  }

  const onSubmit = async (data) => {
    setSubmitError(null)
    const customerInfo = {
      fullName: data.fullName,
      phone: data.phone,
      notes: data.notes,
    }
    try {
      if (isRecurring) {
        const booking = await createRecurringBooking({
          stadiumId: selection.stadiumId,
          dates: selection.dates,
          slot: selection.slot,
          customerInfo,
        })
        // `results` (which requested dates succeeded/failed and why) only
        // exists right after this RPC call — BookingConfirmationPage prefers
        // re-fetching the booking's `slots` (always knowable, survives a
        // refresh), but uses this router state for the richer per-date
        // breakdown when it's available. Guarded by bookingId on the reading
        // side so a stale/unrelated state object is never misread.
        navigate(`/bookings/${booking.id}/confirmation`, {
          state: { bookingId: booking.id, results: booking.results },
        })
        return
      }

      const booking = await createBooking({
        stadiumId: selection.stadiumId,
        dateIso: selection.date,
        slot: selection.slot,
        customerInfo,
      })
      navigate(`/bookings/${booking.id}/confirmation`)
    } catch (error) {
      setSubmitError(error.message || 'Could not create this booking. Please try again.')
    }
  }

  return (
    <section className="mx-auto max-w-2xl px-4 py-8 sm:px-6 lg:px-8">
      <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted">
        <Link to={`/stadiums/${stadiumId}/book`} className="hover:text-foreground">
          &lsaquo; Change date or time
        </Link>
      </nav>

      <h1>Booking Details</h1>
      <p className="mt-2 text-muted">Review your selection and enter your details to confirm.</p>

      <div className="mt-6 flex flex-col gap-6">
        <BookingSummary
          stadiumName={selection.stadiumName}
          date={isRecurring ? undefined : selection.dateLabel}
          dates={isRecurring ? selection.dates : undefined}
          time={selection.slot?.label}
          bookingType={isRecurring ? 'Recurring (weekly)' : 'One-time booking'}
          price={selection.price}
        />

        <form onSubmit={handleSubmit(onSubmit)} noValidate>
          <Card>
            <CardHeader>
              <h3 className="text-base font-semibold text-foreground">Customer Information</h3>
            </CardHeader>
            <CardBody className="flex flex-col gap-4">
              <div>
                <Label htmlFor="fullName" required>
                  Full name
                </Label>
                <Input
                  id="fullName"
                  type="text"
                  placeholder="Your full name"
                  error={!!errors.fullName}
                  describedBy={errors.fullName ? 'fullName-error' : undefined}
                  {...register('fullName', { required: true })}
                />
                <FieldError id="fullName-error">
                  {errors.fullName ? 'Full name is required' : null}
                </FieldError>
              </div>

              <div>
                <Label htmlFor="phone" required>
                  Phone number
                </Label>
                <Input
                  id="phone"
                  type="tel"
                  placeholder="e.g. 0612345678"
                  error={!!errors.phone}
                  describedBy={errors.phone ? 'phone-error' : undefined}
                  {...register('phone', { required: true })}
                />
                <FieldError id="phone-error">
                  {errors.phone ? 'Phone number is required' : null}
                </FieldError>
              </div>

              <div>
                <Label htmlFor="notes">Notes (optional)</Label>
                <Textarea
                  id="notes"
                  placeholder="Anything the stadium should know about your booking…"
                  {...register('notes')}
                />
              </div>
            </CardBody>
            <CardFooter className="flex flex-col gap-3">
              {submitError && (
                <p role="alert" className="text-sm text-error">
                  {submitError}
                </p>
              )}
              <Button type="submit" fullWidth loading={isSubmitting}>
                Confirm Booking
              </Button>
            </CardFooter>
          </Card>
        </form>
      </div>
    </section>
  )
}
