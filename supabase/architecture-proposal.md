# Database Architecture Proposal — Sahan Salax Management System

**Status: design proposal only.** No files were modified, no SQL was executed, no
migrations or tables were created as part of producing this document. It reflects Step 3
of the Supabase integration plan — a written proposal to review before any schema work
lands.

## Files Inspected

- `supabase/schema.sql` (full)
- `src/lib/stadiums.js`, `src/lib/availability.js`, `src/lib/supabase.js`
- `src/data/mockStadiums.js`, `src/data/mockAvailability.js`
- `src/context/AuthContext.jsx`, `src/components/ProtectedRoute.jsx`
- `src/pages/customer/StadiumListingPage.jsx`, `StadiumDetailsPage.jsx`,
  `AvailabilityPage.jsx`, `BookingDetailsPage.jsx`, `BookingConfirmationPage.jsx`,
  `MyBookingsPage.jsx`, `SignInPage.jsx`, `SignUpPage.jsx`
- `src/pages/owner/OwnerDashboardPage.jsx`, `ManageStadiumsPage.jsx`,
  `StadiumFormPage.jsx`, `StadiumSchedulePage.jsx`, `OwnerBookingsPage.jsx`
- `src/components/booking/Calendar.jsx`, `TimeSlot.jsx`, `TimeSlotGrid.jsx`,
  `BookingSummary.jsx`, `StadiumCard.jsx`, `AvailabilityStatus.jsx`
- `src/App.jsx` (route map)
- `.env.example`, `.claude/agents/backend-agent.md`, `.claude/agents/frontend-agent.md`
- Confirmed: no `supabase/migrations/` directory exists yet.

---

## 1–2. Business Domain / Recommended Tables — Overview

The existing chain `Owner → Stadium → Schedule → Availability → Booking` is already
correctly reflected in `supabase/schema.sql` and matches everything the frontend consumes.
The recommendation is **evolutionary, not a rewrite**: keep all six existing tables,
tighten a small number of constraints, and add nothing that isn't already implied by real
frontend usage.

### Recommended table set (6 existing + 0 new required now)

| Table | Status |
|---|---|
| `owners` | keep, unchanged |
| `stadiums` | keep, minor additive column possible (see §6) |
| `stadium_availability` | keep, add `check (start_time < end_time)` |
| `stadium_time_slots` | keep, add `check (start_time < end_time)`; clarify generation strategy (see §8) |
| `bookings` | keep, unchanged columns; behavior wrapped in a booking function (see §10) |
| `booking_slots` | keep, **add `unique (time_slot_id)`** (see §10) — this is the critical fix |

No `customers` table is recommended yet — see §4.

---

## 3. Entity Relationship Diagram (text form)

```
auth.users (Supabase Auth)
   │
   ├──< owners (auth_user_id FK, nullable, 0-or-1 per user)
   │        │
   │        └──< stadiums (owner_id FK, cascade) — one owner, many stadiums
   │                 │
   │                 ├──< stadium_availability (stadium_id FK, cascade)
   │                 │        weekly recurring rules: day_of_week, start_time, end_time
   │                 │
   │                 └──< stadium_time_slots (stadium_id FK, cascade)
   │                          concrete per-date bookable units
   │                          unique (stadium_id, slot_date, start_time)
   │                                 │
   │                                 └──< booking_slots (time_slot_id FK)
   │                                          │
   └──< bookings (customer_id FK → auth.users directly, no customers table)
            │        stadium_id FK → stadiums
            └──< booking_slots (booking_id FK, cascade)
```

`booking_slots` is the join table sitting between `bookings` and `stadium_time_slots` — a
booking can span 1+ slots, and (with the fix in §10) each slot can be claimed by at most
one active booking.

---

## 4. Customer / Owner Strategy

**Recommendation: keep the existing asymmetric model — do not add a `customers` table
yet.**

Reasoning, evaluated against the three options considered:

