import Badge from '../ui/Badge'

const SHORT_DATE_LABEL = new Intl.DateTimeFormat('en-US', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
})

function formatDate(dateIso) {
  if (!dateIso) return '—'
  return SHORT_DATE_LABEL.format(new Date(`${dateIso}T00:00:00`))
}

// Compact table-cell rendering of a booking's date(s), shared by
// MyBookingsPage, OwnerBookingsPage, and AdminReportsPage so a recurring
// booking reads the same way everywhere. A one-time booking (exactly one
// slot) renders exactly as a plain date always has here — unchanged. A
// recurring booking (multiple `slots`, see mapBookingRow in
// src/lib/bookings.js) instead shows a "Recurring · N dates" badge plus the
// first–last date range as a compact subtext, rather than listing every
// date inline — a 12+ date series would otherwise blow up the row height/
// table layout.
export default function BookingDatesCell({ slots }) {
  if (!slots || slots.length === 0) return <span>—</span>
  if (slots.length === 1) return <span>{formatDate(slots[0].date)}</span>

  const first = slots[0]
  const last = slots[slots.length - 1]

  return (
    <div className="flex flex-col gap-1">
      <Badge variant="primary">Recurring · {slots.length} dates</Badge>
      <span className="text-xs text-muted">
        {formatDate(first.date)} – {formatDate(last.date)}
      </span>
    </div>
  )
}
