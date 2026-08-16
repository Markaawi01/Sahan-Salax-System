import { useEffect, useMemo, useState } from 'react'
import { FiRepeat } from 'react-icons/fi'
import Badge from '../ui/Badge'
import Label from '../ui/Label'
import Input from '../ui/Input'
import LoadingState from '../ui/LoadingState'
import { buttonBaseClass, buttonSizes, buttonVariants } from '../ui/Button'
import { fetchTimeSlots, toDateKey } from '../../lib/availability'

const WEEKDAY_LABEL = new Intl.DateTimeFormat('en-US', { weekday: 'long' })
const SHORT_DATE_LABEL = new Intl.DateTimeFormat('en-US', {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
})

// Mirrors create_recurring_booking()'s own `array_length(p_dates, 1) > 52`
// sanity cap (see supabase/schema.sql) — no point letting the customer build
// a review list the RPC would reject outright.
const MAX_OCCURRENCES = 52

// Quick "duration" shortcuts translate to an occurrence COUNT of the same
// weekday, not a literal calendar month — there is no single correct
// weeks-per-month conversion, so a choice has to be made somewhere. This
// treats a month as 4 weekly occurrences (the simplest, most commonly
// understood reading of "book it weekly for a month" — 4 Mondays), and
// stretches "3 months" to 13 rather than 3x4=12, to track a calendar quarter
// a little more closely (~91 days / 7 ≈ 13 weeks) instead of compounding the
// same rounding three times over. Anyone who wants an exact count outside
// these four options can use the "Occurrences" field below instead.
const QUICK_DURATIONS = [
  { label: '2 weeks', occurrences: 2 },
  { label: '1 month', occurrences: 4 },
  { label: '2 months', occurrences: 8 },
  { label: '3 months', occurrences: 13 },
]

const STATUS_BADGE = {
  available: { label: 'Available', variant: 'success' },
  booked: { label: 'Already booked', variant: 'error' },
  unavailable: { label: 'Unavailable', variant: 'warning' },
  closed: { label: 'Stadium closed', variant: 'warning' },
  unknown: { label: 'Could not check', variant: 'neutral' },
}

function generateWeeklyDates(startIso, count) {
  const start = new Date(`${startIso}T00:00:00`)
  const dates = []
  for (let i = 0; i < count; i += 1) {
    const date = new Date(start)
    date.setDate(date.getDate() + i * 7)
    dates.push(toDateKey(date))
  }
  return dates
}

// Looks up this exact date + time-of-day's live status the same public,
// no-auth-required path AvailabilityPage's TimeSlotGrid already uses
// (fetchTimeSlots — see src/lib/availability.js), rather than assuming every
// same-weekday date shares the status of the date the customer originally
// picked: the owner's published hours or an individual slot's availability
// can differ or change between generating this list and reviewing it.
async function checkDateStatus(stadiumId, dateIso, slot) {
  try {
    const { hasSchedule, slots } = await fetchTimeSlots(stadiumId, dateIso)
    if (!hasSchedule) return { date: dateIso, status: 'closed' }
    const match = slots.find(
      (candidate) => candidate.startTime === slot.startTime && candidate.endTime === slot.endTime,
    )
    if (!match) return { date: dateIso, status: 'unavailable' }
    return { date: dateIso, status: match.status }
  } catch {
    return { date: dateIso, status: 'unknown' }
  }
}

