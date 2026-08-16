import supabase from './supabase'

// Booking creation / read-access layer for the customer booking flow.
//
// Same async-wrapper pattern as src/lib/stadiums.js and
// src/lib/availability.js. Booking creation goes through the `create_booking`
// Postgres RPC (see supabase/schema.sql) rather than a direct `.insert()` —
// that function is the single write path that both validates the slot is
// within the stadium's published hours and atomically claims it (relying on
// the unique constraint on `booking_slots.time_slot_id` so two concurrent
// customers can never both win the same slot). This module never inserts
// into `bookings`/`booking_slots` directly.
//
// Business rules deliberately NOT decided here (see backend agent Section 6
// / Section 10): no pricing/payment field is read or written. A booking
// created here lands as `bookings.status = 'confirmed'` — create_booking()
// (see supabase/schema.sql) now sets that explicitly, since there is no
// owner-approval step per booking (only owner *accounts* require admin
// approval) and no payment flow yet either.

const BOOKING_SELECT = `
  id,
  status,
  booking_type,
  stadium_id,
  customer_id,
  customer_name,
  customer_phone,
  notes,
  created_at,
  stadiums ( name, price ),
  booking_slots ( stadium_time_slots ( slot_date, start_time, end_time ) )
`

function normalizeTime(value) {
  return value ? value.slice(0, 5) : value
}

// Maps every `booking_slots` row into `{ date, startTime, endTime, label }`,
// sorted by date. A one-time booking always has exactly one; a recurring
// booking (see create_recurring_booking() in supabase/schema.sql) has one
// per date that actually succeeded — this is the complete, authoritative
// source of every date/time this booking covers. Anything rendering a
// recurring booking (BookingConfirmationPage, booking-history tables) should
// read from this array rather than the single-slot fields below.
function mapBookingSlots(row) {
  return (row.booking_slots ?? [])
    .map((bookingSlot) => bookingSlot.stadium_time_slots)
    .filter(Boolean)
    .map((slot) => {
      const startTime = normalizeTime(slot.start_time)
      const endTime = normalizeTime(slot.end_time)
      return {
        date: slot.slot_date,
        startTime,
        endTime,
        label: startTime && endTime ? `${startTime} – ${endTime}` : null,
      }
    })
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
}

function mapBookingRow(row) {
  if (!row) return null

  const slots = mapBookingSlots(row)
  // Kept for backward compatibility with existing single-date UI
  // (BookingConfirmationPage's/MyBookingsPage's one-time rendering, etc.) —
  // derived FROM `slots[0]` rather than read separately, so there is only
  // ever one source of truth. For a one-time booking this is its only slot;
  // for a recurring booking this is simply its earliest date, which is not
  // generally what should be displayed on its own (use `slots` instead).
  const firstSlot = slots[0] ?? null

  return {
    id: row.id,
    status: row.status,
    bookingType: row.booking_type ?? null,
    stadiumId: row.stadium_id,
    customerId: row.customer_id,
    stadiumName: row.stadiums?.name ?? null,
    // Per-session price, same value StadiumFormPage lets the owner set — for
    // a recurring booking this is NOT the total; multiply by slots.length to
    // get that (see BookingConfirmationPage/BookingSummary, the only two
    // places that display it).
    stadiumPrice: row.stadiums?.price ?? null,
    date: firstSlot?.date ?? null,
    startTime: firstSlot?.startTime ?? null,
    endTime: firstSlot?.endTime ?? null,
    label: firstSlot?.label ?? null,
    slots,
    customerInfo: {
      fullName: row.customer_name,
      phone: row.customer_phone,
      notes: row.notes,
    },
    createdAt: row.created_at,
  }
}

// Creates a one-time booking for a single stadium/date/time slot.
//
// `slot` is the `{ id, startTime, endTime, label }` shape produced by
// fetchTimeSlots() (src/lib/availability.js) — only startTime/endTime are
// actually sent; `slot.id` is a synthetic client-side key, not a real
// stadium_time_slots id, so the RPC re-resolves the real row itself.
// `customerInfo` is `{ fullName, phone, notes }` (notes optional).
//
// Returns the created booking (same shape as fetchBookingById) on success.
// Throws an Error with a user-presentable message if the slot is no longer
// available (already booked, blocked by the owner, outside the stadium's
// published hours) or if the customer isn't signed in.
export async function createBooking({ stadiumId, dateIso, slot, customerInfo }) {
  const { data, error } = await supabase.rpc('create_booking', {
    p_stadium_id: stadiumId,
    p_slot_date: dateIso,
    p_start_time: slot.startTime,
    p_end_time: slot.endTime,
    p_customer_name: customerInfo.fullName,
    p_customer_phone: customerInfo.phone,
    p_notes: customerInfo.notes || null,
  })

  if (error) {
    throw new Error(error.message || 'Could not create this booking. Please try again.')
  }

  const created = Array.isArray(data) ? data[0] : data
  if (!created?.id) {
    throw new Error('Could not create this booking. Please try again.')
  }

  return fetchBookingById(created.id)
}