- **Option A (single `profiles` table with a role column)** — would require retiring
  `owners` and re-pointing `stadiums.owner_id`, a real structural change to a table that
  already works. Rejected as unnecessarily disruptive.
- **Option B (separate `customers` / `owners` tables)** — this is what the schema
  *already does* for owners. The question is only whether `customers` needs to exist too.
- **Option C (role via `auth.users` metadata only)** — works for a boolean role flag, but
  `owners` already needs real relational columns, so a bare metadata claim wouldn't
  replace it; it could supplement it.

**Why no `customers` table right now:** `bookings.customer_id` already references
`auth.users.id` directly, and customer-information fields are explicitly undefined —
`BookingDetailsPage.jsx` even says outright that customer information "isn't available
yet." A `customers` profile table's only job would be to hold fields that don't exist yet.
Adding an empty shell table now would be schema speculation, not a real requirement. When
customer-specific fields are defined (a **business rule requiring confirmation**), add
`customers (id uuid pk, auth_user_id uuid references auth.users, ...)` additively;
`bookings.customer_id` can stay pointed at `auth.users.id` indefinitely, so this is a
strictly additive future change, not a breaking one.

**Role determination (conceptual, not implemented):** "owner" is defined by the
*existence* of a row in `owners` with `auth_user_id = auth.uid()`. Every other
authenticated user is implicitly a "customer" — no explicit `customers` row or role flag
is needed for that default. This formalizes the model the schema already encodes rather
than replacing it.

**Gap surfaced (business rule requiring confirmation):** neither `SignUpPage.jsx` nor
`AuthContext.jsx` currently has any concept of "sign up as an owner" — signing up only
creates an `auth.users` row, never an `owners` row. How a user becomes an owner is
undefined and needs a decision before owner-side auth can be wired up.

---

## 5. Stadium Model

Inspecting `mockStadiums.js` and every page that reads `stadium.*` (`StadiumListingPage`,
`StadiumDetailsPage`, `StadiumCard`, `AvailabilityPage`), the frontend consumes exactly
these fields and no others:

**Existing required fields (already in `stadiums`, all in active use):**

- `id` (pk)
- `owner_id` (fk → `owners.id`)
- `name`
- `stadium_number` (shown as "Pitch {n}")
- `stadium_type` (e.g. "7-a-side" — used as both a badge and a filter facet)
- `capacity` (int, dynamic — correctly not constrained to one pitch size)
- `description`
- `location` (free text, e.g. city name — not structured/geocoded)
- `images` (`text[]` of URLs — gallery + thumbnails)
- `created_at`

Every one of these is read somewhere in the frontend today; nothing is unused, nothing is
missing.

**Possible future fields (not present, not required now — do not add speculatively):**

- `status` (e.g. `active` / `inactive` / `draft`) — there is currently no way for an owner
  to unpublish a stadium without deleting it.
- Structured location (`latitude`/`longitude` or a `city`/`region` split) — only relevant
  if a map view or geo-filtering is ever built.
- `price`/currency fields — explicitly out of scope (undefined business rule).

---

## 6. Schedule Strategy

**Recommendation: keep `stadium_availability` exactly as designed — no new schedule
table, no `is_closed` boolean.**

The existing shape (`stadium_id`, `day_of_week` 0–6, `start_time`, `end_time`) already
satisfies the requirement that every stadium has an independent schedule — confirmed by
`mockStadiumAvailability`, which deliberately gives different stadiums different hours on
different days, and gives one stadium zero rows to represent "no schedule configured yet."

**Why no `active`/`closed` boolean column:** a closed day is already represented by *the
absence of a row* for that `(stadium_id, day_of_week)`, not by a row with a flag. This is
the pattern `src/lib/availability.js`'s `getWeeklySchedule`/`isOpenOnDate` already rely on,
and it avoids a contradictory state (a row that says `is_closed = true` but still carries
`start_time`/`end_time` values). Adding a boolean would only create a second way to
express "closed" that could drift out of sync with "row doesn't exist."

