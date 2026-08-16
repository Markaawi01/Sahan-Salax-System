// Temporary local mock data for the stadium availability / time-slot pages.
//
// This is a stand-in for the `stadium_availability` and `stadium_time_slots`
// tables in supabase/schema.sql while Supabase isn't configured in this
// environment yet (VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY are empty —
// see .env). Shapes intentionally mirror those tables' columns so this file
// can be deleted and swapped for real Supabase queries (see
// src/lib/availability.js) without changing any page code.
//
// Do NOT add fields here that don't exist on those tables (no price, no
// booking-duration/recurring rules — those are explicitly undefined by the
// business, see supabase/schema.sql's `bookings.booking_type` comment).

// Per-stadium weekly operating hours, mirroring `stadium_availability` rows.
// `day_of_week`: 0 = Sunday … 6 = Saturday (matches JS `Date#getDay()` and
// the table's check constraint). Each stadium owner configures their own
// days/hours independently — there is no shared/global schedule, and a
// stadium with no entries here simply has no schedule configured yet.
export const mockStadiumAvailability = {
  // Bagaax Stadium 1 — open every day, matches the 08:00–00:00 example from
  // the product spec.
  'a1111111-0000-0000-0000-000000000001': [
    { day_of_week: 0, start_time: '08:00', end_time: '23:00' },
    { day_of_week: 1, start_time: '08:00', end_time: '23:00' },
    { day_of_week: 2, start_time: '08:00', end_time: '23:00' },
    { day_of_week: 3, start_time: '08:00', end_time: '23:00' },
    { day_of_week: 4, start_time: '08:00', end_time: '23:00' },
    { day_of_week: 5, start_time: '08:00', end_time: '23:00' },
    { day_of_week: 6, start_time: '08:00', end_time: '23:00' },
  ],

  // Bagaax Stadium 2 — a deliberately different, narrower schedule: closed
  // Sundays and Fridays, shorter evening hours on weekdays, different hours
  // on Saturday. Demonstrates that availability is stadium-specific, not a
  // shared calendar.
  'a1111111-0000-0000-0000-000000000002': [
    { day_of_week: 1, start_time: '16:00', end_time: '22:00' },
    { day_of_week: 2, start_time: '16:00', end_time: '22:00' },
    { day_of_week: 3, start_time: '16:00', end_time: '22:00' },
    { day_of_week: 4, start_time: '16:00', end_time: '22:00' },
    { day_of_week: 6, start_time: '09:00', end_time: '18:00' },
  ],

  // Gacan Libaax Pitch — open daily, standard hours.
  'a2222222-0000-0000-0000-000000000003': [
    { day_of_week: 0, start_time: '09:00', end_time: '21:00' },
    { day_of_week: 1, start_time: '09:00', end_time: '21:00' },
    { day_of_week: 2, start_time: '09:00', end_time: '21:00' },
    { day_of_week: 3, start_time: '09:00', end_time: '21:00' },
    { day_of_week: 4, start_time: '09:00', end_time: '21:00' },
    { day_of_week: 5, start_time: '09:00', end_time: '21:00' },
    { day_of_week: 6, start_time: '09:00', end_time: '21:00' },
  ],

  // Toosan Salax — intentionally has NO rows: this owner hasn't configured
  // a schedule yet. Every date for this stadium exercises the "no schedule
  // configured" empty state.

  // Horseed Football Ground / Dega Salax — open daily, standard hours.
  'a4444444-0000-0000-0000-000000000005': [
    { day_of_week: 0, start_time: '09:00', end_time: '21:00' },
    { day_of_week: 1, start_time: '09:00', end_time: '21:00' },
    { day_of_week: 2, start_time: '09:00', end_time: '21:00' },
    { day_of_week: 3, start_time: '09:00', end_time: '21:00' },
    { day_of_week: 4, start_time: '09:00', end_time: '21:00' },
    { day_of_week: 5, start_time: '09:00', end_time: '21:00' },
    { day_of_week: 6, start_time: '09:00', end_time: '21:00' },
  ],
  'a5555555-0000-0000-0000-000000000006': [
    { day_of_week: 0, start_time: '09:00', end_time: '21:00' },
    { day_of_week: 1, start_time: '09:00', end_time: '21:00' },
    { day_of_week: 2, start_time: '09:00', end_time: '21:00' },
    { day_of_week: 3, start_time: '09:00', end_time: '21:00' },
    { day_of_week: 4, start_time: '09:00', end_time: '21:00' },
    { day_of_week: 5, start_time: '09:00', end_time: '21:00' },
    { day_of_week: 6, start_time: '09:00', end_time: '21:00' },
  ],
}

