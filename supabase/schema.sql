-- Sahan Salax Management System — draft schema
--
-- This is a starting point derived from the product requirements in
-- .claude/agents/frontend-agent.md, NOT a finalized backend design.
-- Business rules that are explicitly undefined there (recurring-booking
-- rules, exact payment flow, owner-vs-customer auth model) are intentionally
-- left open — extend this rather than treating it as fixed.

create table if not exists owners (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid references auth.users (id),
  username text unique not null,
  created_at timestamptz not null default now()
);

-- One owner can have multiple stadiums (do not assume 1:1).
create table if not exists stadiums (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references owners (id) on delete cascade,
  name text not null,
  stadium_number text,
  stadium_type text,
  capacity int, -- dynamic: e.g. 8/10/12-a-side up to 11-a-side, not fixed
  description text,
  location text,
  images text[],
  created_at timestamptz not null default now()
);

-- Per-stadium recurring weekly availability (e.g. "Saturdays 08:00-23:00").
-- Each stadium configures its own hours independently.
create table if not exists stadium_availability (
  id uuid primary key default gen_random_uuid(),
  stadium_id uuid not null references stadiums (id) on delete cascade,
  day_of_week int not null check (day_of_week between 0 and 6),
  start_time time not null,
  end_time time not null
);

-- Concrete bookable slots for a specific date, generated from
-- stadium_availability (or overridden per date).
create table if not exists stadium_time_slots (
  id uuid primary key default gen_random_uuid(),
  stadium_id uuid not null references stadiums (id) on delete cascade,
  slot_date date not null,
  start_time time not null,
  end_time time not null,
  is_available boolean not null default true,
  unique (stadium_id, slot_date, start_time)
);

create table if not exists bookings (
  id uuid primary key default gen_random_uuid(),
  stadium_id uuid not null references stadiums (id) on delete cascade,
  customer_id uuid not null references auth.users (id),
  booking_type text not null default 'one_time', -- one_time | monthly | recurring — TODO: rules not yet defined
  status text not null default 'pending', -- pending | confirmed | cancelled | completed
  created_at timestamptz not null default now()
);

-- A booking can span one or more time slots.
create table if not exists booking_slots (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references bookings (id) on delete cascade,
  time_slot_id uuid not null references stadium_time_slots (id)
);

-- ============================================================================
-- Migration: Customer Information fields, booking-conflict prevention, and
-- Row Level Security.
--
-- Added when the Customer Information step (full name, phone, notes — email
-- comes from the signed-in auth session) and real booking-creation logic
-- were built. Paste this whole block into the Supabase SQL editor to apply
-- it to a live project; every statement is written to be safe to re-run.
--
-- Business rules deliberately NOT decided here (see backend agent Section 6
-- and the skill's "never invent business rules" rule) — narrowest possible
-- implementation only, open questions called out inline:
--   - Owner-vs-customer auth mapping stays exactly as it already was
--     (owners.auth_user_id -> auth.users; bookings.customer_id ->
--     auth.users directly, no `customers` table). Not resolved here.
--   - Booking cancellation/refund is undefined, so there is NO update/delete
--     policy on `bookings` — a booking can be created and read, but nothing
--     can currently change its status through the client. Add that policy
--     once cancellation rules are decided.
--   - Booking status on creation is left at the existing default
--     ('pending') rather than assumed to be 'confirmed', since there is no
--     payment step to gate on yet.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. Customer Information fields on `bookings`
-- ---------------------------------------------------------------------------
alter table bookings add column if not exists customer_name text;
alter table bookings add column if not exists customer_phone text;
alter table bookings add column if not exists notes text;

-- Backfill safety net only (this table should have no real rows yet) so the
-- not-null constraints below can never fail against pre-existing data.
update bookings set customer_name = '' where customer_name is null;
update bookings set customer_phone = '' where customer_phone is null;

alter table bookings alter column customer_name set not null;
alter table bookings alter column customer_phone set not null;
-- notes stays nullable — it's an optional free-text field.

-- ---------------------------------------------------------------------------
-- 2. Public-safe slot status on `stadium_time_slots`
--
-- `is_available` already exists for the owner blocking a slot (e.g.
-- maintenance). `is_booked` is new: set only by create_booking() below when
-- a booking wins that slot. Keeping this as a public boolean (rather than
-- having the frontend infer "booked" by reading `booking_slots`) means
-- anonymous customers can see which slots are taken without RLS ever having
-- to expose another customer's booking row to them.
-- ---------------------------------------------------------------------------
alter table stadium_time_slots add column if not exists is_booked boolean not null default false;

-- ---------------------------------------------------------------------------
-- 3. Close the double-booking gap: a time slot can be claimed by at most one
-- booking_slots row, ever. This is the actual conflict-safety guarantee;
-- everything else (is_booked, the RPC below) is convenience/UX on top of it.
-- ---------------------------------------------------------------------------
do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'booking_slots_time_slot_id_key'
  ) then
    alter table booking_slots
      add constraint booking_slots_time_slot_id_key unique (time_slot_id);
  end if;
end $$;

-- ---------------------------------------------------------------------------
-- 4. Row Level Security
-- ---------------------------------------------------------------------------

-- Helper: the calling user's own `owners.id`, or null if they're not signed
-- in as an owner. Runs with the caller's own privileges (not security
-- definer) — it can only ever see the caller's own owners row, via the
-- owners_select_own policy below, so it can't be used to probe other rows.
create or replace function current_owner_id()
returns uuid
language sql
stable
set search_path = public, pg_temp
as $$
  select id from owners where auth_user_id = auth.uid();
$$;

grant execute on function current_owner_id() to anon, authenticated;

-- owners: an owner can only see/manage their own profile row.
alter table owners enable row level security;

drop policy if exists "owners_select_own" on owners;
create policy "owners_select_own" on owners
  for select using (auth_user_id = auth.uid());

drop policy if exists "owners_insert_own" on owners;
create policy "owners_insert_own" on owners
  for insert with check (auth_user_id = auth.uid());

drop policy if exists "owners_update_own" on owners;
create policy "owners_update_own" on owners
  for update using (auth_user_id = auth.uid()) with check (auth_user_id = auth.uid());

