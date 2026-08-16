# Sahan Salax Management System

Football/soccer pitch ("sahan salax") booking and management platform. Customers discover
stadiums, check availability, and book a single date or a recurring weekly series; stadium
owners register, get admin-approved, then manage their stadiums, pricing, weekly schedules,
and bookings; an admin approves owners and oversees the whole system.

## Stack

- React 19 + Vite
- Tailwind CSS 4
- React Router
- React Hook Form
- Supabase (Postgres + Auth, via `@supabase/supabase-js`)

No TypeScript, no other frontend/CSS framework.

## Features

**Customer**
- Browse stadiums, view details (type, capacity, price, location), check weekly availability
- Book a single date/time, or a recurring weekly series (pick a duration — 2 weeks / 1–3
  months, or a custom count — review which dates are free, deselect any before confirming)
- Account required to complete a booking (sign up / sign in gate mid-flow, returning the
  customer to their in-progress booking afterward)
- "My Bookings" history, including multi-date recurring bookings
- Forgot/reset password
- About and Contact pages (contact form submissions are stored and admin-visible)

**Stadium owner**
- Full registration (name, phone, real email — typed or picked via Google — then email
  verification) followed by admin approval before they can manage anything
- Add one or more stadiums per property via a step-by-step wizard, with stadium type
  (N-a-side, dropdown), auto-computed player capacity, price, and other details
- Weekly schedule management: add, edit, and delete availability rules per stadium
- Pause/resume bookings on a stadium temporarily (e.g. for repairs) without touching its
  schedule or existing bookings
- Booking history across all their stadiums, filterable by date
- Sign in with username + password; forgot/reset password

**Admin**
- Not self-service — provisioned manually (see `supabase/admin-setup.sql`)
- Approve or reject pending stadium owners
- Reports: active bookings / active-customer counts, every booking system-wide, every
  stadium system-wide
- View submitted contact messages

## Structure

```
src/
  components/       shared layout, header/footer, route guards, booking/UI primitives
    ui/             reusable Button/Input/Select/Table/Badge/Loading/Empty/Error primitives
  context/          AuthContext (Supabase session + resolved role: owner/admin/customer)
  lib/              one thin Supabase-access module per concern (owners, admins, stadiums,
                     availability, bookings, contact, passwordReset)
  pages/
    customer/       discovery, stadium details, booking flow, account, about/contact
    owner/          registration, status, dashboard, stadium management, scheduling, bookings
    admin/          sign-in, owner approvals, reports, contact messages
    shared/         forgot/reset password
supabase/
  schema.sql              full schema + RLS policies + RPCs, as a sequence of paste-able,
                           re-runnable migration blocks (see file header of each block)
  reset-all-data.sql       destructive dev/test data wipe — run manually, never automated
  admin-setup.sql          one-time admin-account provisioning snippet
  architecture-proposal.md background design notes
```

## Getting started

```bash
npm install
cp .env.example .env   # fill in VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY
npm run dev
```

### Supabase project setup

This app has no service-role key configured anywhere (by design — only the anon key is used
client-side). All schema/RLS/RPC changes live in `supabase/schema.sql` as paste-able SQL; they
are **not** applied automatically. To stand up a matching Supabase project:

1. Paste the entire contents of `supabase/schema.sql` into the Supabase SQL editor and run it.
2. In the dashboard, under **Authentication → Providers → Email**, enable **Confirm email**
   (required for owner/customer email verification).
3. Optionally configure the **Google** provider under **Authentication → Providers** if you
   want the owner sign-up page's "Continue with Google" email-picker to work (it degrades
   gracefully to manual email entry if not configured).
4. Under **Authentication → URL Configuration**, allowlist the redirect URLs your deployed
   origin uses for password reset and Google OAuth (e.g. `.../reset-password`,
   `.../owner/signup?google=1`).
5. Create your own login (dashboard → Authentication → Users → Add user), then run
   `supabase/admin-setup.sql` (filling in that user's real id/email) to grant yourself admin
   access at `/admin/signin`.

To wipe all data during testing (irreversible — dev/test projects only), run
`supabase/reset-all-data.sql` in the SQL editor.

## Known open items

Deliberately not built yet — flagged in code/schema comments rather than guessed at:

- Payment integration (a local provider, e.g. Hormuud, is the intended future step) — pricing
  is currently display-only
- Booking cancellation/refund flow
- What happens to a recurring booking's remaining dates if its stadium is paused or its
  schedule changes mid-series (only *new* bookings are blocked; existing ones are untouched)
- Whether a rejected stadium owner can re-apply
- Customer profile fields beyond auth email (full name/phone are collected per-booking, not
  stored on a customer profile — there is no `customers` table)
