'use client'


import { useRouter as useBProgressRouter } from '@bprogress/next/app'
import { useHotkeys } from 'react-hotkeys-hook'

import { useKeyboardShortcuts } from '@/features/global/hooks/use-keyboard-shortcuts'
import { useKeyboardShortcutsStore } from '@/features/global/stores/keyboard-shortcuts-store'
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
  if (segment === 'security') activeTab = '3'
  if (segment === 'notifications') activeTab = '4'
  if (segment === 'support') activeTab = '5'

  const { hintMode } = useKeyboardShortcutsStore()
  const disabled = hintMode === 'disabled'

  const dashboardHref = pathname.split('/profile')[0] + '/dashboard'

  // 0 — back to dashboard
  useHotkeys('0', (e) => {
    if (disabled) return
    e.preventDefault()
    router.push(dashboardHref)
  }, { enableOnFormTags: false })

  // Billing sub-nav (only on /profile/billing segment)
  // S = Suscripción (Mi Plan), F = Facturas (Historial de pagos)
  useHotkeys('s', (e) => {
    if (disabled || segment !== 'billing') return
    e.preventDefault()
    router.push(`${profileBase}/billing/my-plan`)
  }, { enableOnFormTags: false })

  useHotkeys('f', (e) => {
    if (disabled || segment !== 'billing') return
    e.preventDefault()
    router.push(`${profileBase}/billing`)
  }, { enableOnFormTags: false })

  useKeyboardShortcuts({
    isInProfile: true,
    disabled,
    activeProfileTab: activeTab,
    onTabChange: (num) => {
      const paths: Record<number, string> = {
        1: '',
        2: '/billing',
        3: '/security',
        4: '/notifications',
        5: '/support'
      }
      router.push(`${profileBase}${paths[num]}`)
    },
    // specific actions E, A, B, M, P trigger edit / avatar / etc.
    // For now, they fire events that we can capture inside profile pages
    onEdit: () => document.dispatchEvent(new CustomEvent('shortcuts:profile:edit')),
    onAvatar: () => document.dispatchEvent(new CustomEvent('shortcuts:profile:avatar')),
    onBanner: () => document.dispatchEvent(new CustomEvent('shortcuts:profile:banner')),
    onEmail: () => router.push(`${profileBase}/security/email`),
    onPassword: () => router.push(`${profileBase}/security/password`),
  })

  return null
}
