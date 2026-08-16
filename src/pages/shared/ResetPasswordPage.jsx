import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate } from 'react-router'
import Label from '../../components/ui/Label'
import Input from '../../components/ui/Input'
import FieldError from '../../components/ui/FieldError'
import Button from '../../components/ui/Button'
import ConfirmationState from '../../components/ui/ConfirmationState'
import LoadingState from '../../components/ui/LoadingState'
import { useAuth } from '../../context/AuthContext'
import { updatePassword } from '../../lib/passwordReset'

// Lands here from the link ForgotPasswordPage's sendPasswordResetEmail()
// sends. Supabase's client detects the recovery token in the URL on load and
// turns it into a real (recovery) session automatically (default
// detectSessionInUrl behavior — see src/lib/supabase.js); AuthContext's
// session state reflects that same session, so this page just waits for
// `loading` to clear and checks whether a session showed up.
export default function ResetPasswordPage() {
  const { session, loading } = useAuth()
  const navigate = useNavigate()
  const [done, setDone] = useState(false)
  const [submitError, setSubmitError] = useState(null)
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm()

  const password = watch('password')

  const onSubmit = async (data) => {
    setSubmitError(null)
    try {
      await updatePassword(data.password)
      setDone(true)
    } catch (error) {
      setSubmitError(error.message || 'Could not update your password. Please try again.')
    }
  }

  if (loading) {
    return (
      <section className="mx-auto max-w-sm px-4 py-10 sm:px-6">
        <LoadingState />
      </section>
    )
  }

  if (done) {
    return (
      <section className="mx-auto max-w-sm px-4 py-10 sm:px-6">
        <ConfirmationState
          title="Password updated"
          message="Your password has been changed. You can now sign in with it."
          action={<Button onClick={() => navigate('/signin')}>Continue</Button>}
        />
      </section>
    )
  }

  if (!session) {
    return (
      <section className="mx-auto max-w-sm px-4 py-10 text-center sm:px-6">
        <h1 className="mb-2 text-2xl font-bold text-foreground">Link expired</h1>
        <p className="mb-6 text-sm text-muted">This password reset link is invalid or has expired.</p>
        <Link to="/forgot-password" className="text-sm font-medium text-primary-600 hover:text-primary-700">
          Request a new link
        </Link>
      </section>
    )
  }

  return (
    <section className="mx-auto max-w-sm px-4 py-10 sm:px-6">
      <h1 className="mb-6 text-2xl font-bold text-foreground">Set a new password</h1>
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
        <div>
          <Label htmlFor="password" required>
            New password
          </Label>
          <Input
            id="password"
            type="password"
            autoComplete="new-password"
            placeholder="••••••••"
            error={!!errors.password}
            describedBy={errors.password ? 'password-error' : undefined}
            {...register('password', { required: true, minLength: 6 })}
          />
          <FieldError id="password-error">
            {errors.password?.type === 'minLength'
              ? 'Password must be at least 6 characters'
              : errors.password
                ? 'Password is required'
                : null}
          </FieldError>
        </div>

        <div>
          <Label htmlFor="confirmPassword" required>
            Confirm new password
          </Label>
          <Input
            id="confirmPassword"
            type="password"
            autoComplete="new-password"
            placeholder="••••••••"
            error={!!errors.confirmPassword}
            describedBy={errors.confirmPassword ? 'confirmPassword-error' : undefined}
            {...register('confirmPassword', {
              required: true,
              validate: (value) => value === password || 'Passwords do not match',
            })}
          />
          <FieldError id="confirmPassword-error">
            {errors.confirmPassword
              ? errors.confirmPassword.message || 'Please confirm your password'
              : null}
          </FieldError>
        </div>

        {submitError && (
          <p role="alert" className="text-sm text-error">
            {submitError}
          </p>
        )}

        <Button type="submit" loading={isSubmitting} fullWidth>
          Update password
        </Button>
      </form>
    </section>
  )
}
