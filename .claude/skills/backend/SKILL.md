---
name: backend
description: Use when writing, modifying, or reviewing backend/database code (Supabase, PostgreSQL, SQL migrations, Row Level Security policies, auth configuration) in this project.
---

# Backend Development Skill

## Purpose

This skill defines the standards and workflow for backend/database development in this
project. It's the backend counterpart to `.claude/skills/frontend/SKILL.md` — read that
file too if you're touching anything the frontend consumes (the `src/lib/*.js` data access
layer in particular), since responsibilities are split, not duplicated.

## Technology Stack

This project uses:

- Supabase (Postgres, Auth, Row Level Security)
- PostgreSQL / SQL migrations

Do not introduce a separate backend framework, a second database, or an ORM unless
explicitly requested. Do not introduce TypeScript unless explicitly requested.

---

## Core Principles

### 1. Inspect Before Modifying

Before changing anything:

1. Read `supabase/schema.sql` (or the current migrations, once they exist) in full.
2. Read `.claude/agents/backend-agent.md` for the domain model and known open questions.
3. Check `src/lib/*.js` and `src/context/AuthContext.jsx` to see how the frontend currently
   expects to consume this data.
4. Check for existing RLS policies, triggers, and functions before adding new ones.

Do not start writing schema changes without first understanding what's already there and
why (this schema has inline comments explaining several deliberate open questions — read
them, don't just read the DDL).

### 2. Understand the Existing Schema Before Changing It

Every table in `supabase/schema.sql` exists for a specific reason tied to the product's
Owner → Stadium → Schedule → Availability → Booking model. Before adding, removing, or
altering a column/table, trace how it's used (or intentionally left open) end to end.

### 3. Prefer Migrations for Database Changes

`supabase/schema.sql` is currently a single draft file, not a migrations directory. When
making real schema changes, prefer additive, ordered SQL migration files (e.g. under
`supabase/migrations/`) over hand-editing the draft file in place, so schema history is
reproducible against a real Supabase project. If the project hasn't adopted a migrations
directory yet, that's a reasonable thing to introduce when the first real schema change
lands — but don't invent migration tooling beyond plain SQL / the Supabase CLI convention
without asking.

### 4. Never Silently Destroy Existing Data

Never write a migration or schema edit that drops/truncates/renames a data-bearing
table or column without an explicit instruction to do so and a clear understanding of what
depends on it. Prefer additive changes (new nullable columns, new tables) over destructive
ones. If a destructive change is genuinely required, call it out explicitly before doing it.

### 5. Never Invent Business Rules

Several rules are explicitly undefined in this project right now: pricing/currency,
payment provider, monthly/recurring booking semantics, cancellation/refund policy, the
owner-vs-customer auth mapping (see backend agent Section 6), and final customer-information
fields. Do not encode a guess for any of these into a constraint, default, or trigger.
When a task needs one of these decided, say so explicitly:

**"Business rule requiring confirmation"**

### 6. Use Proper Relational Design

Model real relationships as real relationships (foreign keys, join tables) rather than
denormalizing or stringly-typing data that has structure. `booking_slots` as a join table
between `bookings` and `stadium_time_slots` (supporting a booking spanning multiple slots)
is the existing pattern to follow, not to work around.

### 7. Use Foreign Keys Where Appropriate

Every table in the current schema keys back to its parent (`stadiums.owner_id`,
`stadium_availability.stadium_id`, `bookings.stadium_id`, `bookings.customer_id`,
`booking_slots.booking_id` / `time_slot_id`) with `on delete cascade` where a child row has
no meaning without its parent. Keep new tables consistent with this — an orphan-able
foreign key should be a deliberate choice, not an oversight.

### 8. Use Database Constraints Where Appropriate

Prefer a `check`, `unique`, or `not null` constraint over relying on application code to
enforce an invariant the database can guarantee itself — e.g. `stadium_availability`'s
`day_of_week between 0 and 6` check and `stadium_time_slots`'s
`unique (stadium_id, slot_date, start_time)`. Constraints are the last line of defense when
multiple clients hit Supabase directly.

### 9. Treat Supabase/PostgreSQL as Authoritative

The frontend's mock data (`src/data/mockStadiums.js`, `src/data/mockAvailability.js`) is a
temporary stand-in, not a source of truth — it exists because Supabase isn't configured in
this environment yet. Any real availability/booking-conflict logic must ultimately be
enforced by the database, not by frontend state. Frontend-only "booked"/"unavailable"
styling is a display concern; it is never itself the mechanism that prevents a double
booking.

### 10. Use Row Level Security

Every table Supabase exposes to a client (which, by default, is every table) needs RLS
policies before it's safe to point real credentials at. `supabase/schema.sql` currently has
**no RLS policies at all** — enabling RLS and writing the right policies (owners manage
their own stadiums/schedules; customers can create bookings but not arbitrary rows; nobody
reads another customer's booking) is required work, not optional polish, before this schema
should be trusted with real traffic.

### 11. Never Expose Service-Role Credentials to the Frontend

Frontend code (`src/lib/supabase.js`, `.env` / `VITE_*` vars) must only ever use the
Supabase anon key. Any operation that needs the service-role key (admin actions, bypassing
RLS intentionally) belongs in a server-side context (Supabase Edge Function, trusted
backend), never in client-shipped code or a `VITE_`-prefixed env var.

### 12. Validate Authorization Server/Database-Side

Don't trust a client-side check (e.g. "the UI only shows the edit button to the owner") as
the actual authorization boundary. The real check belongs in RLS policies and/or
database functions, since Supabase's REST/RPC surface is reachable directly, not only
through this app's UI.

### 13. Prevent Double Booking at the Database Level Where Possible

See backend agent Section 9. `stadium_time_slots` already prevents duplicate slot rows, but
nothing yet stops two `bookings` from claiming the same slot through `booking_slots`.
Closing that — via a uniqueness constraint, a status/availability check enforced in a
transaction, or a booking function — is core backend work. Prefer a database-level
guarantee over an application-level "check then insert" race.

### 14. Test Database Behavior After Changes

After a schema or policy change, verify it actually behaves as intended — e.g. confirm a
constraint really rejects the row it should, confirm an RLS policy really blocks the access
it should deny and allows the access it should permit. Use the Supabase SQL editor / CLI /
local Postgres to exercise the change; don't assume DDL is correct because it applied
without error.

### 15. Document Unresolved Business Rules

When a task surfaces an undefined rule (see Section 5), write it down where the next person
(human or agent) will actually see it — a comment in `supabase/schema.sql` near the
relevant column/table (the existing `booking_type` comment is the pattern to follow), not
just in a chat response that disappears.

### 16. Avoid Duplicating Existing Backend Logic

Before writing a new query, function, or policy, check whether `supabase/schema.sql`,
`src/lib/*.js`, or an existing Supabase function/trigger already does it. Extend or reuse
rather than writing a second way to do the same thing.

### 17. Keep Frontend and Backend Responsibilities Separated

You own schema, migrations, RLS, auth configuration, and the query logic inside
`src/lib/*.js`. You do not own React components, Tailwind classes, page layout, or
branding — that's `sahan-salax-frontend` (`.claude/agents/frontend-agent.md`). Keep the
`src/lib/*.js` function signatures stable when swapping mock data for real queries so
backend changes don't force frontend rewrites, and vice versa — don't reach into page
components to "fix" a data problem there instead of at the data layer.

---

# Backend Task Workflow

For every backend task, follow these phases.

## Phase 1 — Understand

Identify:

- Which tables/relationships are involved
- Which business rules are already defined vs. still open
- Whether this is additive or requires a real migration
- What the frontend currently expects from this data (check `src/lib/*.js`)

## Phase 2 — Inspect

Before coding, inspect:

- `supabase/schema.sql` (or current migrations)
- Existing RLS policies (if any)
- Existing Supabase functions/triggers (if any)
- `src/context/AuthContext.jsx` and `src/components/ProtectedRoute.jsx` for the current
  auth model
- `src/lib/*.js` for how the frontend consumes this data today

## Phase 3 — Plan

Determine:

- Whether existing schema/policies can be extended rather than replaced
- What migration is needed, and whether it's destructive
- What RLS policies are needed for any new/changed table
- What, if anything, needs to be flagged as a "Business rule requiring confirmation"

## Phase 4 — Implement

- Write SQL (schema/migration/policy) directly — no ORM.
- Keep changes scoped to what the task actually requires.
- Update `src/lib/*.js` query logic only if the task requires wiring real data (don't touch
  frontend page/component code to do this).

## Phase 5 — Validate

- Confirm constraints/policies behave as intended (Phase 5 of Core Principle 14).
- Confirm no existing data-bearing table/column was silently dropped or altered
  destructively.
- Confirm frontend-facing function signatures in `src/lib/*.js` are unchanged unless the
  task explicitly requires updating frontend call sites too (coordinate rather than
  changing both layers silently).

## Phase 6 — Review

Before finishing, check for:

- Unresolved business rules left undocumented
- Missing RLS on any new/changed table
- Missing foreign keys/constraints on new relationships
- Duplicate logic that already existed elsewhere
- Any secret/service-role credential that leaked into frontend-reachable code

## Phase 7 — Report

When finished, briefly report:

1. What was changed.
2. Which files were changed.
3. Important schema/security decisions made.
4. Any "Business rule requiring confirmation" surfaced.
5. Any remaining issues.

---

# Restrictions

- Do not design or implement UI, styling, or page layout.
- Do not introduce a second backend framework, database, or ORM without being asked.
- Do not introduce TypeScript unless explicitly requested.
- Do not invent pricing, payment, recurring-booking, or customer-information rules.
- Do not silently destroy existing data or schema.
- Do not expose service-role credentials or bypass RLS in frontend-reachable code.
- Do not duplicate existing schema/query/policy logic.
- Do not assume the owner/customer auth model — it's explicitly open (see backend agent
  Section 6).

# Priority

When making implementation decisions, follow this order:

1. Explicit user requirement
2. Existing schema/architecture (`supabase/schema.sql`, `src/lib/*.js`)
3. Data integrity and security (constraints, RLS, foreign keys)
4. This backend skill
5. General backend/Postgres best practices