**One additive fix recommended:** add `check (start_time < end_time)` to
`stadium_availability` (currently absent) — a trivial integrity gap.

**Optional hardening, not required:** the table permits multiple rows per
`(stadium_id, day_of_week)` with no overlap check — useful for split shifts, but nothing
stops two rows from silently overlapping due to owner data-entry error. A Postgres
exclusion constraint (`gist` + `btree_gist`) would close this cleanly. Listed as an
optional item (see §16 risks), not a required change.

---

## 7. Time-Slot Strategy

The two approaches considered: (A) permanently stored generated slots, vs. (B) computing
availability purely from schedule + bookings. **Recommendation: keep the existing
hybrid — it is neither pure A nor pure B, and that's correct, not accidental.**

Why pure Option B (compute everything on the fly, store nothing) doesn't work:

- `booking_slots.time_slot_id` needs a **stable row to point a foreign key and a
  uniqueness constraint at** (see §9 below — this is where double-booking protection has
  to live). If slots are purely computed, there is no row to lock or constrain, and the
  double-booking guarantee becomes an application-level "check then insert" race instead
  of a database guarantee.
- Owner-side per-slot overrides (blocking a slot for maintenance) are real input data, not
  derivable from the schedule or bookings — `mockTimeSlotOverrides` models this explicitly
  as a category separate from customer bookings. There has to be somewhere to persist
  that fact.

Why pure Option A (pre-generate every slot far into the future at schema-definition time)
is also wrong:

- Storage bloat and staleness: if an owner changes their weekly schedule, every future
  pre-generated row for that stadium is now wrong and has to be regenerated/reconciled
  anyway.

**Recommended approach — "hybrid, lazily materialized":**

- `stadium_availability` remains the single source of truth for recurring hours.
- `stadium_time_slots` rows are generated **on demand for a rolling window** (e.g.
  materialize the next N days the first time they're queried, or via a scheduled
  function/cron that keeps a rolling 60–90 day window populated) rather than generated
  infinitely upfront. This is an implementation detail to design at build time, not now,
  but the direction should be decided before building the real `fetchTimeSlots` query.
- A `stadium_time_slots` row's `is_available` flag stays exclusively an **owner-block**
  flag (matches current mock semantics) — "booked" status is derived at read time from
  whether an active `booking_slots` row references that slot, never stored redundantly on
  `stadium_time_slots` itself.
- Add `check (start_time < end_time)` here too (same gap as §6).

This preserves the exact shape `src/lib/availability.js`'s `fetchTimeSlots` already
returns, so the eventual real query can be dropped into that function without touching any
page.

---

## 8. Booking Strategy

`bookings` already has everything the one-time booking flow needs and nothing it doesn't:

- `id`, `stadium_id` (fk), `customer_id` (fk → `auth.users`), `booking_type` (default
  `'one_time'`, extensibility preserved per the existing comment), `status`
  (`pending | confirmed | cancelled | completed`), `created_at`.
- `booking_slots` correctly models "a booking can span 1+ slots" as a real join table
  rather than a denormalized time range on `bookings` — this is the right relational
  shape and should not be collapsed.

Not inventing (per explicit restriction, confirmed absent from schema and frontend):
payment provider/fields, currency/price, refund/cancellation policy, approval workflow.
`BookingSummary.jsx`'s own comment confirms this is deliberate ("Deliberately holds no
pricing/total — those rules aren't defined yet").

**Business rule requiring confirmation surfaced here:** `status` defaults to `'pending'`,
but with no payment flow defined, what actually transitions a booking from `pending` →
`confirmed`? Nothing in the schema or frontend answers that today. This needs a decision
before booking-creation logic can be finalized.

---

## 9. Double-Booking Protection — the critical gap

