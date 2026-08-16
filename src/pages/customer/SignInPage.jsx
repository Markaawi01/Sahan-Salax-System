import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useLocation, useNavigate } from 'react-router'
import { useAuth } from '../../context/AuthContext'
import Label from '../../components/ui/Label'
import Input from '../../components/ui/Input'
import FieldError from '../../components/ui/FieldError'
import Button from '../../components/ui/Button'

// Customer sign-in. Reached either directly (via Header) or, mid-booking,
// via ProtectedRoute bouncing an anonymous customer off a gated route like
// /stadiums/:id/book/details — ProtectedRoute stashes that origin location
// (including its own `state`, e.g. AvailabilityPage's stadium/date/slot
// selection) as location.state.from, so a successful sign-in here sends the
// customer straight back to what they were doing instead of dropping them
// on the homepage.
export default function SignInPage() {
  const { signIn } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = location.state?.from
  const [submitError, setSubmitError] = useState(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm()

  const onSubmit = async (data) => {
    setSubmitError(null)
    const { error } = await signIn(data)
    if (error) {
      setSubmitError(error.message || 'Could not sign in. Please try again.')
      return
    }
    navigate(from ?? '/', { replace: true, state: from?.state })
  }

  return (
    <section className="mx-auto max-w-sm px-4 py-10 sm:px-6">
      <h1 className="mb-6 text-2xl font-bold text-foreground">Sign In</h1>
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
          <div className="flex items-center justify-between">
            <Label htmlFor="password" required>
              Password
            </Label>
            <Link
              to="/forgot-password"
              className="mb-1.5 text-sm font-medium text-primary-600 hover:text-primary-700"
            >
              Forgot password?
            </Link>
          </div>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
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
          Sign In
        </Button>
      </form>

      <p className="mt-4 text-center text-sm text-muted">
        Don't have an account?{' '}
        <Link to="/signup" state={{ from }} className="font-medium text-primary-600 hover:text-primary-700">
          Sign up
        </Link>
      </p>
    </section>
  )
}
