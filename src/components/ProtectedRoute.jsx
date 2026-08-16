import { Navigate, useLocation } from 'react-router'
import { useAuth } from '../context/AuthContext'
import LoadingState from './ui/LoadingState'

// Guards a route behind "is signed in" (the default), or, with
// `requireOwner`/`requireAdmin`, behind a specific account type.
//
// A plain Supabase session can't tell an owner, an admin, and a customer
// apart — they're all just `auth.users` rows — so the extra checks read
// `owner`/`admin`/`roleLoading` from AuthContext, which resolves them once
// per session via fetchCurrentOwner()/fetchCurrentAdmin() (src/lib/owners.js,
// src/lib/admins.js) and shares the result with every consumer (this and
// Header). `owner`/`admin` are non-null only for that account type. That's
// what keeps a signed-in customer out of `/owner/*` and everyone but a
// provisioned admin out of `/admin/*`.
//
// `requireOwner` additionally gates on `approval_status`: RLS
// (current_owner_id() in supabase/schema.sql) already only lets an
// *approved* owner write stadium/schedule/booking data, but a
// pending/rejected owner can still sign in — so instead of letting them hit
// a confusing RLS failure on a stadium form, they're redirected to
// /owner/status, which explains what's going on.
export default function ProtectedRoute({ children, requireOwner = false, requireAdmin = false }) {
  const { user, loading, owner, admin, roleLoading } = useAuth()
  const location = useLocation()

  if (loading) return <LoadingState />

  if (!user) {
    // Only the plain customer sign-in wall stashes `from` — owners/admins
    // don't have an equivalent "interrupted flow" to resume today (see
    // SignInPage/SignUpPage, which read this back via location.state?.from).
    if (!requireOwner && !requireAdmin) {
      return <Navigate to="/signin" state={{ from: location }} replace />
    }
    const target = requireAdmin ? '/admin/signin' : '/owner/signin'
    return <Navigate to={target} replace />
  }

  if ((requireOwner || requireAdmin) && roleLoading) return <LoadingState />

  if (requireOwner) {
    if (!owner) return <Navigate to="/owner/signin" replace />
    if (owner.approval_status !== 'approved') return <Navigate to="/owner/status" replace />
  }

  if (requireAdmin) {
    if (!admin) return <Navigate to="/admin/signin" replace />
  }

  return children
}
