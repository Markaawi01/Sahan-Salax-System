import supabase from './supabase'

// Stadium read-access layer for the customer discovery pages.
//
// Backed by the real `stadiums` table (public read — see the RLS policies
// added in supabase/schema.sql). Kept as thin async wrappers, same shape as
// every other src/lib/*.js module, so pages never touch Supabase directly.

export async function fetchStadiums() {
  const { data, error } = await supabase.from('stadiums').select('*').order('name')
  if (error) throw error
  return data ?? []
}

export async function fetchStadiumById(stadiumId) {
  const { data, error } = await supabase
    .from('stadiums')
    .select('*')
    .eq('id', stadiumId)
    .maybeSingle()
  if (error) throw error
  return data
}

// Formats a stadium's `price` column for display, in US dollars ("$15",
// "$15.50"). The `stadiums.price` column itself still stores a bare number
// with no currency column (see the "Migration: Stadium price" comment in
// supabase/schema.sql) — "$" is a display-only convention applied here, at
// the one place all three UI surfaces (owner form, customer listing/details,
// booking summary) format price through. If a second currency is ever
// needed, this is the one place that would need to change. Returns null for
// a missing/invalid price so callers can simply omit the price line/badge
// instead of showing "null" or "$NaN".
export function formatStadiumPrice(price) {
  if (price === null || price === undefined || price === '') return null
  const value = Number(price)
  if (Number.isNaN(value)) return null
  // Whole numbers show clean ("$15"); fractional prices keep 2dp ("$15.50")
  // — matches the numeric(10,2) precision the column stores.
  return value % 1 === 0 ? `$${value}` : `$${value.toFixed(2)}`
}

// ---------------------------------------------------------------------------
// Owner-facing writes (ManageStadiumsPage / StadiumFormPage).
//
// Authorization for all of these is enforced at the database layer by the
// stadiums_owner_insert/update/delete RLS policies in supabase/schema.sql
// (each keyed off `owner_id = current_owner_id()`) — passing the wrong
// `ownerId`, or trying to update/delete a stadium that isn't the caller's,
// fails there regardless of what this module does. `ownerId` here is always
// `owners.id` (see src/lib/owners.js `fetchCurrentOwner()`), never
// `auth.users.id`.
// ---------------------------------------------------------------------------

// This owner's stadiums, for the "My Stadiums" list. An owner may have one,
// two, or many stadiums — never assume a single result.
export async function fetchStadiumsByOwner(ownerId) {
  const { data, error } = await supabase
    .from('stadiums')
    .select('*')
    .eq('owner_id', ownerId)
    .order('name')
  if (error) throw error
  return data ?? []
}

// Columns StadiumFormPage is allowed to write. Deliberately exactly the set
// already on the `stadiums` table (see supabase/schema.sql) — no owner_id
// (that's a separate argument, never client-editable via this list), and no
// image *upload*: `images` here is a plain array of URL/text strings the
// form collects, not a file-upload mechanism. Real image upload (e.g.
// Supabase Storage) is out of scope until requested.
//
// `price` is nullable and carries no currency (see the "Migration: Stadium
// price" comment in supabase/schema.sql) — it's a bare number, same as it's
// stored.
const STADIUM_WRITABLE_FIELDS = [
  'name',
  'stadium_number',
  'stadium_type',
  'capacity',
  'description',
  'location',
  'images',
  'price',
]

function pickStadiumFields(data) {
  const payload = {}
  for (const field of STADIUM_WRITABLE_FIELDS) {
    if (data?.[field] !== undefined) payload[field] = data[field]
  }
  return payload
}

// Creates a stadium owned by `ownerId`. `data` is a partial/full subset of
// STADIUM_WRITABLE_FIELDS; unspecified fields are left to their column
// defaults (mostly null).
export async function createStadium(ownerId, data) {
  const payload = { ...pickStadiumFields(data), owner_id: ownerId }
  const { data: row, error } = await supabase
    .from('stadiums')
    .insert(payload)
    .select()
    .single()
  if (error) throw error
  return row
}

// Updates an existing stadium. Only fields present in `data` are changed.
export async function updateStadium(stadiumId, data) {
  const payload = pickStadiumFields(data)
  const { data: row, error } = await supabase
    .from('stadiums')
    .update(payload)
    .eq('id', stadiumId)
    .select()
    .single()
  if (error) throw error
  return row
}

// Pauses/resumes new bookings for a stadium (e.g. while it's under repair)
// without touching its schedule/availability rows. Kept as its own function
// rather than routed through updateStadium/STADIUM_WRITABLE_FIELDS since
// this is a status toggle, not a form-editable field. Enforced server-side
// by the existing stadiums_owner_update RLS policy (owner_id =
// current_owner_id()), same as every other column on this row; the
// create_booking() RPC also re-checks this itself, so this is UX, not the
// real backstop. Already-existing bookings are never touched by this — it
// only blocks *new* ones (see the "accepting_bookings" migration note in
// supabase/schema.sql).
export async function setStadiumAcceptingBookings(stadiumId, accepting) {
  const { data, error } = await supabase
    .from('stadiums')
    .update({ accepting_bookings: accepting })
    .eq('id', stadiumId)
    .select()
    .single()
  if (error) throw error
  return data
}

// Deliberately NOT implemented yet: deleteStadium(stadiumId).
//
// `stadiums` already cascades on delete through stadium_availability,
// stadium_time_slots, bookings, and booking_slots (see the `on delete
// cascade` foreign keys in supabase/schema.sql — this predates this
// change, not introduced by it). A hard delete here would silently destroy
// a stadium's real booking history along with it, which is exactly the
// kind of destructive action the backend agent's rules say to flag rather
// than implement unasked. ManageStadiumsPage's current stub doesn't show a
// delete action either. If "remove a stadium" turns out to be a required
// feature, it needs an explicit decision first — hard delete (accept the
// cascade) vs. a soft-delete/archive flag (e.g. an `is_active` column) that
// hides it from customer browsing without destroying booking records.
// Business rule requiring confirmation.
