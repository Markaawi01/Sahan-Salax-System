import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router'
import Label from '../../components/ui/Label'
import Input from '../../components/ui/Input'
import FieldError from '../../components/ui/FieldError'
import Button from '../../components/ui/Button'
import { signInOwner } from '../../lib/owners'

// Stadium-owner sign-in: username + password. Deliberately a separate
// page/route from the customer SignInPage (see App.jsx) rather than a toggle
// on it — the two account types never share a form. signInOwner (src/lib/
// owners.js) resolves the username to its real email via the
// owner_login_email RPC before authenticating; this page never collects or
// displays that email. A pending/rejected owner can still sign in
// successfully here — they land on /owner/status instead of the dashboard
// (see ProtectedRoute's requireOwner gate).
export default function OwnerSignInPage() {
  const navigate = useNavigate()
  const [submitError, setSubmitError] = useState(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm()

  const onSubmit = async (data) => {
    setSubmitError(null)
    try {
      await signInOwner({ username: data.username, password: data.password })
      navigate('/owner')
    } catch (error) {
      // Same message regardless of whether the username doesn't exist or
      // the password is wrong — never leak which one failed.
      setSubmitError(error.message || 'Invalid username or password.')
    }
  }

  return (
    <section className="mx-auto max-w-sm px-4 py-10 sm:px-6">
      <h1 className="mb-6 text-2xl font-bold text-foreground">Stadium Owner Sign In</h1>
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
        <div>
          <Label htmlFor="username" required>
            Username
          </Label>
          <Input
            id="username"
            type="text"
            autoComplete="username"
            placeholder="e.g. bagaax_stadium"
            error={!!errors.username}
            describedBy={errors.username ? 'username-error' : undefined}
            {...register('username', { required: true })}
          />
          <FieldError id="username-error">
            {errors.username ? 'Username is required' : null}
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
        New stadium owner?{' '}
        <Link to="/owner/signup" className="font-medium text-primary-600 hover:text-primary-700">
          Create an owner account
        </Link>
      </p>
    </section>
  )
}