-- stadiums: public can browse; only the owning owner can write.
alter table stadiums enable row level security;

drop policy if exists "stadiums_public_read" on stadiums;
create policy "stadiums_public_read" on stadiums
  for select using (true);

drop policy if exists "stadiums_owner_insert" on stadiums;
create policy "stadiums_owner_insert" on stadiums
  for insert with check (owner_id = current_owner_id());

drop policy if exists "stadiums_owner_update" on stadiums;
create policy "stadiums_owner_update" on stadiums
  for update using (owner_id = current_owner_id()) with check (owner_id = current_owner_id());

drop policy if exists "stadiums_owner_delete" on stadiums;
create policy "stadiums_owner_delete" on stadiums
  for delete using (owner_id = current_owner_id());

-- stadium_availability: public can read a stadium's weekly hours; only the
-- owning owner can write them.
alter table stadium_availability enable row level security;

drop policy if exists "stadium_availability_public_read" on stadium_availability;
create policy "stadium_availability_public_read" on stadium_availability
  for select using (true);

drop policy if exists "stadium_availability_owner_write" on stadium_availability;
create policy "stadium_availability_owner_write" on stadium_availability
  for all
  using (stadium_id in (select id from stadiums where owner_id = current_owner_id()))
  with check (stadium_id in (select id from stadiums where owner_id = current_owner_id()));

-- stadium_time_slots: public can read concrete slot status (needed to
-- browse availability while signed out); only the owning owner can write
-- directly (e.g. blocking a slot for maintenance). Slots are also written
-- by create_booking() below, which runs as SECURITY DEFINER and so isn't
-- subject to this policy.
alter table stadium_time_slots enable row level security;

drop policy if exists "stadium_time_slots_public_read" on stadium_time_slots;
create policy "stadium_time_slots_public_read" on stadium_time_slots
  for select using (true);

drop policy if exists "stadium_time_slots_owner_write" on stadium_time_slots;
create policy "stadium_time_slots_owner_write" on stadium_time_slots
  for all
  using (stadium_id in (select id from stadiums where owner_id = current_owner_id()))
  with check (stadium_id in (select id from stadiums where owner_id = current_owner_id()));

-- bookings: a customer can read/create their own bookings; a stadium owner
-- can read bookings made against their own stadium(s). No update/delete
-- policy — see the open cancellation-rules note above.
alter table bookings enable row level security;

drop policy if exists "bookings_read" on bookings;
create policy "bookings_read" on bookings
  for select using (
    customer_id = auth.uid()
    or stadium_id in (select id from stadiums where owner_id = current_owner_id())
  );

drop policy if exists "bookings_customer_insert" on bookings;
create policy "bookings_customer_insert" on bookings
  for insert with check (customer_id = auth.uid());

-- booking_slots: readable by whoever can see the parent booking (customer or
-- stadium owner). No insert/update/delete policy for any client role — the
-- only way a row is created is through create_booking() (SECURITY DEFINER),
-- which is what keeps the unique constraint above race-safe: a client can
-- never insert into booking_slots directly and bypass it.
alter table booking_slots enable row level security;

drop policy if exists "booking_slots_read_via_booking" on booking_slots;
create policy "booking_slots_read_via_booking" on booking_slots
  for select using (
    exists (
      select 1 from bookings b
      where b.id = booking_slots.booking_id
        and (
          b.customer_id = auth.uid()
          or b.stadium_id in (select id from stadiums where owner_id = current_owner_id())
        )
    )
  );

-- ---------------------------------------------------------------------------
-- 5. Transactional booking-creation RPC
--
-- The single write path for one-time bookings: validates the slot is within
-- the stadium's published hours, atomically gets-or-creates the concrete
-- stadium_time_slots row, and relies on the unique constraint on
-- booking_slots.time_slot_id (section 3) to guarantee at most one booking
-- ever wins a given slot even under concurrent requests — the second
-- concurrent caller gets a clear "already booked" error instead of silently
-- double-booking the stadium.
--
-- SECURITY DEFINER so it can write to stadium_time_slots/booking_slots on
-- the customer's behalf despite those tables' owner-only/no-client-insert
-- policies above. Must be created by a role that owns these tables (e.g. via
-- the Supabase SQL editor, running as postgres) so it actually bypasses RLS
-- as intended — Postgres RLS does not apply to a table's owning role.
-- ---------------------------------------------------------------------------
create or replace function create_booking(
  p_stadium_id uuid,
  p_slot_date date,
  p_start_time time,
  p_end_time time,
  p_customer_name text,
  p_customer_phone text,
  p_notes text default null
)
returns bookings
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_day_of_week int;
  v_slot_id uuid;
  v_slot_end_time time;
  v_slot_available boolean;
  v_slot_booked boolean;
  v_booking bookings;
begin
  if auth.uid() is null then
    raise exception 'Must be signed in to create a booking';
  end if;

  if coalesce(trim(p_customer_name), '') = '' then
    raise exception 'customer_name is required';
  end if;

  if coalesce(trim(p_customer_phone), '') = '' then
    raise exception 'customer_phone is required';
  end if;

  if p_end_time <= p_start_time then
    raise exception 'Invalid time slot';
  end if;

  v_day_of_week := extract(dow from p_slot_date);

  if not exists (
    select 1 from stadium_availability sa
    where sa.stadium_id = p_stadium_id
      and sa.day_of_week = v_day_of_week
      and sa.start_time <= p_start_time
      and sa.end_time >= p_end_time
  ) then
    raise exception 'Requested time is outside this stadium''s published hours';
  end if;

  -- Get-or-create the concrete slot row for this stadium/date/time,
  -- atomically (ON CONFLICT), so two concurrent callers can't both insert
  -- it. `do update set start_time = excluded.start_time` is a no-op update
  -- used only to force RETURNING on the conflict path.
  insert into stadium_time_slots (stadium_id, slot_date, start_time, end_time)
  values (p_stadium_id, p_slot_date, p_start_time, p_end_time)
  on conflict (stadium_id, slot_date, start_time)
    do update set start_time = excluded.start_time
  returning id, end_time, is_available, is_booked
    into v_slot_id, v_slot_end_time, v_slot_available, v_slot_booked;

  if v_slot_end_time <> p_end_time then
    raise exception 'Slot time mismatch for this stadium/date/time';
  end if;

  if not v_slot_available then
    raise exception 'This time slot is not available';
  end if;

  if v_slot_booked then
    raise exception 'This time slot has already been booked';
  end if;

  insert into bookings (stadium_id, customer_id, customer_name, customer_phone, notes)
  values (p_stadium_id, auth.uid(), trim(p_customer_name), trim(p_customer_phone), nullif(trim(p_notes), ''))
  returning * into v_booking;

  begin
    insert into booking_slots (booking_id, time_slot_id) values (v_booking.id, v_slot_id);
  exception when unique_violation then
    raise exception 'This time slot was just booked by someone else. Please choose another slot.';
  end;

  update stadium_time_slots set is_booked = true where id = v_slot_id;

  return v_booking;
