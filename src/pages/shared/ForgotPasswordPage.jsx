import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link } from 'react-router'
import Label from '../../components/ui/Label'
import Input from '../../components/ui/Input'
import FieldError from '../../components/ui/FieldError'
import Button from '../../components/ui/Button'
import ConfirmationState from '../../components/ui/ConfirmationState'
import { resolveOwnerEmail } from '../../lib/owners'
import { sendPasswordResetEmail } from '../../lib/passwordReset'

// Shared forgot-password entry point for both customers and stadium owners
// (see App.jsx — SignInPage and OwnerSignInPage both link here). Accepts
// either a real email (customers, or an owner who knows their own email) or
// an owner username (resolved to its real email via the same
// owner_login_email RPC OwnerSignInPage uses — see resolveOwnerEmail in
// src/lib/owners.js) in one field, since owners authenticate by username but
// Supabase's native reset flow needs an email either way.
//
// Always shows the same success confirmation regardless of whether the
// identifier matched anything real — supabase.auth.resetPasswordForEmail()
// itself never reveals whether an email exists, and mirroring that here for
// the username-lookup path avoids adding a new way to enumerate accounts on
// top of the already-accepted tradeoff in owner_login_email (see
// supabase/schema.sql).
export default function ForgotPasswordPage() {
  const [sent, setSent] = useState(false)
  const [submitError, setSubmitError] = useState(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm()

  const onSubmit = async (data) => {
    setSubmitError(null)
    const identifier = data.identifier.trim()

    try {
      const email = identifier.includes('@') ? identifier : await resolveOwnerEmail(identifier)
      if (email) {
        await sendPasswordResetEmail(email)
      }
      // Same confirmation whether or not `email` resolved to anything real.
      setSent(true)
    } catch {
      setSubmitError('Something went wrong. Please try again.')
    }
  }

  if (sent) {
    return (
      <section className="mx-auto max-w-sm px-4 py-10 sm:px-6">
        <ConfirmationState
          title="Check your email"
          message="If an account matches what you entered, we've sent a password reset link to its email address."
          action={
            <Link to="/signin" className="text-sm font-medium text-primary-600 hover:text-primary-700">
              Back to sign in
            </Link>
          }
        />
      </section>
    )
  }

  return (
    <section className="mx-auto max-w-sm px-4 py-10 sm:px-6">
      <h1 className="mb-2 text-2xl font-bold text-foreground">Forgot password</h1>
      <p className="mb-6 text-sm text-muted">
        Enter your email — or, for stadium owners, your username — and we'll send a link to reset
        your password.
      </p>
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
        <div>
          <Label htmlFor="identifier" required>
            Email or owner username
          </Label>
          <Input
            id="identifier"
            type="text"
            autoComplete="email"
            placeholder="you@example.com"
            error={!!errors.identifier}
            describedBy={errors.identifier ? 'identifier-error' : undefined}
            {...register('identifier', { required: true })}
          />
          <FieldError id="identifier-error">
            {errors.identifier ? 'Enter your email or username' : null}
          </FieldError>
        </div>

        {submitError && (
          <p role="alert" className="text-sm text-error">
            {submitError}
          </p>
        )}

        <Button type="submit" loading={isSubmitting} fullWidth>
          Send reset link
        </Button>
      </form>

      <p className="mt-4 text-center text-sm text-muted">
        <Link to="/signin" className="font-medium text-primary-600 hover:text-primary-700">
          Back to sign in
        </Link>
      </p>
    </section>
  )
}