// Duration picker + per-date availability review for a recurring (weekly)
// booking. `startDate` is the date the customer already picked on the
// calendar — picking it is how they pick the weekday this series repeats
// on, exactly like the one-time flow; `slot` is the time-of-day picked from
// the same TimeSlotGrid. This component owns only the "how many
// occurrences, and which of the generated dates actually make it into the
// booking" decision: it re-checks every generated date's live availability
// (see checkDateStatus above) since a schedule can change between
// generating the list and confirming, and lets the customer freely
// check/uncheck any date — defaulting to every currently-available date
// checked, conflicting dates unchecked — so a generated month can be
// whittled down to just the couple of dates actually wanted.
export default function RecurringDatesPicker({ stadiumId, startDate, slot, onSelectionChange }) {
  const [occurrences, setOccurrences] = useState(4)
  const [checkStatus, setCheckStatus] = useState('idle') // idle | loading | error | success
  const [dateStatuses, setDateStatuses] = useState([]) // [{ date, status }]
  const [selectedDates, setSelectedDates] = useState(new Set())

  const generatedDates = useMemo(
    () => generateWeeklyDates(startDate, occurrences),
    [startDate, occurrences],
  )
  const generatedDatesKey = generatedDates.join('|')

  useEffect(() => {
    let cancelled = false
    setCheckStatus('loading')

    Promise.all(generatedDates.map((date) => checkDateStatus(stadiumId, date, slot)))
      .then((results) => {
        if (cancelled) return
        setDateStatuses(results)
        const defaultSelected = new Set(
          results.filter((result) => result.status === 'available').map((result) => result.date),
        )
        setSelectedDates(defaultSelected)
        setCheckStatus('success')
        onSelectionChange(Array.from(defaultSelected).sort())
      })
      .catch(() => {
        if (cancelled) return
        setCheckStatus('error')
      })

    return () => {
      cancelled = true
    }
    // generatedDatesKey stands in for generatedDates (a fresh array every
    // render) so this effect only re-runs when the actual set of dates
    // changes; onSelectionChange is a plain callback prop, called directly
    // rather than tracked as a dependency.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [stadiumId, slot?.startTime, slot?.endTime, generatedDatesKey])

  function toggleDate(date) {
    setSelectedDates((current) => {
      const next = new Set(current)
      if (next.has(date)) next.delete(date)
      else next.add(date)
      onSelectionChange(Array.from(next).sort())
      return next
    })
  }

  function selectAllAvailable() {
    const next = new Set(
      dateStatuses.filter((result) => result.status === 'available').map((result) => result.date),
    )
    setSelectedDates(next)
    onSelectionChange(Array.from(next).sort())
  }

  function clearAll() {
    setSelectedDates(new Set())
    onSelectionChange([])
  }

  function handleOccurrencesInput(event) {
    const value = Number(event.target.value)
    if (!Number.isFinite(value)) return
    setOccurrences(Math.min(MAX_OCCURRENCES, Math.max(1, Math.round(value))))
  }

  const weekdayLabel = startDate ? WEEKDAY_LABEL.format(new Date(`${startDate}T00:00:00`)) : ''

  return (
    <div className="rounded-xl border border-border bg-surface p-4">
      <h3 className="flex items-center gap-2 text-base font-semibold text-foreground">
        <FiRepeat className="h-4 w-4 text-primary-600" aria-hidden="true" />
        Repeat weekly on {weekdayLabel}s
      </h3>
      <p className="mt-1 text-sm text-muted">
        Choose how many {weekdayLabel}s to book, then review each date before continuing.
      </p>

      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Quick duration">
        {QUICK_DURATIONS.map((option) => (
          <button
            key={option.label}
            type="button"
            aria-pressed={occurrences === option.occurrences}
            onClick={() => setOccurrences(option.occurrences)}
            className={`${buttonBaseClass} ${buttonSizes.sm} ${
              occurrences === option.occurrences ? buttonVariants.primary : buttonVariants.outline
            }`}
          >
            {option.label}
          </button>
        ))}
      </div>

      <div className="mt-3 max-w-[10rem]">
        <Label htmlFor="recurring-occurrences">Occurrences</Label>
        <Input
          id="recurring-occurrences"
          type="number"
          min={1}
          max={MAX_OCCURRENCES}
          value={occurrences}
          onChange={handleOccurrencesInput}
        />
      </div>

      <div className="mt-5">
        <div className="mb-2 flex flex-wrap items-center justify-between gap-3">
          <p className="text-sm font-medium text-foreground">
            Review dates ({selectedDates.size} of {generatedDates.length} selected)
          </p>
          <div className="flex gap-3">
            <button
              type="button"
              onClick={selectAllAvailable}
              className="text-xs font-medium text-primary-700 hover:underline"
            >
              Select all available
            </button>
            <button
              type="button"
              onClick={clearAll}
              className="text-xs font-medium text-muted hover:underline"
            >
              Clear
            </button>
          </div>
        </div>

        {checkStatus === 'loading' && <LoadingState label="Checking availability for each date…" />}

        {checkStatus === 'error' && (
          <p role="alert" className="text-sm text-error">
            We couldn't check availability for these dates. Please try again.
          </p>
        )}

        {checkStatus === 'success' && (
          <ul className="flex flex-col gap-2">
            {dateStatuses.map(({ date, status }) => {
              const badge = STATUS_BADGE[status] ?? STATUS_BADGE.unknown
              const label = SHORT_DATE_LABEL.format(new Date(`${date}T00:00:00`))
              const checked = selectedDates.has(date)
              return (
                <li
                  key={date}
                  className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2"
                >
                  <label className="flex items-center gap-3 text-sm">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleDate(date)}
                      className="h-4 w-4 rounded border-border text-primary-600 focus:ring-primary-500"
                    />
                    <span className="font-medium text-foreground">{label}</span>
                  </label>
                  <Badge variant={badge.variant}>{badge.label}</Badge>
                </li>
              )
            })}
          </ul>
        )}
      </div>
    </div>
  )
}
