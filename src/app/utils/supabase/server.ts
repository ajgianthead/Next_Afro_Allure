import { createServerClient } from '@supabase/ssr'
import { createClient as createTokenClient } from '@supabase/supabase-js'
import { cookies, headers } from 'next/headers'
import { Database } from '../../../../lib/database.types'
import { bearerToken } from './bearer'

/** Signed in with the companion app's token instead of cookies; otherwise the same. */
function clientForToken(token: string) {
  const client = createTokenClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      global: { headers: { Authorization: `Bearer ${token}` } },
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
    }
  )
  // There's no stored session to read the user from: ask Supabase about this token.
  const getUser = client.auth.getUser.bind(client.auth)
  client.auth.getUser = (jwt?: string) => getUser(jwt ?? token)
  return client
}

export async function createClient() {
  const token = bearerToken((await headers()).get('authorization'))
  if (token) return clientForToken(token)

  const cookieStore = await cookies()

  // Create a server's supabase client with newly configured cookie,
  // which could be used to maintain user's session
  return createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll()
        },
        setAll(cookiesToSet: { name: any; value: any; options: any }[]) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            )
          } catch {
            // The `setAll` method was called from a Server Component.
            // This can be ignored if you have proxy refreshing
            // user sessions.
          }
        },
      },
    }
  )
}
