import supabase from './supabase'

// Owner authentication + profile layer.
//
// Stadium owners sign in with **username + password**, but — unlike the
// earlier version of this module — Supabase Auth now holds each owner's
// REAL email address, not a synthetic ".invalid" one. The frontend never
// derives an email from a username anymore; instead:
//   - Sign-up (signUpOwner) collects a real email directly from the owner
//     (typed manually, or obtained pre-verified via "Continue with Google" —
//     see startOwnerGoogleSignUp) and passes it straight to
//     supabase.auth.signUp()/updateUser().
//   - Sign-in (signInOwner) looks the owner's email up from their username
//     via the owner_login_email(p_username) RPC (see supabase/schema.sql),
//     then calls supabase.auth.signInWithPassword({ email, password }).
// There is no longer any local email derivation/formula to keep in sync
// between sign-up and sign-in — the email lives in `owners.email` /
// auth.users, not in a client-side slug function.
//
// Approval workflow: every new owner starts as `approval_status: 'pending'`
// (set by the database default — never sent from the client, since
// owners_prevent_self_approval_change_trg would reject it anyway). A
// pending/rejected owner can still sign in and read their own `owners` row,
// but current_owner_id() (and therefore every stadium-management write)
// only resolves for `approval_status = 'approved'`. See OwnerStatusPage and
// ProtectedRoute for the UX side of that gate.

// Creates a new owner account: a Supabase Auth user (under the owner's real
// email) plus its corresponding `owners` profile row. Returns
// `{ user, owner }` on success.
//
// `viaGoogle` distinguishes the two ways this function can be reached from
// OwnerSignUpPage:
//   - false (default): the owner typed their email manually. This is a
//     fresh supabase.auth.signUp({ email, password }) — a brand-new
//     auth.users row, needing email confirmation (see the "Confirm email"
//     note in supabase/schema.sql's migration).
//   - true: the email came from a completed Google OAuth round-trip
//     (startOwnerGoogleSignUp), which means a live, already
//     Google-authenticated (and already email-confirmed) session already
//     exists under that email BEFORE this function is ever called. Calling
//     supabase.auth.signUp() again with that same email here would fail —
//     Supabase already has an auth.users row for it — so instead this sets
//     the owner's chosen password directly on that existing session via
//     supabase.auth.updateUser({ password }). Either path ends with a
//     live session belonging to exactly one auth.users row, which is what
//     the owners-insert below needs.
//
// Failure handling: the auth step and the `owners` insert are two separate
// writes that cannot be wrapped in one database transaction from client
// code. If the auth user/session is ready but the owners insert then fails
// (most commonly: `owners.username` unique constraint hit by a duplicate
// username under a concurrent sign-up), this throws a clear, catchable
// Error rather than leaving the failure silent. It cannot delete/undo the
// now-orphaned auth user itself: that requires the service-role key, which
// frontend-reachable code must never hold. That auth user is
// harmless-but-orphaned (no `owners` row points at it, so
// current_owner_id() never resolves for it) — a real cleanup path is an open
// item, flagged here rather than built.
export async function signUpOwner({ fullName, phone, email, username, password, viaGoogle = false }) {
  const normalizedFullName = String(fullName ?? '').trim()
  const normalizedPhone = String(phone ?? '').trim()
  const normalizedEmail = String(email ?? '').trim()
  const normalizedUsername = String(username ?? '').trim()

  if (!normalizedFullName || !normalizedPhone || !normalizedEmail || !normalizedUsername) {
    throw new Error('Please fill in every field.')
  }

  let authUser

  if (viaGoogle) {
    const { data, error } = await supabase.auth.updateUser({ password })
    if (error) {
      throw new Error(error.message || 'Could not finish setting up your account.')
    }
    authUser = data?.user
  } else {
    const { data, error } = await supabase.auth.signUp({ email: normalizedEmail, password })
    if (error) {
      throw new Error(error.message || 'Could not create this owner account.')
    }
    authUser = data?.user
  }

  if (!authUser) {
    throw new Error('Could not create this owner account.')
  }

  const { data: ownerRow, error: ownerError } = await supabase
    .from('owners')
    .insert({
      auth_user_id: authUser.id,
      username: normalizedUsername,
      full_name: normalizedFullName,
      phone: normalizedPhone,
      email: normalizedEmail,
    })
    .select()
    .single()

  if (ownerError) {
    if (ownerError.code === '23505') {
      // owners.username unique_violation.
      throw new Error('That username is already taken. Please choose another.')
    }
    throw new Error(
      'Your account could not be finished setting up. Please try again, or contact support if this keeps happening.',
    )
  }

  return { user: authUser, owner: ownerRow }
}

