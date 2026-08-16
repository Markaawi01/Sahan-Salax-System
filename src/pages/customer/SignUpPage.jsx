import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useLocation, useNavigate } from 'react-router'
import { useAuth } from '../../context/AuthContext'
import Label from '../../components/ui/Label'
import Input from '../../components/ui/Input'
import FieldError from '../../components/ui/FieldError'
import Button from '../../components/ui/Button'
import ConfirmationState from '../../components/ui/ConfirmationState'

// Customer sign-up. Like SignInPage, honors location.state.from — set by
// ProtectedRoute when it bounced an anonymous customer here (or, more
// commonly, to /signin first and then here via that page's "Sign up" link)
// mid-booking — so a customer who registers instead of signing in also lands
// back on their in-progress booking afterward.
//
// "Confirm email" is enabled project-wide (see OwnerStatusPage), so
// supabase.auth.signUp() usually returns a user but no live session until
// the confirmation link is clicked. That case is shown with the same
// ConfirmationState "check your email" convention ForgotPasswordPage already
// uses, rather than a divergent success pattern. If a session does come back
// immediately (e.g. confirmation disabled in some environment), this
// redirects the same way SignInPage does.
export default function SignUpPage() {
  const { signUp } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = location.state?.from
  const [submitError, setSubmitError] = useState(null)
  const [confirmationEmail, setConfirmationEmail] = useState(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm()

  const onSubmit = async (data) => {
    setSubmitError(null)
    const { data: signUpData, error } = await signUp(data)
    if (error) {
      setSubmitError(error.message || 'Could not create your account. Please try again.')
      return
    }

    if (signUpData?.session) {
      navigate(from ?? '/', { replace: true, state: from?.state })
      return
    }

    // No live session yet: signUp succeeded but is waiting on email
    // confirmation.
    setConfirmationEmail(data.email)
  }

  if (confirmationEmail) {
    return (
      <section className="mx-auto max-w-sm px-4 py-10 sm:px-6">
        <ConfirmationState
          title="Check your email"
          message={`We've sent a confirmation link to ${confirmationEmail}. Please open it to activate your account, then sign in.`}
          action={
            <Link
              to="/signin"
              state={{ from }}
              className="text-sm font-medium text-primary-600 hover:text-primary-700"
            >
              Back to sign in
            </Link>
          }
        />
      </section>
    )
  }

  return (
    <section className="mx-auto max-w-sm px-4 py-10 sm:px-6">
      <h1 className="mb-6 text-2xl font-bold text-foreground">Sign Up</h1>
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
        <div>
          <Label htmlFor="email" required>
            Email
          </Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            error={!!errors.email}
            describedBy={errors.email ? 'email-error' : undefined}
            {...register('email', { required: true })}
          />
          <FieldError id="email-error">
            {errors.email ? 'Email is required' : null}
          </FieldError>
        </div>

        <div>
          <Label htmlFor="password" required>
            Password
          </Label>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            placeholder="••••••••"
            error={!!errors.password}
            describedBy={errors.password ? 'password-error' : undefined}
            {...register('password', { required: true })}
          />
          <FieldError id="password-error">
            {errors.password ? 'Password is required' : null}
          </FieldError>
        </div>

        {submitError && (
          <p role="alert" className="text-sm text-error">
            {submitError}
          </p>
        )}

        <Button type="submit" loading={isSubmitting} fullWidth>
          Sign Up
        </Button>
      </form>

      <p className="mt-4 text-center text-sm text-muted">
        Already have an account?{' '}
        <Link to="/signin" state={{ from }} className="font-medium text-primary-600 hover:text-primary-700">
          Sign in
        </Link>
      </p>
    </section>
  )
}
