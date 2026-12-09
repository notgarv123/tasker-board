import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

/** False when the env vars are missing, so the app can show a setup screen instead of crashing. */
export const isConfigured = Boolean(url && anonKey)

// Only the public anon key is used in the browser. RLS does the real protection.
export const supabase = createClient(url ?? 'http://localhost', anonKey ?? 'missing-key', {
  auth: { persistSession: true, autoRefreshToken: true },
})
