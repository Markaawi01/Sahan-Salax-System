import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { Link, useNavigate, useSearchParams } from 'react-router'
import { FiCheckCircle } from 'react-icons/fi'
import Label from '../../components/ui/Label'
import Input from '../../components/ui/Input'
import FieldError from '../../components/ui/FieldError'
import Button from '../../components/ui/Button'
import supabase from '../../lib/supabase'
import { signUpOwner, startOwnerGoogleSignUp } from '../../lib/owners'

// Stadium-owner sign-up: full name, phone, real email, username, password.
//
// Email can be typed manually (always works — that's the field below) or
// obtained pre-verified via "Continue with Google" (startOwnerGoogleSignUp,
// src/lib/owners.js), which round-trips through
// supabase.auth.signInWithOAuth() and lands back here with `?google=1` in
// the URL and a live Google-authenticated session already in place. When
// that happens this page reads the email off that session, locks the field,
// and signUpOwner() sets the owner's chosen password directly on that SAME
// account (supabase.auth.updateUser) instead of creating a second one — a
// second supabase.auth.signUp() under an email Google already registered
// would just fail as "already registered". Google is only ever used to
// source a pre-verified email this way; the owner still always signs in
// afterward with username + password (see OwnerSignInPage), never
// "continue with Google" again.
//
// Degrades gracefully if the Google provider isn't configured in the
// Supabase dashboard: startOwnerGoogleSignUp() throws synchronously in that
// case (no redirect ever happens), caught below and surfaced as an inline
// error with the manual email field left as the working fallback.
export default function OwnerSignUpPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const [submitError, setSubmitError] = useState(null)
  const [googleEmail, setGoogleEmail] = useState(null)
  const [googleBusy, setGoogleBusy] = useState(false)
  const [googleError, setGoogleError] = useState(null)

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm()

  const password = watch('password')

  // Landed back from the Google OAuth redirect: pick the verified email off
  // the session it just created, lock it into the form, and drop the
  // ?google marker from the URL so a page refresh doesn't try to reprocess
  // it. Re-running this effect after that removal is harmless — it just
  // sees `google !== '1'` and returns immediately.
  useEffect(() => {
    if (searchParams.get('google') !== '1') return

    let cancelled = false
    supabase.auth.getSession().then(({ data }) => {
      if (cancelled) return
      const email = data?.session?.user?.email
      if (email) {
        setGoogleEmail(email)
        setValue('email', email, { shouldValidate: true })
      } else {
        setGoogleError('Could not get your email from Google. Please enter it manually.')
      }
      setSearchParams(
        (params) => {
          params.delete('google')
          return params
        },
        { replace: true },
      )
    })

    return () => {
      cancelled = true
    }
  }, [searchParams, setSearchParams, setValue])

  const handleGoogleClick = async () => {
    setGoogleError(null)
    setGoogleBusy(true)
    try {
      await startOwnerGoogleSignUp(`${window.location.origin}/owner/signup?google=1`)
      // On success the browser is already navigating away to Google.
    } catch (error) {
      setGoogleBusy(false)
      setGoogleError(error.message || 'Google sign-up is not available right now.')
    }
  }

  const handleUseDifferentEmail = async () => {
    setGoogleEmail(null)
    setValue('email', '')
    // Drop the Google session so it can't be mistaken for the account being
    // created manually below.
    await supabase.auth.signOut()
  }

  const onSubmit = async (data) => {
    setSubmitError(null)
    try {
      await signUpOwner({
        fullName: data.fullName,
        phone: data.phone,
        email: data.email,
        username: data.username,
        password: data.password,
        viaGoogle: Boolean(googleEmail),
      })
      navigate('/owner/status')
    } catch (error) {
      setSubmitError(error.message || 'Could not create this owner account. Please try again.')
    }
  }

  return (
    <section className="mx-auto max-w-sm px-4 py-10 sm:px-6">
      <h1 className="mb-6 text-2xl font-bold text-foreground">Stadium Owner Sign Up</h1>

      <Button
        type="button"
        variant="outline"
        fullWidth
        loading={googleBusy}
        disabled={Boolean(googleEmail)}
        onClick={handleGoogleClick}
        className="mb-3"
      >
        {googleEmail ? 'Email verified with Google' : 'Continue with Google'}
      </Button>
      {googleError && (
        <p role="alert" className="mb-3 text-sm text-error">
          {googleError}
        </p>
      )}

      <div className="mb-4 flex items-center gap-3 text-xs font-medium uppercase tracking-wide text-muted">
        <span className="h-px flex-1 bg-border" />
        or enter your details
        <span className="h-px flex-1 bg-border" />
      </div>

      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
        <div>
          <Label htmlFor="fullName" required>
            Full name
          </Label>
          <Input
            id="fullName"
            type="text"
            autoComplete="name"
            placeholder="e.g. Sahan Ahmed"
            error={!!errors.fullName}
            describedBy={errors.fullName ? 'fullName-error' : undefined}
            {...register('fullName', { required: true })}
          />
          <FieldError id="fullName-error">
            {errors.fullName ? 'Full name is required' : null}
          </FieldError>
        </div>

        <div>
          <Label htmlFor="phone" required>
            Phone
          </Label>
          <Input
            id="phone"
            type="tel"
            autoComplete="tel"
            placeholder="e.g. +252 63 1234567"
            error={!!errors.phone}
            describedBy={errors.phone ? 'phone-error' : undefined}
            {...register('phone', { required: true })}
          />
          <FieldError id="phone-error">{errors.phone ? 'Phone number is required' : null}</FieldError>
        </div>

        <div>
          <Label htmlFor="email" required>
            Email
          </Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            readOnly={Boolean(googleEmail)}
            className={googleEmail ? 'cursor-not-allowed bg-neutral-100 text-muted' : ''}
            error={!!errors.email}
            describedBy={errors.email ? 'email-error' : undefined}
            {...register('email', { required: true })}
          />
          <FieldError id="email-error">{errors.email ? 'Email is required' : null}</FieldError>
          {googleEmail && (
            <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-sm text-success">
              <FiCheckCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              Verified with Google.
              <button
                type="button"
                onClick={handleUseDifferentEmail}
                className="font-medium text-primary-600 hover:text-primary-700"
              >
                Use a different email
              </button>
            </p>
          )}
        </div>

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
            Confirm password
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
          Create Owner Account
        </Button>
      </form>

      <p className="mt-4 text-center text-sm text-muted">
        Already have an owner account?{' '}
        <Link to="/owner/signin" className="font-medium text-primary-600 hover:text-primary-700">
          Sign in
        </Link>
      </p>
    </section>
  )
}