// Creates a recurring weekly booking spanning multiple dates (same
// stadium/time-of-day slot, repeated weekly) as ONE booking with MANY
// booking_slots rows, via the `create_recurring_booking` RPC (see the
// "Migration: Recurring weekly booking RPC" comment in supabase/schema.sql).
//
// `dates` is an array of 'YYYY-MM-DD' strings — the frontend is expected to
// have already generated/pre-checked/reviewed these against fetchTimeSlots()
// before calling this (see RecurringDatesPicker,
// src/components/booking/RecurringDatesPicker.jsx). `slot` and
// `customerInfo` are the same shapes createBooking() takes.
//
// Unlike createBooking(), this call can PARTIALLY succeed: some dates may
// fail individually (a last-second race — already booked, or the owner's
// hours/availability changed since the frontend's pre-check) without
// aborting the dates that did succeed. The RPC only throws if literally
// every requested date failed (see the RPC's own comment for the full
// per-date `status` vocabulary); this function surfaces that the same way
// createBooking() surfaces its own failures — catch the Supabase `error`,
// throw a clear Error.
//
// Returns the created booking fetched fresh via fetchBookingById() (for a
// shape consistent with createBooking()'s return value — `slots` here is
// exactly the dates that succeeded) with the RPC's raw per-date `results`
// array attached on top: `{ ...booking, results }`. `results` is what lets a
// results-review screen (or BookingConfirmationPage) show precisely which
// requested dates made it in and which didn't, rather than a single
// success/failure blob.
export async function createRecurringBooking({ stadiumId, dates, slot, customerInfo }) {
  const { data, error } = await supabase.rpc('create_recurring_booking', {
    p_stadium_id: stadiumId,
    p_dates: dates,
    p_start_time: slot.startTime,
    p_end_time: slot.endTime,
    p_customer_name: customerInfo.fullName,
    p_customer_phone: customerInfo.phone,
    p_notes: customerInfo.notes || null,
  })

  if (error) {
    throw new Error(error.message || 'Could not create this recurring booking. Please try again.')
  }

  const bookingId = data?.booking?.id
  if (!bookingId) {
    throw new Error('Could not create this recurring booking. Please try again.')
  }

  const booking = await fetchBookingById(bookingId)
  return { ...booking, results: data.results ?? [] }
}

// Everything BookingConfirmationPage (and My Bookings) needs to render one
// booking: stadium name, date, time, customer info, status.
export async function fetchBookingById(bookingId) {
  const { data, error } = await supabase
    .from('bookings')
    .select(BOOKING_SELECT)
    .eq('id', bookingId)
    .maybeSingle()

  if (error) throw error
  return mapBookingRow(data)
}

// The signed-in customer's own booking history (MyBookingsPage), newest
// first. `bookings.customer_id` references `auth.users.id` directly (see
// supabase/schema.sql) — same session-lookup pattern as
// fetchCurrentOwner()/fetchCurrentAdmin() (src/lib/owners.js,
// src/lib/admins.js) rather than a separate customer-profile table, since
// none exists yet. Returns `[]` (not an error) if nobody is signed in;
// ProtectedRoute already keeps signed-out visitors off this page, but this
// function stays honest about its own contract either way.
//
// `bookings.status` is just a display label here (see Badge usage on the
// page) — there is no approval/confirmation gate on whether a booking shows
// up in this list.
export async function fetchBookingsByCustomer() {
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession()
  if (sessionError) throw sessionError

  const user = sessionData?.session?.user
  if (!user) return []

  const { data, error } = await supabase
    .from('bookings')
    .select(BOOKING_SELECT)
    .eq('customer_id', user.id)
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data ?? []).map(mapBookingRow)
}

// Bookings across every stadium owned by `ownerId` (`owners.id`, not
// `auth.users.id` — see fetchCurrentOwner()), newest first. An owner may
// have one stadium or several (never assume one) — this joins through
// `stadiums` with the `!inner` embedded-resource hint so the
// `.eq('stadiums.owner_id', ...)` filter actually narrows the top-level
// `bookings` rows (a plain left-embed wouldn't); RLS (`bookings_read` in
// supabase/schema.sql) is still the real backstop regardless of query shape.
// OwnerBookingsPage does the date filtering client-side over this one fetch
// (matching against every date in the mapped `slots` array, so a recurring
// booking is found by filtering to any one of its occurrence dates), rather
// than re-querying per date.
export async function fetchBookingsByOwner(ownerId) {
  const { data, error } = await supabase
    .from('bookings')
    .select(
      `
      id,
      status,
      booking_type,
      stadium_id,
      customer_name,
      customer_phone,
      notes,
      created_at,
      stadiums!inner ( name, owner_id ),
      booking_slots ( stadium_time_slots ( slot_date, start_time, end_time ) )
    `,
    )
    .eq('stadiums.owner_id', ownerId)
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data ?? []).map(mapBookingRow)
}

// Every booking system-wide (AdminReportsPage), newest first. Only actually
// returns "everything" for a signed-in admin — enforced server-side by the
// `bookings_select_admin` RLS policy (`using (is_admin())`, additive
// alongside the existing customer/owner `bookings_read` policy, see
// supabase/schema.sql) — anyone else calling this just gets whatever the
// other policies already let them see (their own bookings, or their own
// stadiums'), never silently "every row".
export async function fetchAllBookingsForAdmin() {
  const { data, error } = await supabase
    .from('bookings')
    .select(BOOKING_SELECT)
    .order('created_at', { ascending: false })

  if (error) throw error
  return (data ?? []).map(mapBookingRow)
}
