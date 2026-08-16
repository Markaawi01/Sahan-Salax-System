import { useEffect, useState } from 'react'
import { Navigate } from 'react-router'
import { FiClock, FiMail, FiXCircle } from 'react-icons/fi'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import LoadingState from '../../components/ui/LoadingState'
import ErrorState from '../../components/ui/ErrorState'
import { fetchCurrentOwner, fetchOwnerEmailConfirmed, signOutOwner } from '../../lib/owners'

const ICON_TONE_CLASS = {
  info: 'text-info',
  warning: 'text-warning-text',
  error: 'text-error',
}

// Shown to a signed-in owner whose account isn't fully usable yet — either
// their email isn't verified, an admin hasn't approved them, or they were
// rejected. Reached via ProtectedRoute's requireOwner gate (redirected here
// automatically for a pending/rejected owner) or directly after sign-up.
//
// RLS is the actual enforcement (current_owner_id() in supabase/schema.sql
// only resolves for approval_status = 'approved'); this page exists purely
// so that owner sees a clear explanation instead of a confusing RLS failure
// the first time they try to touch a stadium form.
export default function OwnerStatusPage() {
  const [state, setState] = useState({ status: 'loading', owner: null, emailConfirmed: null })

  useEffect(() => {
    let cancelled = false

    fetchCurrentOwner()
      .then(async (owner) => {
        if (cancelled) return
        if (!owner) {
          setState({ status: 'not-owner', owner: null, emailConfirmed: null })
          return
        }

        const emailConfirmed = await fetchOwnerEmailConfirmed(owner.id).catch(() => null)
        if (cancelled) return
        setState({ status: 'ready', owner, emailConfirmed })
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'error', owner: null, emailConfirmed: null })
      })

    return () => {
      cancelled = true
    }
  }, [])

  if (state.status === 'loading') {
    return (
      <section className="mx-auto max-w-md px-4 py-16">
        <LoadingState label="Checking your account…" />
      </section>
    )
  }

  if (state.status === 'not-owner') return <Navigate to="/owner/signin" replace />

  if (state.status === 'error') {
    return (
      <section className="mx-auto max-w-md px-4 py-16">
        <ErrorState message="We couldn't load your account status. Please try again." />
      </section>
    )
  }

  const { owner, emailConfirmed } = state

  // Approval landed while this page was open (e.g. another tab) — no reason
  // to keep an approved owner stuck on a status screen.
  if (owner.approval_status === 'approved' && emailConfirmed) {
    return <Navigate to="/owner" replace />
  }

  if (!emailConfirmed) {
    return (
      <StatusScreen
        icon={FiMail}
        tone="info"
        badge={<Badge variant="info">Email not verified</Badge>}
        title="Verify your email"
        message={`We've sent a confirmation link to ${
          owner.email || 'your email address'
        }. Please open it before your account can be reviewed. Didn't get it? Check your spam folder.`}
      />
    )
  }

  if (owner.approval_status === 'rejected') {
    return (
      <StatusScreen
        icon={FiXCircle}
        tone="error"
        badge={<Badge variant="error">Rejected</Badge>}
        title="Account not approved"
        message="An admin has reviewed this owner account and declined it. If you believe this is a mistake, please contact support."
      />
    )
  }

  return (
    <StatusScreen
      icon={FiClock}
      tone="warning"
      badge={<Badge variant="warning">Pending approval</Badge>}
      title="Awaiting admin approval"
      message="Your email is verified. An admin still needs to approve your account before you can manage stadiums. Check back soon."
    />
  )
}

function StatusScreen({ icon: Icon, tone, badge, title, message }) {
  return (
    <section className="mx-auto flex max-w-md flex-col items-center gap-3 px-4 py-16 text-center">
      <Icon className={`h-12 w-12 ${ICON_TONE_CLASS[tone]}`} aria-hidden="true" />
      {badge}
      <h1 className="text-xl font-bold text-foreground">{title}</h1>
      <p className="text-sm text-muted">{message}</p>
      <Button variant="outline" size="sm" className="mt-2" onClick={() => signOutOwner()}>
        Sign out
      </Button>
    </section>
  )
}
