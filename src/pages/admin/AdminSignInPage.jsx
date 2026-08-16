import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate } from 'react-router'
import Label from '../../components/ui/Label'
import Input from '../../components/ui/Input'
import FieldError from '../../components/ui/FieldError'
import Button from '../../components/ui/Button'
import { useAuth } from '../../context/AuthContext'
import { fetchCurrentAdmin } from '../../lib/admins'

// Plain email + password admin sign-in — no username layer (unlike owners)
// and no sign-up anywhere in this UI: admin accounts are provisioned
// manually outside the app (see the `admins` table in supabase/schema.sql).
// Deliberately not linked from the main public nav (Header.jsx) since
// there's no self-service admin sign-up to advertise.
//
// signInWithPassword alone can't tell an admin apart from any other
// Supabase Auth user, so a successful sign-in is followed by
// fetchCurrentAdmin() (src/lib/admins.js) to confirm the account is
// actually provisioned as an admin; if not, the session is signed back out
// immediately rather than left half-authenticated.
export default function AdminSignInPage() {
  const navigate = useNavigate()
  const { signIn, signOut } = useAuth()
  const [submitError, setSubmitError] = useState(null)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm()

  const onSubmit = async (data) => {
    setSubmitError(null)

    const { error: signInError } = await signIn({ email: data.email, password: data.password })
    if (signInError) {
      setSubmitError('Invalid email or password.')
      return
    }

    try {
      const admin = await fetchCurrentAdmin()
      if (!admin) {
        await signOut()
        setSubmitError('This account does not have admin access.')
        return
      }
      navigate('/admin')
    } catch {
      await signOut()
      setSubmitError('Could not verify admin access. Please try again.')
    }
  }

  return (
    <section className="mx-auto max-w-sm px-4 py-10 sm:px-6">
      <h1 className="mb-6 text-2xl font-bold text-foreground">Admin Sign In</h1>
      <form onSubmit={handleSubmit(onSubmit)} className="flex flex-col gap-4" noValidate>
        <div>
          <Label htmlFor="email" required>
            Email
          </Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            placeholder="admin@example.com"
            error={!!errors.email}
            describedBy={errors.email ? 'email-error' : undefined}
            {...register('email', { required: true })}
          />
          <FieldError id="email-error">{errors.email ? 'Email is required' : null}</FieldError>
        </div>

        <div>
          <Label htmlFor="password" required>
            Password
          </Label>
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
    </section>
  )
}
