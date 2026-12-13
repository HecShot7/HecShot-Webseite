/** true when the build has a Supabase project configured (no client code needed for the check) */
/** public VAPID key for Web Push (the private half only lives in the edge function's secrets) */
export const vapidPublicKey = () => import.meta.env.VITE_VAPID_PUBLIC_KEY ?? ''

export const supabaseConfigured = () => !!(import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY)