end;
$$;

grant execute on function create_booking(uuid, date, time, time, text, text, text) to authenticated;

-- ============================================================================
-- Migration: Owner stadium/schedule management support
--
-- Added when src/lib/owners.js (owner sign-up/sign-in) and the owner-facing
-- write functions in src/lib/stadiums.js and src/lib/availability.js were
-- built. Paste this block into the Supabase SQL editor; it's safe to re-run.
--
-- No new RLS policies were needed: owners_insert_own, owners_select_own,
-- stadiums_owner_insert/update/delete, and stadium_availability_owner_write
-- (all added in the migration block above) already cover everything the new
-- library functions do — fetchStadiumsByOwner/createStadium/updateStadium
-- and fetchAvailabilityRules/addAvailabilityRule/removeAvailabilityRule all
-- go through the same tables those existing policies already govern. This
-- block only adds one data-integrity constraint that was genuinely missing.
--
-- Operational requirement this depends on that is NOT expressible in SQL:
-- the Supabase project's Auth settings must have "Confirm email" DISABLED
-- for the Email provider (dashboard: Authentication -> Providers -> Email).
-- Owners authenticate with username+password only — src/lib/owners.js
-- derives a synthetic, unreachable email from the username, which can never
-- be confirmed. If confirmation is required, supabase.auth.signUp() will
-- not return a live session, and the `owners` insert that immediately
-- follows it in signUpOwner() will fail RLS (owners_insert_own needs
-- auth.uid() from an active session) on every single sign-up.
--
-- Known open gap, NOT fixed here (flagging per the "don't invent business
-- rules"/"don't silently leave gaps unresolved" rules): nothing prevents an
-- owner from entering two overlapping stadium_availability rules for the
-- same stadium+day (e.g. 08:00-12:00 and 10:00-14:00). The existing
-- create_booking() RPC is unaffected (it only checks a requested slot falls
-- within *some* rule's range), but overlapping rules would be a confusing
-- thing for an owner to accidentally create. Closing this fully needs an
-- exclusion constraint (requires the btree_gist extension) or an
-- application-level check — deliberately not added without confirmation
-- that it's wanted, since it changes what input StadiumSchedulePage is
-- allowed to submit.
-- ============================================================================

do $$
begin
  if not exists (
    select 1 from pg_constraint where conname = 'stadium_availability_time_range_check'
  ) then
    alter table stadium_availability
      add constraint stadium_availability_time_range_check check (end_time > start_time);
  end if;
end $$;

-- ============================================================================
-- Migration: Owner sign-up + admin-approval workflow, and password reset.
--
-- Added to move owner sign-up off the synthetic-email scheme onto the
-- owner's real email, gate stadium management behind admin approval, and
-- document the (schema-free) forgot/reset-password flow. Paste this whole
-- block into the Supabase SQL editor; every statement is written to be safe
-- to re-run.
--
-- *** THIS SUPERSEDES A PRIOR OPERATIONAL INSTRUCTION — READ THIS FIRST ***
-- The "Owner stadium/schedule management support" migration block above, and
-- the header comment in src/lib/owners.js, both tell you to DISABLE "Confirm
-- email" (Authentication -> Providers -> Email) because owners were signing
-- up under a synthetic, unreachable ".invalid" email that could never be
-- confirmed. That instruction is now WRONG and must be reversed:
--   - Owners now sign up with a real email address (typed manually, or
--     obtained pre-verified via "Sign up with Google"), so "Confirm email"
--     should be RE-ENABLED so real owners actually verify real addresses.
--   - src/lib/owners.js's header comment, `usernameToEmail`/`slugifyUsername`
--     synthetic-email derivation, and its "Confirm email must be disabled"
--     note are now STALE. This SQL migration cannot edit that JS file (out of
--     scope for a SQL-only deliverable) — whoever next touches
--     src/lib/owners.js must rewrite signUpOwner()/signInOwner() to collect
--     and use a real email plus the new fields below, and must stop deriving
--     a synthetic email. Flagging here so that work isn't done against a
--     stale assumption.
--
-- Business rules deliberately NOT decided here, per the "never invent
-- business rules" rule — flagged, not built:
--   - Whether a rejected owner can re-apply (resubmit sign-up under the same
--     or a new email/username), and whether an admin rejection is final or
--     reversible. `approval_status` supports moving back to 'pending' or
--     'approved' from 'rejected' at the SQL level (no state-machine
--     constraint is enforced) — but no UI/RPC decision about who is allowed
--     to trigger that transition is made here.
--   - Whether a pending or rejected owner may still sign in and see a
--     "pending"/"rejected" status screen (this schema allows it — auth
--     sign-in is untouched by approval_status — but the product hasn't
--     confirmed that's the intended UX vs. blocking sign-in entirely).
--   - Whether admins can see/edit fields beyond approval_status (this
--     migration's owners_update_admin policy technically allows an admin to
--     update any column on any owners row, e.g. username, since Postgres RLS
--     is row-level, not column-level — the trigger below only restricts
--     *owners* from changing their own approval_status, it does not restrict
--     what an admin can change). If admins should be limited to only
--     approval_status, that needs a column-level policy/trigger, not added
--     here without confirmation.
--   - No notification (email to the owner on approval/rejection) is defined
--     or built here — Supabase Auth sends its own confirmation-link email
--     automatically once "Confirm email" is re-enabled, but an
--     approved/rejected notification is a separate, undefined concern.
--
-- Operational data-continuity note (read before running against a live
-- project with existing owner rows): `approval_status` defaults to
-- 'pending' for every row, INCLUDING owners that already exist today. Once
-- this migration runs, current_owner_id() (redefined below) stops resolving
-- for any owner whose approval_status isn't 'approved' — meaning existing
-- owners will immediately lose the ability to manage their stadiums until an
-- admin approves them (they can still sign in and read their own profile;
-- see owners_select_own/owners_update_own, which are untouched). If you want
-- existing owners grandfathered in as already-approved, uncomment the
-- backfill statement in section 1 below BEFORE relying on this in a project
-- with real existing owner rows. This is intentionally left commented out
-- rather than run automatically, since silently mass-approving existing rows
-- is itself a decision, not a default this migration should make for you.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1. New owner profile fields + approval workflow
-- ---------------------------------------------------------------------------
alter table owners add column if not exists full_name text;
alter table owners add column if not exists phone text;

-- `email` is the owner's real address (also used as the Supabase Auth email
-- for new sign-ups going forward). Deliberately left NULLABLE, unlike the
-- customer_name/customer_phone backfill pattern above: there is no real
-- email to backfill for owners created under the old synthetic-email
-- scheme, and fabricating one (or defaulting to '') would collide across
-- every legacy row if a uniqueness constraint were ever added later. No
-- uniqueness constraint is added here either — auth.users already enforces
-- email uniqueness at the Supabase Auth layer for every *new* sign-up (see
-- signUpOwner rewrite note above), which is where it actually matters; a
-- redundant unique constraint on owners.email would only create a conflict
-- with the necessarily-non-unique blank/duplicate values on legacy rows.
alter table owners add column if not exists email text;

-- Backfill safety net for the two fields that DO get a not-null constraint
-- below (this mirrors the customer_name/customer_phone pattern above) — safe
-- against legacy rows that predate this migration.
update owners set full_name = '' where full_name is null;
update owners set phone = '' where phone is null;

alter table owners alter column full_name set not null;
alter table owners alter column phone set not null;
-- email stays nullable — see comment above.

alter table owners add column if not exists approval_status text
  not null default 'pending'
  check (approval_status in ('pending', 'approved', 'rejected'));

-- Email-verification state: DERIVED from auth.users.email_confirmed_at, NOT
-- duplicated as a column on `owners`. Rationale: a duplicated boolean/column
-- here would need to be kept in sync with Supabase Auth's own confirmation
-- state (e.g. via a trigger on auth.users, which Supabase manages and which
-- is riskier to hook than reading the authoritative value on demand), and
-- would go stale the moment it drifted. The tradeoff: auth.users is NOT
-- exposed to PostgREST/the client at all (it's outside the `public` schema
-- the API serves), so nothing in `owners` alone lets an admin UI display
-- "verified?" for the approval queue. owner_email_confirmed() below is a
-- narrow, purpose-built SECURITY DEFINER bridge that exists solely to make
-- this "derive, don't duplicate" choice actually usable from the client.
--
-- Uncomment to grandfather in every owner that already exists today as
-- already-approved (see the operational note in the block header above):
-- update owners set approval_status = 'approved';

-- ---------------------------------------------------------------------------
-- 2. `admins` table
--
-- Admin rows are provisioned only by whoever administers the Supabase
-- project directly (SQL editor / dashboard) — see supabase/admin-setup.sql.
-- There is deliberately NO insert policy on this table reachable by anon or
-- authenticated, so a client can never make itself an admin.
-- ---------------------------------------------------------------------------
create table if not exists admins (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid unique references auth.users (id),
  email text,
  created_at timestamptz not null default now()
);

alter table admins enable row level security;

-- An admin can see their own admins row (needed so is_admin() below can
-- resolve at all — see current_owner_id()'s identical reasoning above).
-- No insert/update/delete policy exists for any client role.
drop policy if exists "admins_select_own" on admins;
create policy "admins_select_own" on admins
  for select using (auth_user_id = auth.uid());

-- ---------------------------------------------------------------------------
-- 3. is_admin() helper — same pattern as current_owner_id() above.
-- ---------------------------------------------------------------------------
create or replace function is_admin()
returns boolean
language sql
stable
set search_path = public, pg_temp
as $$
  select exists (select 1 from admins where auth_user_id = auth.uid());
$$;

grant execute on function is_admin() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4. Extend `owners` RLS for admins, and stop an owner from approving
-- themselves.
--
-- owners_select_own / owners_insert_own / owners_update_own (added in the
-- migration block above) are all UNCHANGED and still apply. This section
-- only adds admin-reach policies on top, plus a trigger that blocks
-- approval_status from being changed through any path except an admin one.
-- Postgres RLS is row-level, not column-level, so "an owner can update their
-- own row but not this one column" cannot be expressed by
-- using/with check alone — a BEFORE UPDATE trigger is the mechanism used
-- here instead, and it applies regardless of which RLS policy let the
-- update through.
-- ---------------------------------------------------------------------------
drop policy if exists "owners_select_admin" on owners;
create policy "owners_select_admin" on owners
  for select using (is_admin());

drop policy if exists "owners_update_admin" on owners;
create policy "owners_update_admin" on owners
  for update using (is_admin()) with check (is_admin());

create or replace function owners_prevent_self_approval_change()
returns trigger
language plpgsql
set search_path = public, pg_temp
as $$
begin
  if new.approval_status is distinct from old.approval_status and not is_admin() then
    raise exception 'Only an admin can change approval_status.';
  end if;
  return new;
end;
$$;

drop trigger if exists owners_prevent_self_approval_change_trg on owners;
create trigger owners_prevent_self_approval_change_trg
  before update on owners
  for each row
  execute function owners_prevent_self_approval_change();

-- ---------------------------------------------------------------------------
-- 5. Gate stadium management on approval — single enforcement point.
--
-- current_owner_id() (defined in the migration block above) is redefined
-- here to only resolve for an APPROVED owner. Every policy that already
-- depends on current_owner_id() — stadiums_owner_insert/update/delete,
-- stadium_availability_owner_write, stadium_time_slots_owner_write, and the
-- owner side of bookings_read — automatically becomes approval-gated as a
-- result, with no changes needed to those policies themselves (see the
-- backend skill's "avoid duplicating existing logic" principle). A
-- pending/rejected owner therefore cannot create/update/delete a stadium,
-- its schedule, or its slots, but CAN still sign in and read/update their
-- own `owners` profile row (owners_select_own/owners_update_own use
-- `auth_user_id = auth.uid()` directly, not current_owner_id(), so those are
-- unaffected — this is what lets a pending owner see a "pending approval"
-- status screen after logging in).
-- ---------------------------------------------------------------------------
create or replace function current_owner_id()
returns uuid
language sql
stable
set search_path = public, pg_temp
as $$
  select id from owners where auth_user_id = auth.uid() and approval_status = 'approved';
$$;

-- ---------------------------------------------------------------------------
-- 6. owner_login_email(username) — resolve a username to its real email.
--
-- The client can no longer derive an owner's email from their username by
-- formula (it's a real address now, chosen by the owner, not a synthetic
-- slug) — so sign-in needs a lookup step before calling
-- supabase.auth.signInWithPassword({ email, password }). owners_select_own
-- only lets a signed-in owner read their OWN row, which is useless here
-- (nobody is signed in yet at the point sign-in needs this), so this must be
-- SECURITY DEFINER to bypass RLS and look up any username's email.
--
-- Username-enumeration tradeoff (accepted, not fixed): because this returns
-- an actual email for a valid username and null otherwise, an anonymous
-- caller can use it to probe whether a given username exists (a null vs.
-- non-null response leaks that), the same way most "forgot password" flows
-- do. It does NOT leak the password, approval_status, or anything else. This
-- is judged an acceptable, minor tradeoff for username-based owner sign-in
-- to keep working without the frontend ever seeing/storing a
-- username->email table itself; revisit if that tradeoff turns out not to
-- be acceptable.
-- ---------------------------------------------------------------------------
create or replace function owner_login_email(p_username text)
returns text
language sql
stable
security definer
set search_path = public, pg_temp
as $$
  select email from owners where username = p_username;
$$;

grant execute on function owner_login_email(text) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 7. owner_email_confirmed(owner_id) — admin/owner-only bridge to
-- auth.users.email_confirmed_at (see the "derive, don't duplicate" note in
-- section 1). Callable only by an admin, or by the owner themselves about
-- their own row; anyone else gets an exception, not a silent null, so a
-- caller can't use this to probe arbitrary owner IDs.
-- ---------------------------------------------------------------------------
create or replace function owner_email_confirmed(p_owner_id uuid)
returns boolean
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_auth_user_id uuid;
  v_confirmed_at timestamptz;
begin
  select auth_user_id into v_auth_user_id from owners where id = p_owner_id;
  if v_auth_user_id is null then
    return null;
  end if;

  if not (is_admin() or v_auth_user_id = auth.uid()) then
    raise exception 'Not authorized to view this owner''s email verification status';
  end if;

  select email_confirmed_at into v_confirmed_at from auth.users where id = v_auth_user_id;
  return v_confirmed_at is not null;
end;
$$;

grant execute on function owner_email_confirmed(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 8. Forgot / reset password — customers AND owners.
--
-- No schema change is needed for this: it's native Supabase Auth
-- (supabase.auth.resetPasswordForEmail(email) to send the reset link, then
-- supabase.auth.updateUser({ password }) once the user lands back on the
-- app via that link with a recovery session). This works identically for a
-- customer (their own real email) and for an owner (their real email,
-- resolved via owner_login_email() above if the owner-facing form only
-- collects a username, or collected directly if the reset form asks the
-- owner for their email instead).
--
-- OPERATIONAL REQUIREMENT (dashboard config, not SQL): the redirect URL
-- passed as `resetPasswordForEmail(email, { redirectTo })` MUST be
-- allowlisted under Authentication -> URL Configuration -> Redirect URLs in
-- the Supabase dashboard, or Supabase will reject/ignore the reset request.
-- This needs an entry for every environment the app runs in (e.g. local dev
-- origin, and the deployed production origin) pointing at whatever
-- route/page handles the recovery session and shows the "set new password"
-- form. This is the same allowlist requirement Supabase applies to
-- OAuth-provider redirects (relevant for the Google sign-up path referenced
-- in section 1's header comment) — both need their redirect targets added
-- here.
-- ---------------------------------------------------------------------------

-- ============================================================================
-- Migration: Stadium price
--
-- Lets a stadium owner set a price for their stadium, and lets customers see
-- it. Small, purely additive change — paste into the Supabase SQL editor;
-- safe to re-run.
--
-- Nullable, not backfilled: existing stadiums won't have a price set, and
-- nothing in the product requirements forces one to be set at creation time,
-- so this does not force a not-null backfill the way the customer_name/
-- customer_phone/full_name/phone columns above did.
--
-- numeric(10,2), not int/float: this is money and must never silently round
-- or lose precision the way a float can.
--
-- Business rule requiring confirmation — currency: no currency is specified
-- anywhere in this schema or the product requirements. `price` is stored as
-- a bare number with no currency column/assumption (not even an implicit
-- one). If a currency ever needs to be explicit (multi-currency support,
-- locale-aware display formatting), that is a follow-up migration, not
-- decided here.
--
-- Business rule requiring confirmation — payment: no payment integration
-- exists yet (the user has mentioned a possible future "Hormuud" local
-- payment API integration, not built or designed here). This migration only
-- stores/exposes a displayable number for a stadium; it is not transactional
-- and does not touch bookings, pricing-at-booking-time, or any charge flow.
--
-- No RLS change needed, and none added here: `stadiums_public_read` (added
-- in the first migration block above) already does `for select using (true)`
-- with no column list, so it already exposes every column on `stadiums`,
-- including this new one, to anyone browsing stadiums. `stadiums_owner_insert`
-- and `stadiums_owner_update` already check `owner_id = current_owner_id()`
-- at the row level with no column list, so they already cover writes to this
-- new column the same as every other column on the row. This is genuinely a
-- no-op for RLS — adding a redundant policy here would just duplicate
-- coverage that already exists.
-- ============================================================================

alter table stadiums add column if not exists price numeric(10,2);

-- ============================================================================
-- Migration: Bookings confirm immediately, per-stadium booking pause, and
-- admin read access to all bookings.
--
-- Three additive changes. Paste this whole block into the Supabase SQL
-- editor; every statement is written to be safe to re-run.
--
-- Business rule already decided (not re-litigated here): there is no
-- owner-approval step per individual booking — only owner *accounts* require
-- admin approval (the unrelated, existing approval_status workflow above).
-- Once a customer completes the booking flow, the booking is done.
-- ============================================================================

-- ---------------------------------------------------------------------------
-- 1 & 2. Redefine create_booking(): bookings insert as 'confirmed', and a
-- paused stadium (accepting_bookings = false) rejects new bookings.
--
-- accepting_bookings lets an owner temporarily pause bookings for one of
-- their stadiums (e.g. for repairs/rebuilding) without touching its
-- schedule/availability rows. Default true so every existing and newly
-- created stadium keeps accepting bookings unless an owner explicitly pauses
-- it.
--
-- No RLS policy change needed for this column: `stadiums_public_read`
-- (`using (true)`, no column list) already exposes it to every reader —
-- customers need to see a stadium is paused — and `stadiums_owner_update`
-- (`owner_id = current_owner_id()`, row-level, no column list) already lets
-- the owning owner flip it, exactly like every other column on the row.
--
-- Business rule requiring confirmation — deliberately NOT decided/built
-- here: pausing does not touch already-existing confirmed bookings, it only
-- blocks *new* ones. This is the narrowest safe interpretation of "stop
-- booking temporarily." Whether a paused stadium's existing bookings should
-- be cancelled/flagged is a separate, undecided feature.
-- ---------------------------------------------------------------------------
alter table stadiums add column if not exists accepting_bookings boolean not null default true;

create or replace function create_booking(
  p_stadium_id uuid,
  p_slot_date date,
  p_start_time time,
  p_end_time time,
  p_customer_name text,
  p_customer_phone text,
  p_notes text default null
)
returns bookings
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_day_of_week int;
  v_slot_id uuid;
  v_slot_end_time time;
  v_slot_available boolean;
  v_slot_booked boolean;
  v_booking bookings;
begin
  if auth.uid() is null then
    raise exception 'Must be signed in to create a booking';
  end if;

  if coalesce(trim(p_customer_name), '') = '' then
    raise exception 'customer_name is required';
  end if;

  if coalesce(trim(p_customer_phone), '') = '' then
    raise exception 'customer_phone is required';
  end if;

  if p_end_time <= p_start_time then
    raise exception 'Invalid time slot';
  end if;

  if exists (
    select 1 from stadiums
    where id = p_stadium_id
      and accepting_bookings = false
  ) then
    raise exception 'This stadium is not currently accepting bookings.';
  end if;

  v_day_of_week := extract(dow from p_slot_date);

  if not exists (
    select 1 from stadium_availability sa
    where sa.stadium_id = p_stadium_id
      and sa.day_of_week = v_day_of_week
      and sa.start_time <= p_start_time
      and sa.end_time >= p_end_time
  ) then
    raise exception 'Requested time is outside this stadium''s published hours';
  end if;

  -- Get-or-create the concrete slot row for this stadium/date/time,
  -- atomically (ON CONFLICT), so two concurrent callers can't both insert
  -- it. `do update set start_time = excluded.start_time` is a no-op update
  -- used only to force RETURNING on the conflict path.
  insert into stadium_time_slots (stadium_id, slot_date, start_time, end_time)
  values (p_stadium_id, p_slot_date, p_start_time, p_end_time)
  on conflict (stadium_id, slot_date, start_time)
    do update set start_time = excluded.start_time
  returning id, end_time, is_available, is_booked
    into v_slot_id, v_slot_end_time, v_slot_available, v_slot_booked;

  if v_slot_end_time <> p_end_time then
    raise exception 'Slot time mismatch for this stadium/date/time';
  end if;

  if not v_slot_available then
    raise exception 'This time slot is not available';
  end if;

  if v_slot_booked then
    raise exception 'This time slot has already been booked';
  end if;

  -- Confirmed immediately: there is no owner-approval step per booking (only
  -- owner *accounts* require admin approval, see the approval_status
  -- workflow above). The `bookings.status` column default ('pending') is
  -- deliberately left unchanged for any other/future write path; this is the
  -- only write path today, and it now explicitly overrides the default.
  insert into bookings (stadium_id, customer_id, customer_name, customer_phone, notes, status)
  values (p_stadium_id, auth.uid(), trim(p_customer_name), trim(p_customer_phone), nullif(trim(p_notes), ''), 'confirmed')
  returning * into v_booking;

  begin
    insert into booking_slots (booking_id, time_slot_id) values (v_booking.id, v_slot_id);
  exception when unique_violation then
    raise exception 'This time slot was just booked by someone else. Please choose another slot.';
  end;

  update stadium_time_slots set is_booked = true where id = v_slot_id;

  return v_booking;
end;
$$;

grant execute on function create_booking(uuid, date, time, time, text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 3. Admin read access to all bookings (for an admin reports UI).
--
-- Additive alongside the existing `bookings_read` policy (customer sees
-- their own bookings; stadium owner sees bookings against their own
-- stadium(s)) — this does not replace it. Postgres RLS policies for the same
-- command are OR'd together, so an admin now gets read access on top of
-- whatever `bookings_read` already grants them (nothing, since an admin has
-- no `customer_id`/owned-stadium match of their own).
--
-- `stadiums` is already fully public-read (`stadiums_public_read`), so an
-- admin-facing "all stadiums" report needs no schema/RLS change at all —
-- this bookings policy was the only piece actually missing.
-- ---------------------------------------------------------------------------
drop policy if exists "bookings_select_admin" on bookings;
create policy "bookings_select_admin" on bookings
  for select using (is_admin());

-- ============================================================================
-- Migration: Contact Us form submissions.
--
-- A public "Contact Us" form needs somewhere to store submissions, and the
-- admin needs to read them. This is a simple form-submission store, not a
-- booking/availability-conflict problem like create_booking() — a plain
-- table + RLS is the right amount of machinery here, no RPC. Paste this
-- whole block into the Supabase SQL editor; every statement is written to be
-- safe to re-run.
-- ============================================================================

create table if not exists contact_messages (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  email text not null,
  message text not null,
  created_at timestamptz not null default now()
);

alter table contact_messages enable row level security;

-- Anyone can submit a contact message, signed in or not — this is a public
-- marketing-site contact form, not an authenticated feature.
drop policy if exists "contact_messages_insert_public" on contact_messages;
create policy "contact_messages_insert_public" on contact_messages
  for insert with check (true);

-- Table-privilege note: every other public-facing policy in this file
-- (stadiums_public_read, stadium_availability_public_read,
-- stadium_time_slots_public_read) relies on Supabase's default schema
-- privileges (anon/authenticated already hold table-level select/insert/
-- update/delete on every table in `public` by default in a Supabase
-- project; RLS policies are the actual enforcement layer) — there is no
-- precedent anywhere in this file of an explicit `grant ... on <table> to
-- anon, authenticated` statement. Granted explicitly here anyway, for the
-- same reason `current_owner_id()`/`is_admin()` get an explicit
-- `grant execute`: it makes the intent self-documenting and doesn't rely on
-- a default that could be reconfigured project-side. This is a no-op grant
-- if the default project-level grant is already in place.
grant insert on contact_messages to anon, authenticated;

-- Only an admin can read submissions — same pattern as owners_select_admin /
-- bookings_select_admin.
drop policy if exists "contact_messages_select_admin" on contact_messages;
create policy "contact_messages_select_admin" on contact_messages
  for select using (is_admin());

-- Open item, NOT built here (per the "never invent business rules" /
-- "don't silently leave gaps unresolved" rules): no update/delete policy
-- exists on this table. There is currently no "mark as read"/archive
-- feature for contact messages — nothing was asked for it, so nothing was
-- built. Add an admin-only update/delete policy (mirroring
-- owners_update_admin) once that feature is actually specified.

-- ============================================================================
-- Migration: Recurring weekly booking RPC (create_recurring_booking).
--
-- Adds support for a customer booking the SAME stadium + time-of-day slot
-- across MULTIPLE dates (e.g. every Monday 07:00-08:00 for a month) as ONE
-- `bookings` row with MULTIPLE `booking_slots` rows — one per date — matching
-- the schema's existing "a booking can span one or more time slots" design
-- (see the `booking_slots` table comment). This does not replace
-- create_booking(): one-time bookings still go through that function
-- unchanged. `booking_type` was already unconstrained `text` (no check
-- constraint), so `'recurring'` was already a legal value with no column
-- change needed here.
--
-- Paste this whole block into the Supabase SQL editor; every statement is
-- written to be safe to re-run.
--
-- Behavior — partial success, not all-or-nothing:
-- The frontend is expected to pre-check each candidate date's availability
-- before calling this (via the existing fetchTimeSlots() read path in
-- src/lib/availability.js, unaffected by this migration) so the customer has
-- already reviewed/deselected obviously-conflicting dates. But a genuine
-- last-second race (another customer books the same slot between the
-- frontend's check and this call) can still hit one or two dates out of the
-- batch. Those fail INDIVIDUALLY without aborting the dates that DO succeed:
-- the one `bookings` row is created up front, then each date is attempted in
-- its own loop iteration and recorded with its own status in the returned
-- `results` array. Only if the running success count is still 0 after every
-- date has been attempted does the function raise — which rolls back the
-- whole call (including the `bookings` insert) automatically, since an
-- uncaught exception in a plpgsql function unwinds every write the function
-- made during that call. No explicit transaction/savepoint handling is
-- needed for that; it's exactly how create_booking()'s existing
-- `exception when unique_violation` block behaves already, just applied at
-- the loop level too.
--
-- Return shape: jsonb, e.g.
--   {
--     "booking": { ...bookings row, incl. id/status/booking_type/etc... },
--     "results": [
--       { "date": "2026-08-17", "status": "booked" },
--       { "date": "2026-08-24", "status": "already_booked" },
--       { "date": "2026-08-31", "status": "outside_hours" },
--       { "date": "2026-09-07", "status": "not_available" }
--     ]
--   }
-- Per-date `status` values:
--   "booked"         - this date's slot was claimed successfully.
--   "already_booked" - the slot was already booked (either is_booked was
--                       already true, or a concurrent request won the race —
--                       the unique_violation on booking_slots.time_slot_id
--                       case, same underlying guarantee create_booking() uses).
--   "outside_hours"  - this date's actual weekday has no matching
--                       stadium_availability rule covering [p_start_time,
--                       p_end_time]. Checked per date using that date's own
--                       extract(dow ...), not assumed shared across the
--                       batch, even though in practice the frontend only ever
--                       sends same-weekday dates for this feature.
--   "not_available"  - the concrete slot exists but was marked
--                       is_available = false by the owner (e.g. maintenance).
--   "slot_mismatch"  - the stadium/date/start_time slot already exists with a
--                       different end_time (mirrors create_booking()'s "Slot
--                       time mismatch" guard); edge case, kept for parity.
-- If the whole call fails validation up front (not signed in, missing
-- customer_name/phone, p_end_time <= p_start_time, stadium not accepting
-- bookings, empty/null p_dates, or more than 52 dates requested), it raises
-- an exception the same way create_booking() does — no partial `results` are
-- returned in that case, nothing was created.
--
-- Sanity cap: `array_length(p_dates, 1) > 52` is rejected outright. This is a
-- defensive guard against a malformed/abusive request, not a real product
-- limit — a weekly recurrence over 3 months is ~13 dates.
--
-- Validation reused from create_booking(), applied appropriately: signed-in
-- check, customer_name/customer_phone required, p_end_time > p_start_time,
-- and the stadium's accepting_bookings check are all done ONCE up front (not
-- per date, since none of them vary per date). The published-hours check and
-- the get-or-create-slot + is_available/is_booked checks are done PER DATE,
-- since those genuinely can differ date to date.
--
-- booking_type is set to 'recurring' explicitly, and status to 'confirmed'
-- immediately (matching the "bookings confirm immediately" migration above —
-- no 'pending' state is reintroduced here).
--
-- SECURITY DEFINER, same set search_path = public, pg_temp pattern as
-- create_booking() above, for the same reason: it needs to write to
-- stadium_time_slots/booking_slots on the customer's behalf despite those
-- tables' owner-only/no-client-insert policies. Must be created by a role
-- that owns these tables (e.g. via the Supabase SQL editor, running as
-- postgres). Execute granted to `authenticated` only, same as create_booking()
-- — a customer must be signed in.
--
-- No RLS changes needed: bookings_read and booking_slots_read_via_booking
-- (both already in this file) are keyed off customer_id / stadium ownership /
-- is_admin(), not booking_type — a recurring booking's multiple slots are
-- already visible to the right people through those existing policies once
-- they're attached to one bookings.id, exactly like a one-time booking's
-- single slot already is.
--
-- Open item, NOT built here (per the "never invent business rules" / "don't
-- silently leave gaps unresolved" rules): what happens to a recurring
-- booking's remaining FUTURE dates if the stadium gets paused
-- (accepting_bookings = false) partway through the series, or if the owner
-- later removes/edits the stadium_availability rule the recurring booking
-- was originally made against. This migration only prevents NEW recurring
-- bookings from being created against a paused/incompatible schedule (the
-- accepting_bookings check runs once, up front, at creation time) — it does
-- not retroactively touch already-confirmed booking_slots rows. This is
-- consistent with the existing pause-feature migration's identical "only
-- blocks new ones" scope decision above.
--
-- Frontend integration note (for whoever wires this up in src/lib/*.js):
-- BOOKING_SELECT in src/lib/bookings.js currently maps only
-- `booking_slots[0]` (mapBookingRow() picks a single slot) — a recurring
-- booking's confirmation/detail view will need a mapping that reads ALL of
-- `booking_slots`, not just the first, to show every date in the series.
-- Not changed here — that file is frontend-consumed query logic, out of
-- scope for this SQL-only migration, flagging so it isn't missed.
-- ============================================================================

create or replace function create_recurring_booking(
  p_stadium_id uuid,
  p_dates date[],
  p_start_time time,
  p_end_time time,
  p_customer_name text,
  p_customer_phone text,
  p_notes text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_booking bookings;
  v_date date;
  v_day_of_week int;
  v_slot_id uuid;
  v_slot_end_time time;
  v_slot_available boolean;
  v_slot_booked boolean;
  v_results jsonb := '[]'::jsonb;
  v_success_count int := 0;
begin
  if auth.uid() is null then
    raise exception 'Must be signed in to create a booking';
  end if;

  if coalesce(trim(p_customer_name), '') = '' then
    raise exception 'customer_name is required';
  end if;

  if coalesce(trim(p_customer_phone), '') = '' then
    raise exception 'customer_phone is required';
  end if;

  if p_end_time <= p_start_time then
    raise exception 'Invalid time slot';
  end if;

  if p_dates is null or array_length(p_dates, 1) is null or array_length(p_dates, 1) = 0 then
    raise exception 'At least one date is required';
  end if;

  if array_length(p_dates, 1) > 52 then
    raise exception 'Too many dates requested for a single recurring booking (max 52)';
  end if;

  if exists (
    select 1 from stadiums
    where id = p_stadium_id
      and accepting_bookings = false
  ) then
    raise exception 'This stadium is not currently accepting bookings.';
  end if;

  -- One bookings row for the whole recurring series. If nothing below ends
  -- up succeeding, the exception raised at the end of this function unwinds
  -- this insert too (see the "partial success" note above) — no orphan
  -- empty booking is left behind.
  insert into bookings (stadium_id, customer_id, customer_name, customer_phone, notes, status, booking_type)
  values (
    p_stadium_id,
    auth.uid(),
    trim(p_customer_name),
    trim(p_customer_phone),
    nullif(trim(p_notes), ''),
    'confirmed',
    'recurring'
  )
  returning * into v_booking;

  foreach v_date in array p_dates
  loop
    v_day_of_week := extract(dow from v_date);

    if not exists (
      select 1 from stadium_availability sa
      where sa.stadium_id = p_stadium_id
        and sa.day_of_week = v_day_of_week
        and sa.start_time <= p_start_time
        and sa.end_time >= p_end_time
    ) then
      v_results := v_results || jsonb_build_object('date', v_date, 'status', 'outside_hours');
      continue;
    end if;

    -- Get-or-create the concrete slot row for this stadium/date/time,
    -- atomically (ON CONFLICT) — same pattern as create_booking().
    insert into stadium_time_slots (stadium_id, slot_date, start_time, end_time)
    values (p_stadium_id, v_date, p_start_time, p_end_time)
    on conflict (stadium_id, slot_date, start_time)
      do update set start_time = excluded.start_time
    returning id, end_time, is_available, is_booked
      into v_slot_id, v_slot_end_time, v_slot_available, v_slot_booked;

    if v_slot_end_time <> p_end_time then
      v_results := v_results || jsonb_build_object('date', v_date, 'status', 'slot_mismatch');
      continue;
    end if;

    if not v_slot_available then
      v_results := v_results || jsonb_build_object('date', v_date, 'status', 'not_available');
      continue;
    end if;

    if v_slot_booked then
      v_results := v_results || jsonb_build_object('date', v_date, 'status', 'already_booked');
      continue;
    end if;

    -- Same exception-handling pattern create_booking() uses for the
    -- booking_slots unique-violation race, applied per date here: a
    -- concurrent booking winning this exact slot between our is_booked check
    -- above and this insert fails ONLY this date, not the whole call.
    begin
      insert into booking_slots (booking_id, time_slot_id) values (v_booking.id, v_slot_id);
      update stadium_time_slots set is_booked = true where id = v_slot_id;
      v_results := v_results || jsonb_build_object('date', v_date, 'status', 'booked');
      v_success_count := v_success_count + 1;
    exception when unique_violation then
      v_results := v_results || jsonb_build_object('date', v_date, 'status', 'already_booked');
    end;
  end loop;

  if v_success_count = 0 then
    raise exception 'None of the requested dates could be booked — all were already taken or unavailable.';
  end if;

  return jsonb_build_object('booking', to_jsonb(v_booking), 'results', v_results);
end;
$$;

grant execute on function create_recurring_booking(uuid, date[], time, time, text, text, text) to authenticated;

