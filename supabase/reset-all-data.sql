-- ============================================================================
-- ****************************************************************************
-- *  DANGER — IRREVERSIBLE.  DEV/TEST PROJECTS ONLY.  DO NOT RUN AGAINST A   *
-- *  PROJECT WITH REAL CUSTOMER, OWNER, OR BOOKING DATA YOU CARE ABOUT.      *
-- ****************************************************************************
--
-- This script permanently deletes ALL rows from every application table
-- (bookings, stadiums, owners, admins, ...) AND every Supabase Auth user
-- (auth.users, which cascades to that user's own auth.identities/sessions/
-- etc. inside the auth schema). There is no undo, no soft-delete, no trash.
--
-- This is meant for the project owner to read and run themselves, by hand,
-- in the Supabase SQL editor, when they want to wipe out accumulated test
-- accounts/bookings/stadiums during development. It is NOT wired up to run
-- automatically from any app code, and nothing in this repository calls it.
--
-- Before running: make sure you are pointed at your dev/test Supabase
-- project, not production (double-check the project ref/URL in the SQL
-- editor's address bar).
--
-- Deletes are ordered to satisfy foreign keys that do NOT cascade
-- automatically (owners.auth_user_id, admins.auth_user_id, and
-- bookings.customer_id all reference auth.users with no ON DELETE action,
-- so auth.users must be emptied last). Tables with ON DELETE CASCADE FKs
-- (stadiums -> owners, stadium_availability/stadium_time_slots -> stadiums,
-- booking_slots -> bookings) would clean up automatically too, but each is
-- deleted explicitly here anyway so the script is unambiguous about what it
-- does and doesn't depend on cascade behavior to work.
-- ============================================================================

-- Each delete is guarded by to_regclass so this script works regardless of
-- how much of schema.sql's migration history has actually been applied to
-- this project yet (e.g. `admins` only exists once the "Owner sign-up +
-- admin-approval workflow" migration has been run) — a table that doesn't
-- exist is silently skipped instead of erroring out the whole script.
do $$
begin
  if to_regclass('public.booking_slots') is not null then delete from booking_slots; end if;
  if to_regclass('public.bookings') is not null then delete from bookings; end if;
  if to_regclass('public.stadium_time_slots') is not null then delete from stadium_time_slots; end if;
  if to_regclass('public.stadium_availability') is not null then delete from stadium_availability; end if;
  if to_regclass('public.stadiums') is not null then delete from stadiums; end if;
  if to_regclass('public.owners') is not null then delete from owners; end if;
  if to_regclass('public.admins') is not null then delete from admins; end if;
end $$;

-- Last: every Supabase Auth user (owners, customers, and admins alike — this
-- table is shared across all three). Requires running as a role with access
-- to the auth schema, which the Supabase SQL editor has by default.
delete from auth.users;

-- ============================================================================
-- End of script. Re-run supabase/admin-setup.sql afterwards if you want at
-- least one admin login to exist again (it references an auth.users row,
-- which this script just erased, so any prior admin is gone too).
-- ============================================================================
