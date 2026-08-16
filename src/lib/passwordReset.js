import supabase from './supabase'

// Shared forgot/reset-password flow — used by both the customer SignInPage
// and the owner OwnerSignInPage (via ForgotPasswordPage/ResetPasswordPage).
// Entirely native Supabase Auth, no custom schema involved:
// sendPasswordResetEmail() emails a recovery link; once the user lands back
// on `redirectTo` with a recovery session, updatePassword() sets the new
// password on that session.
//
// Operational requirement (dashboard config, not fixable from this file):
// `redirectTo` must be allowlisted under
// Authentication -> URL Configuration -> Redirect URLs in the Supabase
// dashboard for every environment this app runs in, or Supabase
// rejects/ignores the reset request. See supabase/schema.sql migration
// section 8.
export async function sendPasswordResetEmail(email) {
  const redirectTo = `${window.location.origin}/reset-password`
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo })
  if (error) throw error
}

// Sets a new password on the CURRENT session. Only meaningful when that
// session is the recovery session Supabase creates after the user follows
// the link from sendPasswordResetEmail() — see ResetPasswordPage, which is
// what gates when this is called.
export async function updatePassword(password) {
  const { error } = await supabase.auth.updateUser({ password })
  if (error) throw error
}
