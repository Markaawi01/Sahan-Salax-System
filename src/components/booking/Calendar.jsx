import { useMemo, useState } from 'react'
import { FiChevronLeft, FiChevronRight } from 'react-icons/fi'
import { isOpenOnDate, toDateKey } from '../../lib/availability'

// Month-view date picker for the availability page. Replaces the old
// horizontal 14-day DateSelector so customers can browse into future months
// instead of only ever seeing the next two weeks.
//
// Stays presentational + stadium-aware in the same spirit as the component
// it replaced: which dates are hinted "closed" is read straight from that
// stadium's own weekly schedule (`isOpenOnDate`), but closed dates remain
// selectable — picking one is how a customer discovers the "Stadium closed"
// empty state on the page, so disabling them here would hide that info
// instead of surfacing it. Only *past* dates are actually disabled.

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTH_YEAR_LABEL = new Intl.DateTimeFormat('en-US', { month: 'long', year: 'numeric' })
const FULL_DATE_LABEL = new Intl.DateTimeFormat('en-US', {
  weekday: 'long',
  month: 'long',
  day: 'numeric',
  year: 'numeric',
})

function startOfDay(date) {
  const copy = new Date(date)
  copy.setHours(0, 0, 0, 0)
  return copy
}

function startOfMonth(date) {
  return new Date(date.getFullYear(), date.getMonth(), 1)
}

// Full 7-column week rows for the month containing `monthDate`. Cells
// outside that month (padding before day 1 / after the last day) are `null`
// so the caller can render blank space without an out-of-month date being
// mistaken for a selectable one.
function buildMonthWeeks(monthDate) {
  const firstOfMonth = startOfMonth(monthDate)
  const leadingBlanks = firstOfMonth.getDay() // 0 (Sun) - 6 (Sat)
  const daysInMonth = new Date(monthDate.getFullYear(), monthDate.getMonth() + 1, 0).getDate()
  const totalCells = leadingBlanks + daysInMonth
  const weekCount = Math.ceil(totalCells / 7)

  const weeks = []
  let dayNumber = 1 - leadingBlanks

  for (let week = 0; week < weekCount; week += 1) {
    const days = []
    for (let weekday = 0; weekday < 7; weekday += 1) {
      const inMonth = dayNumber >= 1 && dayNumber <= daysInMonth
      days.push(inMonth ? new Date(monthDate.getFullYear(), monthDate.getMonth(), dayNumber) : null)
      dayNumber += 1
    }
    weeks.push(days)
  }

  return weeks
}

function dayButtonClass({ isPast, isSelected, isToday }) {
  if (isSelected) {
    return 'border-primary-600 bg-primary-600 text-white hover:bg-primary-700'
  }
  if (isPast) {
    return 'border-transparent text-neutral-300'
  }
  if (isToday) {
    return 'border-primary-300 bg-primary-50 font-semibold text-primary-700 hover:border-primary-400 hover:bg-primary-100'
  }
  return 'border-transparent text-foreground hover:border-primary-300 hover:bg-primary-50'
}

export default function Calendar({ stadiumId, selectedDate, onSelect, today = new Date() }) {
  const todayStart = useMemo(() => startOfDay(today), [today])
  const [viewMonth, setViewMonth] = useState(() => startOfMonth(todayStart))

  const weeks = useMemo(() => buildMonthWeeks(viewMonth), [viewMonth])
  const canGoToPreviousMonth = viewMonth.getTime() > startOfMonth(todayStart).getTime()

  function goToPreviousMonth() {
    setViewMonth((month) => new Date(month.getFullYear(), month.getMonth() - 1, 1))
  }

  function goToNextMonth() {
    setViewMonth((month) => new Date(month.getFullYear(), month.getMonth() + 1, 1))
  }

  return (
    <div className="rounded-xl border border-border bg-surface p-3 sm:p-4">
      <div className="mb-3 flex items-center justify-between">
        <button
          type="button"
          onClick={goToPreviousMonth}
          disabled={!canGoToPreviousMonth}
          aria-label="Previous month"
          className="rounded-md p-2 text-muted transition-colors hover:bg-neutral-100 hover:text-foreground disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:bg-transparent"
        >
          <FiChevronLeft className="h-5 w-5" aria-hidden="true" />
        </button>

        <p className="text-sm font-semibold text-foreground" aria-live="polite">
          {MONTH_YEAR_LABEL.format(viewMonth)}
        </p>

        <button
          type="button"
          onClick={goToNextMonth}
          aria-label="Next month"
          className="rounded-md p-2 text-muted transition-colors hover:bg-neutral-100 hover:text-foreground"
        >
          <FiChevronRight className="h-5 w-5" aria-hidden="true" />
        </button>
      </div>

      <div role="grid" aria-label="Choose a date">
        <div role="row" className="grid grid-cols-7 gap-1">
          {WEEKDAY_LABELS.map((label) => (
            <span
              key={label}
              role="columnheader"
              aria-label={label}
              className="py-1 text-center text-[11px] font-medium uppercase tracking-wide text-muted"
            >
              {label}
            </span>
          ))}
        </div>

        <div className="mt-1 flex flex-col gap-1">
          {weeks.map((week, weekIndex) => (
            <div key={weekIndex} role="row" className="grid grid-cols-7 gap-1">
              {week.map((date, weekday) => {
                if (!date) {
                  return <span key={weekday} aria-hidden="true" />
                }

                const iso = toDateKey(date)
                const isPast = date.getTime() < todayStart.getTime()
                const isToday = date.getTime() === todayStart.getTime()
                const isSelected = iso === selectedDate
                const closed = stadiumId ? !isOpenOnDate(stadiumId, date) : false

                return (
                  <button
                    key={iso}
                    type="button"
                    role="gridcell"
                    disabled={isPast}
                    aria-pressed={isSelected}
                    aria-current={isToday ? 'date' : undefined}
                    aria-label={`${FULL_DATE_LABEL.format(date)}${closed ? ' — closed' : ''}${isToday ? ' — today' : ''}`}
                    onClick={() => onSelect(iso)}
                    className={`flex aspect-square w-full flex-col items-center justify-center gap-0.5 rounded-lg border text-sm transition-colors disabled:cursor-not-allowed ${dayButtonClass(
                      { isPast, isSelected, isToday },
                    )}`}
                  >
                    <span>{date.getDate()}</span>
                    {closed && !isPast && (
                      <span
                        className={`h-1 w-1 rounded-full ${isSelected ? 'bg-white/80' : 'bg-neutral-400'}`}
                        aria-hidden="true"
                      />
                    )}
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
