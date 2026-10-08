'use client'


import { useRouter as useBProgressRouter } from '@bprogress/next/app'
import { useHotkeys } from 'react-hotkeys-hook'

import { useKeyboardShortcuts } from '@/features/global/hooks/use-keyboard-shortcuts'
import { PROFILE_LEADING_SLASH_REGEX } from '@/features/profile/constants'
import { useRouter as useIntlRouter, usePathname } from '@/i18n/navigation'

/**
 * ProfileKeyboardShortcutsProvider
 *
 * Client wrapper that registers profile-specific shortcuts for navigation.
 */
export function ProfileKeyboardShortcutsProvider() {
  const intlRouter = useIntlRouter()
  const router = useBProgressRouter({ customRouter: () => intlRouter })
  const pathname = usePathname()

  const profileBase = pathname.split('/profile')[0] + '/profile'
  const afterBase = pathname.split('/profile')[1] ?? ''
  const segment = afterBase.replace(PROFILE_LEADING_SLASH_REGEX, '').split('/')[0] ?? ''

  let activeTab = '1'
  if (segment === 'billing') activeTab = '2'
  if (segment === 'my-orders') activeTab = '3'
  if (segment === 'settings') activeTab = '4'
  // 'danger', 'password' and 'email' have no tab of their own — they're
  // sub-options under "Mi perfil" (tab 1)

  // 0 — go back (mirrors ProfileSideNav's "Volver" row)
  useHotkeys('0', (e) => {
    e.preventDefault()
    router.back()
  }, { enableOnFormTags: false })

  // Billing sub-nav (only on /profile/billing segment)
  // S = Suscripción (Mi Plan), F = Facturas (Historial de pagos)
  useHotkeys('s', (e) => {
    if (segment !== 'billing') return
    e.preventDefault()
    router.push(`${profileBase}/billing/my-plan`)
  }, { enableOnFormTags: false })

  useHotkeys('f', (e) => {
    if (segment !== 'billing') return
    e.preventDefault()
    router.push(`${profileBase}/billing`)
  }, { enableOnFormTags: false })

  // Password/email sub-nav K (password) / O (email) is handled by useKeyboardShortcuts
  // below via onPassword/onEmail, gated on activeProfileTab === '1' (Mi perfil group).

  useKeyboardShortcuts({
    isInProfile: true,
    activeProfileTab: activeTab,
    onTabChange: (num) => {
      const paths: Record<number, string> = {
        1: '',
        2: '/billing',
        3: '/my-orders',
        4: '/settings'
      }
      router.push(`${profileBase}${paths[num]}`)
    },
    // specific actions A, B, M, P trigger avatar / banner / etc.
    // For now, they fire events that we can capture inside profile pages
    onAvatar: () => document.dispatchEvent(new CustomEvent('shortcuts:profile:avatar')),
    onBanner: () => document.dispatchEvent(new CustomEvent('shortcuts:profile:banner')),
    onEmail: () => router.push(`${profileBase}/email`),
    onPassword: () => router.push(`${profileBase}/password`),
  })

  return null
}
