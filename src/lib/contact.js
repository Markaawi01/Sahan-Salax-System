import supabase from './supabase'

// Public "Contact Us" form submission layer (see the contact_messages block
// in supabase/schema.sql). Anyone, signed in or not, can insert
// (contact_messages_insert_public) — there is no auth check here, client- or
// server-side. Only an admin can ever read these back (see
// fetchAllContactMessages in src/lib/admins.js).

// Inserts one contact message. Throws a user-presentable Error on failure —
// same convention as createBooking (src/lib/bookings.js).
export async function submitContactMessage({ name, email, message }) {
  const { error } = await supabase.from('contact_messages').insert({
    name,
    email,
    message,
  })

  if (error) {
    throw new Error(error.message || 'Could not send your message. Please try again.')
  }
}
