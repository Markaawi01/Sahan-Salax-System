import Card, { CardBody, CardFooter, CardHeader } from '../ui/Card'
import { formatStadiumPrice } from '../../lib/stadiums'

const SHORT_DATE_LABEL = new Intl.DateTimeFormat('en-US', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

// Presentational shell for a booking review/summary panel. `price` is
// display-only (no payment logic here — see BookingDetailsPage's module
// comment) and optional: a stadium without one set simply omits the row
// rather than showing "null"/"$NaN". No currency is defined anywhere in the
// product yet, see formatStadiumPrice. `children` lets callers add extra
// rows (e.g. a recurring-booking note) without this component knowing about
// booking-type business rules.
//
// `dates` is an optional array of 'YYYY-MM-DD' strings for a recurring
// booking's multiple dates — when present it renders instead of the single
// `date` row (a compact "N dates" line plus the formatted list), so callers
// pass exactly one of `date`/`dates` depending on booking type. The
// single-date case (`date`) is unchanged for existing one-time-booking
// callers.
//
// `price` is always the per-session/per-date price (what a stadium owner set
// on the stadium, see StadiumFormPage) — callers never pre-multiply it. When
// `dates` is present, this component itself derives the total
// (`price * dates.length`) and shows both the per-session price and that
// total, so a recurring booking never displays only the single-session
// number next to a multi-date selection.
export default function BookingSummary({
  stadiumName,
  date,
  dates,
  time,
  bookingType,
  price,
  children,
  footer,
}) {
  const hasDates = Array.isArray(dates) && dates.length > 0
  const formattedPrice = formatStadiumPrice(price)
  const formattedTotal =
    hasDates && price !== null && price !== undefined && price !== ''
      ? formatStadiumPrice(Number(price) * dates.length)
      : null

  return (
    <Card>
      <CardHeader>
        <h3 className="text-base font-semibold text-foreground">Booking Summary</h3>
      </CardHeader>
      <CardBody className="flex flex-col gap-3">
        <SummaryRow label="Stadium" value={stadiumName} />
        {hasDates ? <DatesSummaryRow dates={dates} /> : <SummaryRow label="Date" value={date} />}
        <SummaryRow label="Time" value={time} />
        <SummaryRow label="Booking type" value={bookingType} />
        {formattedPrice && (
          <SummaryRow label={hasDates ? 'Price per session' : 'Price'} value={formattedPrice} />
        )}
        {formattedTotal && (
          <SummaryRow
            label={`Total (${dates.length} × ${formattedPrice})`}
            value={<span className="text-base font-semibold">{formattedTotal}</span>}
          />
        )}
        {children}
      </CardBody>
      {footer && <CardFooter className="flex justify-end gap-3">{footer}</CardFooter>}
    </Card>
  )
}

function SummaryRow({ label, value }) {
  return (
    <div className="flex items-center justify-between gap-4 text-sm">
      <span className="text-muted">{label}</span>
      <span className="font-medium text-foreground">{value ?? '—'}</span>
    </div>
  )
}

function DatesSummaryRow({ dates }) {
  const sorted = [...dates].sort()
  const labels = sorted.map((iso) => SHORT_DATE_LABEL.format(new Date(`${iso}T00:00:00`)))

  return (
    <div className="flex items-start justify-between gap-4 text-sm">
      <span className="shrink-0 text-muted">Dates</span>
      <div className="text-right">
        <p className="font-medium text-foreground">
          {dates.length} date{dates.length === 1 ? '' : 's'}
        </p>
        <p className="mt-1 break-words text-xs text-muted">{labels.join(', ')}</p>
      </div>
    </div>
  )
}
