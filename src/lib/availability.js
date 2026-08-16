import supabase from './supabase'

// Availability / time-slot read-access layer for the customer booking flow.
//
// Backed by the real `stadium_availability` (weekly hours) and
// `stadium_time_slots` (concrete per-date slots) tables — both public-read
// via the RLS policies added in supabase/schema.sql, so this works for
// signed-out customers browsing availability. "Booked" status comes from
// `stadium_time_slots.is_booked`, a public-safe flag set by the
// create_booking() RPC (see src/lib/bookings.js) — this module never reads
// `booking_slots`/`bookings` directly, so it never needs visibility into
// another customer's booking to know a slot is taken.

const SLOT_MINUTES = 60

function toMinutes(hhmm) {
  const [hours, minutes] = hhmm.split(':').map(Number)
  return hours * 60 + minutes
}

function minutesToTime(totalMinutes) {
  const hours = Math.floor(totalMinutes / 60) % 24
  const minutes = totalMinutes % 60
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
}

// Normalizes a Postgres `time` value ("08:00:00") to "HH:MM".
function normalizeTime(value) {
  return value ? value.slice(0, 5) : value
}

// Formats a Date as a local "YYYY-MM-DD" key (never UTC — a stadium's
// schedule is defined in its own local day, and this must match the
// `slot_date` values stored in `stadium_time_slots`).
export function toDateKey(date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

// In-memory cache of each stadium's weekly schedule (`stadium_availability`
// rows), keyed by stadium id. getWeeklySchedule()/isOpenOnDate() below must
// stay synchronous — src/components/booking/Calendar.jsx calls them per
// rendered day-cell during render, not from an effect — so this cache is
// what lets a real (necessarily async) Supabase read stand behind a sync
// function signature without changing that component. fetchTimeSlots()
// awaits the same cache, so by the time a stadium's availability page has
// loaded once, the calendar's "closed" hints are backed by real data too.
const scheduleCache = new Map()
const scheduleFetches = new Map()

async function loadWeeklySchedule(stadiumId) {
  if (scheduleCache.has(stadiumId)) return scheduleCache.get(stadiumId)
  if (scheduleFetches.has(stadiumId)) return scheduleFetches.get(stadiumId)

  const promise = supabase
    .from('stadium_availability')
    .select('day_of_week, start_time, end_time')
    .eq('stadium_id', stadiumId)
    .then(({ data, error }) => {
      scheduleFetches.delete(stadiumId)
      if (error) throw error
      const rows = data ?? []
      scheduleCache.set(stadiumId, rows)
      return rows
    })
    .catch((error) => {
      scheduleFetches.delete(stadiumId)
      throw error
    })

  scheduleFetches.set(stadiumId, promise)
  return promise
}

// Weekly operating hours for a stadium, mirroring `stadium_availability`
// rows. Synchronous by contract (see comment above): returns the cached
// rows if already loaded, otherwise kicks off a background fetch to warm
// the cache and returns `[]` for this call — callers get accurate data on
// the next render/call once the fetch resolves.
export function getWeeklySchedule(stadiumId) {
  if (!stadiumId) return []
  if (scheduleCache.has(stadiumId)) return scheduleCache.get(stadiumId)
  loadWeeklySchedule(stadiumId).catch(() => {})
  return []
}

export function isOpenOnDate(stadiumId, date) {
  const dayOfWeek = date.getDay()
  return getWeeklySchedule(stadiumId).some((rule) => rule.day_of_week === dayOfWeek)
}

// Concrete bookable slots for one stadium on one date.
//
// Returns `{ hasSchedule, slots }`:
// - `hasSchedule: false` means the stadium has no operating hours configured
//   for that day of week at all (closed that day, or no schedule configured
//   yet) — the page treats this differently from "has a schedule but every
//   slot is booked".
// - `slots`: `{ id, startTime, endTime, label, status }[]`, `status` one of
//   'available' | 'booked' | 'unavailable'.
export async function fetchTimeSlots(stadiumId, dateIso) {
  const date = new Date(`${dateIso}T00:00:00`)
  const dayOfWeek = date.getDay()

  const schedule = await loadWeeklySchedule(stadiumId)
  const rules = schedule.filter((rule) => rule.day_of_week === dayOfWeek)

  if (rules.length === 0) {
    return { hasSchedule: false, slots: [] }
  }

  const { data: slotRows, error } = await supabase
    .from('stadium_time_slots')
    .select('start_time, end_time, is_available, is_booked')
    .eq('stadium_id', stadiumId)
    .eq('slot_date', dateIso)
  if (error) throw error

  const rowByStart = new Map((slotRows ?? []).map((row) => [normalizeTime(row.start_time), row]))

  const slots = []
  for (const rule of rules) {
    const startMinutes = toMinutes(rule.start_time)
    const endMinutes = toMinutes(rule.end_time)

    for (let m = startMinutes; m + SLOT_MINUTES <= endMinutes; m += SLOT_MINUTES) {
      const startTime = minutesToTime(m)
      const endTime = minutesToTime(m + SLOT_MINUTES)
      const row = rowByStart.get(startTime)

      let status = 'available'
      if (row?.is_booked) status = 'booked'
      else if (row && row.is_available === false) status = 'unavailable'

      slots.push({
        id: `${stadiumId}:${dateIso}:${startTime}`,
        startTime,
        endTime,
        label: `${startTime} – ${endTime}`,
        status,
      })
    }
  }

  return { hasSchedule: true, slots }
}

// ---------------------------------------------------------------------------
// Owner-facing schedule management (StadiumSchedulePage).
//
// Reads/writes raw `stadium_availability` rows (including `id`, needed to
// target a single rule for deletion — the customer-facing functions above
// never need it, so they never select it). Authorization is enforced at the
// database layer by the stadium_availability_owner_write RLS policy in
// supabase/schema.sql (checks the stadium belongs to current_owner_id());
// calling these against a stadium the caller doesn't own fails there.
//
// Every function here invalidates scheduleCache for the affected stadium.
// That cache backs the synchronous getWeeklySchedule()/isOpenOnDate() used
// by the customer-facing calendar (see the comment above scheduleCache) —
// without invalidation, an owner who edits their hours and immediately
// looks at their own stadium's calendar in the same session would keep
// seeing the stale pre-edit schedule.
// ---------------------------------------------------------------------------

// All weekly-hours rules for a stadium, in a stable display order. Returns
// full rows (`{ id, stadium_id, day_of_week, start_time, end_time }`) so the
// caller can key a delete off `id`.
export async function fetchAvailabilityRules(stadiumId) {
  const { data, error } = await supabase
    .from('stadium_availability')
    .select('id, stadium_id, day_of_week, start_time, end_time')
    .eq('stadium_id', stadiumId)
    .order('day_of_week')
    .order('start_time')
  if (error) throw error
  scheduleCache.delete(stadiumId)
  return data ?? []
}

// Adds one weekly-hours rule, e.g. { dayOfWeek: 6, startTime: '08:00',
// endTime: '23:00' } for "Saturdays 08:00-23:00". `dayOfWeek` is 0 (Sunday)
// through 6 (Saturday), matching `stadium_availability.day_of_week` and
// JavaScript's `Date#getDay()`. Overlapping/duplicate rules for the same
// stadium+day are not currently rejected by the database (no such
// constraint exists in supabase/schema.sql) — that's an open gap, not
// something this function silently guards against.
export async function addAvailabilityRule(stadiumId, { dayOfWeek, startTime, endTime }) {
  const { data, error } = await supabase
    .from('stadium_availability')
    .insert({
      stadium_id: stadiumId,
      day_of_week: dayOfWeek,
      start_time: startTime,
      end_time: endTime,
    })
    .select()
    .single()
  if (error) throw error
  scheduleCache.delete(stadiumId)
  return data
}

// Updates one weekly-hours rule's day/start/end in place, e.g. correcting
// Saturday's closing time without deleting and re-adding the rule (which
// would briefly leave that day with no published hours at all). `data` is
// the same `{ dayOfWeek, startTime, endTime }` shape addAvailabilityRule
// takes. `stadiumId` is optional but should be passed whenever the caller
// already has it, for the same cache-invalidation reason removeAvailabilityRule
// takes it.
export async function updateAvailabilityRule(ruleId, { dayOfWeek, startTime, endTime }, stadiumId) {
  const { data, error } = await supabase
    .from('stadium_availability')
    .update({
      day_of_week: dayOfWeek,
      start_time: startTime,
      end_time: endTime,
    })
    .eq('id', ruleId)
    .select()
    .single()
  if (error) throw error
  if (stadiumId) scheduleCache.delete(stadiumId)
  return data
}

// Removes one weekly-hours rule by its row id. `stadiumId` is optional but
// should be passed whenever the caller already has it, so the right
// scheduleCache entry gets invalidated (without it, the customer-facing
// cache for that stadium won't reflect the removal until it naturally
// re-fetches for some other reason).
export async function removeAvailabilityRule(availabilityId, stadiumId) {
  const { error } = await supabase.from('stadium_availability').delete().eq('id', availabilityId)
  if (error) throw error
  if (stadiumId) scheduleCache.delete(stadiumId)
}