**Current state:** `stadium_time_slots` has `unique (stadium_id, slot_date, start_time)`,
which correctly prevents *duplicate slot rows* for the same physical time unit. But
nothing prevents two different `bookings` from both attaching to the *same*
`stadium_time_slots.id` through `booking_slots` — `booking_slots.time_slot_id` has no
uniqueness constraint and no exclusivity check today. Two customers can each get a
`booking_slots` row pointing at the same slot, and both bookings can end up `confirmed`.

**Recommended fix — two layers, not one:**

1. **Hard constraint (defense-in-depth):** add `unique (time_slot_id)` on
   `booking_slots`. This guarantees, at the database level, that a given
   `stadium_time_slots` row can never be referenced by more than one `booking_slots` row
   *at all* — even a client hitting the Supabase REST API directly, bypassing all
   application logic, cannot violate it.
   - Implication: cancelling a booking must **delete** its `booking_slots` row (not just
     flip `bookings.status` to `'cancelled'`) so the slot becomes claimable again —
     otherwise the unique constraint would permanently lock out rebooking of a cancelled
     slot. This should be enforced by whatever booking-cancellation function is eventually
     written (e.g. a trigger on `bookings.status` transitioning to `'cancelled'` that
     deletes the corresponding `booking_slots` rows), not left to be remembered by
     application code.
2. **Transactional booking function (concurrency safety):** booking creation should not
   be a raw client-side `insert into bookings` + `insert into booking_slots`. It should go
   through a single Postgres function (callable via `supabase.rpc(...)`) that, in one
   transaction:
   - `select ... from stadium_time_slots where id = $1 for update` (row lock —
     serializes concurrent attempts at the same slot)
   - verifies `is_available = true` and that no active (`pending`/`confirmed`)
     `booking_slots` row already references it
   - inserts the `bookings` row and the `booking_slots` row together
   - This closes the "check then insert" race condition that the `unique` constraint
     alone catches only *after* the fact (as a rejected second insert, which is correct
     but still worth avoiding via locking for a clean user-facing error rather than a raw
     constraint-violation error).

Both layers matter: the transactional function gives good UX (a clean "slot no longer
available" response); the unique constraint guarantees correctness even if something
bypasses the function (direct table access, a future admin tool, a bug).

---

## 10. Availability Calculation Strategy

Design goal: **Selected Date + Stadium Schedule + Existing Bookings → available / booked /
closed**, without a redundant stored "fully booked" flag.

This is already how `src/lib/availability.js`'s `fetchTimeSlots` computes things in mock
form, and the real implementation should mirror it exactly:

- `hasSchedule: false` (no `stadium_availability` rows for that stadium+day-of-week) →
  **CLOSED**. Computed by checking rule existence, never stored.
- `hasSchedule: true` but every generated slot for that date is `booked`/`unavailable` →
  **FULLY BOOKED**, computed as "no slot in the result set has status `available`" at read
  time (`hasAvailableSlot` in `AvailabilityPage.jsx` already does exactly this
  client-side). No `stadiums.is_fully_booked` or similar column should ever exist — it
  would need to be kept in sync on every booking/cancellation and would be pure derived
  state.
- Per-slot status (`available` / `booked` / `unavailable`) is computed by expanding that
  date's `stadium_time_slots` rows (or the schedule, for a not-yet-materialized date) and
  left-joining active `booking_slots`/`bookings` plus `is_available`.

**Recommendation:** implement this as a single Postgres function (e.g.
`get_stadium_availability(stadium_id, date)` returning `(start_time, end_time, status)`
rows), callable both from `src/lib/availability.js` via `supabase.rpc(...)` and reusable
by any future owner-facing schedule tooling — one calculation path, not duplicated logic
in the frontend and the database.

---

## 11. Authentication Relationships (conceptual only — not implemented)

- `auth.users` remains the Supabase Auth root.
- `owners.auth_user_id` → `auth.users.id`, nullable, 0-or-1 per user (already exists).
- No `customers` table (see §4) — customer identity is `auth.users.id` directly, exactly
  as `bookings.customer_id` already assumes.
- Role determination: "is this user an owner?" =
  `exists (select 1 from owners where auth_user_id = auth.uid())`. Absence = customer
  (default). This can be exposed to the frontend as a small RPC (`current_user_role()`) so
  `ProtectedRoute.jsx`'s open TODO (distinguishing an owner from a customer account is not
  yet defined) can eventually be resolved by a real database-backed check rather than
  trusting only client-side state.

