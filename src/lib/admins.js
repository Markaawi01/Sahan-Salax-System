import supabase from './supabase'

// Admin authentication + owner-approval layer.
//
// Admin accounts are provisioned manually outside the app (see the `admins`
// table in supabase/schema.sql — there is no admin sign-up anywhere in this
// codebase, and no client-reachable insert policy on `admins`). An admin
// authenticates with a plain Supabase Auth email + password
// (supabase.auth.signInWithPassword — no username layer, unlike owners), and
// admin-ness itself is then confirmed by fetchCurrentAdmin() below, the only
// client-safe way to read "am I an admin" (admins_select_own RLS only lets a
// caller see their own admins row).

// Returns the signed-in user's `admins` row, or `null` if nobody is signed
// in, or if whoever is signed in isn't an admin.
export async function fetchCurrentAdmin() {
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession()
  if (sessionError) throw sessionError

  const user = sessionData?.session?.user
  if (!user) return null

  const { data, error } = await supabase
    .from('admins')
    .select('*')
    .eq('auth_user_id', user.id)
    .maybeSingle()

  if (error) throw error
  return data
}

// Owners for the approval queue, optionally filtered by `approval_status`
// ('pending' | 'approved' | 'rejected'). Pass null/undefined to list every
// owner regardless of status. Readable only by an admin — the
// owners_select_admin RLS policy enforces that server-side regardless of
// what this function is asked for.
export async function fetchOwnersForAdmin(approvalStatus) {
  let query = supabase.from('owners').select('*').order('created_at', { ascending: false })
  if (approvalStatus) {
    query = query.eq('approval_status', approvalStatus)
  }
  const { data, error } = await query
  if (error) throw error
  return data ?? []
}

// Approves/rejects a single owner. Enforced server-side by the
// owners_update_admin RLS policy plus owners_prevent_self_approval_change_trg
// (an owner can never do this to themselves — only a signed-in admin can).
export async function setOwnerApprovalStatus(ownerId, approvalStatus) {
  const { data, error } = await supabase
    .from('owners')
    .update({ approval_status: approvalStatus })
    .eq('id', ownerId)
    .select()
    .single()
  if (error) throw error
  return data
}

// Every stadium system-wide, with its owner's name embedded (AdminReportsPage).
// `stadiums` is fully public-read (stadiums_public_read) and `owners` is
// admin-readable (owners_select_admin) — both already readable here, so this
// needs no RLS change; the `owners ( full_name )` embed follows the existing
// `stadiums.owner_id -> owners.id` foreign key rather than a second
// per-stadium lookup.
export async function fetchAllStadiumsForAdmin() {
  const { data, error } = await supabase
    .from('stadiums')
    .select('*, owners ( full_name )')
    .order('name')
  if (error) throw error
  return data ?? []
}

// Every submitted "Contact Us" message (AdminContactMessagesPage), newest
// first. `contact_messages` is insert-only for the public — only an admin
// can read, enforced server-side by contact_messages_select_admin RLS (see
// supabase/schema.sql); this is purely the display layer.
export async function fetchAllContactMessages() {
  const { data, error } = await supabase
    .from('contact_messages')
    .select('*')
    .order('created_at', { ascending: false })
  if (error) throw error
  return data ?? []
}
