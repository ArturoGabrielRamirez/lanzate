import { listSupabaseAuthStorageKeys } from '@/features/offline/utils/list-supabase-auth-storage-keys'
import { createClient } from '@/lib/supabase/client'

function isSupabaseAuthCookieName(name: string): boolean {
  return /^sb-.+-auth-token(?:\.\d+)?$/.test(name) || /^sb-.+-code-verifier$/.test(name)
}

export function localSignOut(): void {
  const supabase = createClient()
  supabase.auth.stopAutoRefresh()

  if (typeof document !== 'undefined') {
    for (const part of document.cookie.split(';')) {
      const name = part.split('=', 1)[0]?.trim()
      if (name && isSupabaseAuthCookieName(name)) {
        document.cookie = `${name}=;expires=Thu, 01 Jan 1970 00:00:00 GMT;path=/`
      }
    }
  }

  if (typeof localStorage !== 'undefined') {
    for (const key of listSupabaseAuthStorageKeys()) {
      localStorage.removeItem(key)
    }
  }
}