---

## 12. Row Level Security Strategy (conceptual only — no policies written)

No RLS policies exist anywhere in `supabase/schema.sql` today; every table is currently
open to any client holding the anon key. Conceptual design per table:

| Table | Public (anon) | Customer (own rows) | Owner (own stadiums) |
|---|---|---|---|
| `owners` | no access | n/a | select/update own row only |
| `stadiums` | select (discovery is unauthenticated per current routes) | same as public | insert/update/delete only where `owner_id` resolves to their own `owners.id` |
| `stadium_availability` | select (needed for `Calendar.jsx`'s closed-day hinting, unauthenticated) | same as public | write only for their own stadiums |
| `stadium_time_slots` | select only via a computed status (available/booked/unavailable) — **not** raw table access that would let anonymous users see booking existence directly; a view or RPC is the right boundary here | same | owner can toggle `is_available` for their own stadiums only |
| `bookings` | no access | select/insert own rows (`customer_id = auth.uid()`); update limited to their own row's cancellation, if that's the eventual rule | select bookings where `stadium_id` belongs to their stadiums; update status (confirm/complete) |
| `booking_slots` | no access | readable only via a join back to their own `bookings`; **no direct insert** — insert should happen only through the booking function in §9, with RLS denying raw client insert to enforce that | readable via join to bookings on their stadiums |

**Key design point:** `bookings`/`booking_slots` write access should be funneled through
the transactional booking function (§9), with RLS actively *denying* a raw client-side
`insert`, rather than trying to express the double-booking guarantee as an RLS `insert`
policy — RLS policies can't express "and take a row lock and check for conflicts
atomically."

This is flagged as **required work before this schema is production-safe** — not optional
polish.

---

## 13. Migration Strategy

Current state: a single hand-maintained `supabase/schema.sql` draft, no
`supabase/migrations/` directory, nothing deployed to the live Supabase project yet.

**Recommendation:**

- Adopt `supabase/migrations/` using the Supabase CLI's timestamped-file convention
  (`<timestamp>_description.sql`), since nothing is deployed yet — this is the ideal
  moment to start migrations cleanly rather than retrofitting them onto a live schema
  later.
- The **first migration** should be the current `schema.sql` content plus the small
  additive fixes from this proposal (the two `check (start_time < end_time)` constraints
  and the `booking_slots` unique constraint) once those are approved for implementation —
  not before.
- Going forward, every schema change (new column, new constraint, new RLS policy) becomes
  its own additive migration file — no more hand-editing a single draft file in place.
- `schema.sql` should stop being hand-edited directly. Recommend either (a) retiring it in
  favor of the migrations directory being the sole source of truth, with a short README
  note pointing there, or (b) keeping it as a regenerated snapshot (`supabase db dump`)
  refreshed after each migration lands, purely as a human-readable reference. Either is
  reasonable — a process choice, not an architectural one.
- No migration files were created as part of this task, per the design-only restriction.

---

## 14. Summary — Reuse / Change / Remove

**Existing schema elements to reuse as-is:**

- `owners` table structure and its relationship to `stadiums` (correctly supports
  1-owner-to-many-stadiums already).
- `stadiums` columns — all in active frontend use, none superfluous.
- `stadium_availability`'s "absent row = closed" pattern — do not add an `is_closed`
  boolean.
- `stadium_time_slots`'s `unique (stadium_id, slot_date, start_time)`.
- `bookings.booking_type` default `'one_time'` with its extensibility comment — preserve,
  don't implement recurring logic yet.
- `booking_slots` as a real join table (not a denormalized range on `bookings`).
- `bookings.customer_id` referencing `auth.users` directly (no `customers` table needed
  yet).

**Existing schema elements recommended to change (additive, non-destructive):**

- Add `check (start_time < end_time)` to `stadium_availability`.
- Add `check (start_time < end_time)` to `stadium_time_slots`.
- Add `unique (time_slot_id)` to `booking_slots` (the core double-booking fix).
- Enable RLS on every table and add the policies outlined in §12 (currently entirely
  absent).
- Optionally, an exclusion constraint on `stadium_availability` to prevent an owner from
  entering overlapping time ranges for the same day (flagged as optional hardening, not
  required).

**Existing schema elements recommended for removal:** none. Nothing inspected is dead
weight or contradicts the product model.

---

## 15. Risks and Architectural Concerns

1. **Owner-vs-customer signup flow is undefined.** `SignUpPage.jsx` has no role
   selection and never writes an `owners` row — there is currently no path by which a
   real user becomes an owner. Needs a decision (business rule requiring confirmation).
2. **`bookings.status = 'pending' → 'confirmed'` transition trigger is undefined** with
   no payment flow decided yet. Needs a decision.
3. **`getWeeklySchedule`/`isOpenOnDate` in `src/lib/availability.js` are synchronous
   functions**, called directly (unawaited) by `Calendar.jsx` while rendering the month
   grid. A real Supabase-backed implementation is inherently async, so wiring this to live
   data will need either a prefetch/cache strategy (load the month's schedule once, then
   read synchronously from that cache) or a `Calendar.jsx` change to await data — this is
   a frontend-side consequence of a backend design decision and should be coordinated with
   the frontend side before the real query lands, not solved unilaterally on either side.
4. **Cancellation-frees-the-slot behavior is a hard dependency of the recommended
   `unique (time_slot_id)` constraint** (§9) — whatever cancellation mechanism gets built
   must delete the `booking_slots` row (or the constraint will look correct in testing but
   silently block legitimate rebooking after a real cancellation in production).
5. **Public read access to `stadium_time_slots`/`bookings`-derived status must not leak
   customer identity** to anonymous browsers — the RLS design in §12 deliberately routes
   anonymous availability reads through a computed status (view/RPC) rather than raw table
   access, and this needs to be built that way from the start, not retrofitted after a
   naive `select *` policy ships.
6. **No overlap protection on `stadium_availability`** today (optional hardening, §6) —
   low risk since it only affects owner-entered data quality, not customer-facing
   correctness, but worth deciding on before owner-facing schedule editing
   (`StadiumSchedulePage.jsx`, currently a stub) is built.

---

## Business Rules Requiring Confirmation (consolidated)

1. **Owner-vs-customer auth mapping and signup flow** — how a user becomes an owner is
   undefined (§4, §15.1). The proposed model (owner = presence of an `owners` row,
   customer = default/absence) is a proposal, not a decision — needs explicit
   confirmation before implementation.
2. **`bookings.status` transition rules** — what moves a booking from `pending` to
   `confirmed` with no payment flow decided (§8, §15.2).
3. **Cancellation policy mechanics** — whether cancellation is a status flip, a row
   delete, or something else, and who is allowed to cancel (customer, owner, both)
   (§8, §12, §15.4).
4. **Customer-information fields** — deferred entirely; no `customers` table until these
   are defined (§4).
5. **Pricing/currency/payment provider** — still explicitly out of scope, unchanged from
   the existing project stance.

---

No implementation, migration, or file change to the application has been made as part of
this proposal. This document itself is the only file produced. Awaiting the next
instruction before acting on any part of it.