// Local date-key helper — mirrors `toDateKey` in src/lib/availability.js
// exactly (same "YYYY-MM-DD", local-time format), duplicated rather than
// imported because that module imports *this* file; importing back would
// create a circular dependency.
function toDateKey(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const STADIUM_1_ID = 'a1111111-0000-0000-0000-000000000001'
const STADIUM_2_ID = 'a1111111-0000-0000-0000-000000000002'

const today = new Date()
today.setHours(0, 0, 0, 0)
const tomorrow = new Date(today)
tomorrow.setDate(tomorrow.getDate() + 1)

const todayKey = toDateKey(today)
const tomorrowKey = toDateKey(tomorrow)

// Stadium 2 isn't open every day (see its schedule above) — walk forward
// from tomorrow to find the next date it's actually open, so this demo
// override always lands on a real, open day for that stadium instead of a
// date pinned to whenever this file was written.
function findNextOpenDateKey(weeklyRules, fromDate, maxDaysAhead = 14) {
  for (let offset = 0; offset <= maxDaysAhead; offset += 1) {
    const date = new Date(fromDate)
    date.setDate(date.getDate() + offset)
    if (weeklyRules.some((rule) => rule.day_of_week === date.getDay())) {
      return toDateKey(date)
    }
  }
  return toDateKey(fromDate)
}

const stadium2NextOpenKey = findNextOpenDateKey(mockStadiumAvailability[STADIUM_2_ID], tomorrow)

// Per-stadium, per-date slot overrides, mirroring `stadium_time_slots.is_available`
// (owner-blocked slots, e.g. maintenance) and slots already taken by a
// `bookings`/`booking_slots` row. Keyed by `${stadiumId}:${dateIso}`. Start
// times use the same 24h "HH:MM" format produced by the slot generator in
// src/lib/availability.js. Any generated slot not listed here defaults to
// "available". Dates below are computed relative to the real current date
// (rather than hard-coded) so these demo states — a mixed day, a fully
// booked day — stay meaningful whenever this app is run.
export const mockTimeSlotOverrides = {
  // Today, for Bagaax Stadium 1 — a realistic mixed day: a few early/late
  // slots already booked, one blocked by the owner, the rest open.
  [`${STADIUM_1_ID}:${todayKey}`]: {
    booked: ['08:00', '09:00', '19:00', '20:00'],
    unavailable: ['12:00'],
  },

  // Tomorrow, for Bagaax Stadium 1 — every generated slot booked, to
  // demonstrate the "fully booked" empty state.
  [`${STADIUM_1_ID}:${tomorrowKey}`]: {
    booked: [
      '08:00', '09:00', '10:00', '11:00', '12:00', '13:00', '14:00',
      '15:00', '16:00', '17:00', '18:00', '19:00', '20:00', '21:00', '22:00',
    ],
  },

  // Next day Bagaax Stadium 2 is actually open — a mixed day showing both a
  // booked and an owner-blocked slot alongside open ones.
  [`${STADIUM_2_ID}:${stadium2NextOpenKey}`]: {
    booked: ['17:00'],
    unavailable: ['20:00'],
  },
}
