-- ============================================================================
-- Provision the first (or an additional) admin login.
--
-- There is deliberately NO client-reachable way to create an `admins` row —
-- the `admins` table has row level security enabled with no insert policy
-- for the anon or authenticated roles (see supabase/schema.sql, "admins"
-- table). The only way an admin account comes into existence is by whoever
-- administers the Supabase project running this file's insert by hand.
--
-- Steps:
--
-- 1. Create the admin's login first, via the Supabase Dashboard:
--    Authentication -> Users -> Add user (or have them sign up normally
--    through whatever auth flow the app exposes, e.g. email+password or
--    Google). Use a real email you/they control — this is a real Supabase
--    Auth user like any other, there is nothing synthetic about an admin's
--    email.
--
-- 2. Find that user's id: Authentication -> Users -> click the user -> copy
--    the UUID (or run: select id, email from auth.users where email =
--    'the-admin-email@example.com';).
--
-- 3. Replace the placeholders below and run this insert in the SQL editor.
-- ============================================================================

insert into admins (auth_user_id, email)
values (
  'af6e98c8-cdb6-4d96-9920-bb464b568e94', -- replace with the admin's auth.users id
  'markaawi01@gmail.com'                      -- replace with the admin's email
)
on conflict (auth_user_id) do nothing;

-- Verify:
-- select * from admins;
