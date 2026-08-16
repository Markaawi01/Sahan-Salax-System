import { createContext, useContext, useEffect, useState } from 'react'
import supabase from '../lib/supabase'
import { fetchCurrentOwner } from '../lib/owners'
import { fetchCurrentAdmin } from '../lib/admins'

// A plain Supabase session can't tell an owner, an admin, and a customer
// apart — they're all just `auth.users` rows — so once a session resolves,
// this also resolves which of the three the signed-in user actually is, via
// the same fetchCurrentOwner()/fetchCurrentAdmin() lookups ProtectedRoute
// used to run locally (src/lib/owners.js, src/lib/admins.js). Doing it once
// here, shared via context, means ProtectedRoute and Header (and anything
// else that needs "who is this and what are they") read the same resolved
// role instead of each re-querying it.
//
// Role precedence: an `owners` row wins over an `admins` row (in practice a
// user is never both), then falls back to 'customer' for a signed-in user
// with neither — there is no separate customers table (see
// bookings.customer_id referencing auth.users directly), so any signed-in
// non-owner/non-admin is a customer by elimination.
const AuthContext = createContext(undefined)

function emailLocalPart(email) {
  if (!email) return null
  const atIndex = email.indexOf('@')
  return atIndex > -1 ? email.slice(0, atIndex) : email
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [loading, setLoading] = useState(true)
  // idle | loading | resolved — 'idle' only while there's no user yet.
  const [roleState, setRoleState] = useState({ status: 'idle', owner: null, admin: null })

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session)
      setLoading(false)
    })

    const { data: subscription } = supabase.auth.onAuthStateChange(
      (_event, newSession) => {
        setSession(newSession)
      },
    )

    return () => subscription.subscription.unsubscribe()
  }, [])

  const user = session?.user ?? null

  useEffect(() => {
    if (!user) {
      setRoleState({ status: 'resolved', owner: null, admin: null })
      return
    }

    let cancelled = false
    setRoleState({ status: 'loading', owner: null, admin: null })

    Promise.all([fetchCurrentOwner().catch(() => null), fetchCurrentAdmin().catch(() => null)]).then(
      ([owner, admin]) => {
        if (!cancelled) setRoleState({ status: 'resolved', owner, admin })
      },
    )

    return () => {
      cancelled = true
    }
  }, [user])

  const signIn = (credentials) => supabase.auth.signInWithPassword(credentials)
  const signUp = (credentials) => supabase.auth.signUp(credentials)
  const signOut = () => supabase.auth.signOut()

  const roleLoading = Boolean(user) && roleState.status !== 'resolved'
  const role = roleLoading ? null : roleState.owner ? 'owner' : roleState.admin ? 'admin' : user ? 'customer' : null

  const displayName =
    role === 'owner'
      ? roleState.owner?.full_name || emailLocalPart(user?.email)
      : role
        ? emailLocalPart(user?.email)
        : null

  const value = {
    session,
    user,
    loading,
    owner: roleState.owner,
    admin: roleState.admin,
    role,
    roleLoading,
    displayName,
    signIn,
    signUp,
    signOut,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider')
  }
  return context
}