// Starts the "Continue with Google" round-trip used ONLY to obtain a
// pre-verified real email address during owner sign-up — this is not a
// passwordless-login replacement, and an owner never signs in with Google
// afterward (see signInOwner: sign-in is always username + password).
// supabase.auth.signInWithOAuth() navigates the whole page away to Google on
// success, so there is nothing else for the caller to do once this resolves
// without throwing; OwnerSignUpPage reads the resulting session back after
// the redirect lands on `redirectTo`.
//
// Degrades gracefully if the Google provider isn't configured in the
// Supabase dashboard: signInWithOAuth() returns an error synchronously in
// that case (no redirect happens), which this rethrows as a plain Error for
// OwnerSignUpPage to show inline, falling back to the always-available
// manual email field.
export async function startOwnerGoogleSignUp(redirectTo) {
  const { error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo },
  })
  if (error) {
    throw new Error(
      error.message || 'Google sign-up is not available right now. Please enter your email manually.',
    )
  }
}

// Resolves a username to its real email via the owner_login_email RPC (see
// supabase/schema.sql), or null if the username doesn't exist / the lookup
// fails. Shared by signInOwner below and ForgotPasswordPage (which also
// accepts a username as the reset identifier).
export async function resolveOwnerEmail(username) {
  const normalizedUsername = String(username ?? '').trim()
  if (!normalizedUsername) return null

  const { data, error } = await supabase.rpc('owner_login_email', {
    p_username: normalizedUsername,
  })
  if (error) return null
  return data ?? null
}

// Signs an owner in by first resolving their username to a real email, then
// authenticating normally. The error message is deliberately identical
// whether the username doesn't exist or the password is wrong — never leak
// which one failed.
export async function signInOwner({ username, password }) {
  const email = await resolveOwnerEmail(username)
  if (!email) {
    throw new Error('Invalid username or password.')
  }

  const { data, error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) {
    throw new Error('Invalid username or password.')
  }
  return data
}

// Ends the current session. Deliberately identical to a customer sign-out —
// Supabase Auth has exactly one session mechanism regardless of whether the
// signed-in user turns out to be an owner or a customer (see
// fetchCurrentOwner below for how that distinction is actually made). This
// export exists only so owner-facing code has a same-named counterpart to
// signInOwner/signUpOwner to import, not because sign-out itself differs.
export async function signOutOwner() {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
}

// Returns the signed-in user's `owners` row (including `owners.id`, which
// is what `stadiums.owner_id` actually references — not `auth.users.id`, and
// `owners.approval_status`, which gates stadium management — see
// OwnerStatusPage/ProtectedRoute), or `null` if nobody is signed in, or if
// whoever is signed in has no owner profile (i.e. they're a customer, not an
// owner).
export async function fetchCurrentOwner() {
  const { data: sessionData, error: sessionError } = await supabase.auth.getSession()
  if (sessionError) throw sessionError

  const user = sessionData?.session?.user
  if (!user) return null

  const { data, error } = await supabase
    .from('owners')
    .select('*')
    .eq('auth_user_id', user.id)
    .maybeSingle()

  if (error) throw error
  return data
}

// Whether this owner's auth email has been confirmed, via the
// owner_email_confirmed RPC (SECURITY DEFINER bridge to
// auth.users.email_confirmed_at — see supabase/schema.sql). Callable by an
// admin about any owner, or an owner about themselves only; anyone else gets
// a thrown error from the RPC itself.
export async function fetchOwnerEmailConfirmed(ownerId) {
  const { data, error } = await supabase.rpc('owner_email_confirmed', { p_owner_id: ownerId })
  if (error) throw error
  return data
}
