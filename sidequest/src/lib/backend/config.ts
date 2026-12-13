/** true when the build has a Supabase project configured (no client code needed for the check) */
export const supabaseConfigured = () => !!(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY)
