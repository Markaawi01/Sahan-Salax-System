import { createClient } from "@supabase/supabase-js";

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

// createClient() throws synchronously if given an empty/invalid URL, which
// would crash the whole app on load (AuthProvider wraps every route, so
// even pages that don't touch Supabase never get a chance to render).
// VITE_SUPABASE_URL/VITE_SUPABASE_ANON_KEY are not configured yet (see
// .env.example) — fall back to a well-formed placeholder so the client can
// initialize locally. Any real Supabase call will fail at call time
// instead of at import time, which is fine: nothing in the app depends on
// that succeeding yet.
if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    "[supabase] VITE_SUPABASE_URL / VITE_SUPABASE_ANON_KEY are not set — " +
      "using a placeholder client. Auth and Supabase-backed data will not " +
      "work until real credentials are added to .env.",
  );
}

const supabase = createClient(
  supabaseUrl || "https://placeholder.supabase.co",
  supabaseAnonKey || "placeholder-anon-key",
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
    },
  },
);

export default supabase;
