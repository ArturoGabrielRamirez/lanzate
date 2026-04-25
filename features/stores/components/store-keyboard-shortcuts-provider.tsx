'use client'

import { useHotkeys } from 'react-hotkeys-hook'

import { useRouter as useBProgressRouter } from '@bprogress/next/app'
import { useRouter as useIntlRouter, usePathname } from '@/i18n/navigation'

import { useKeyboardShortcuts } from '@/features/global/hooks/use-keyboard-shortcuts'
import { useKeyboardShortcutsStore } from '@/features/global/stores/keyboard-shortcuts-store'

/**
 * StoreKeyboardShortcutsProvider
 *
 * Client wrapper that registers store-specific shortcuts for navigation.
 *
 * Numbers 1–5 are context-aware: they navigate within the currently active sidebar tab.
 *   Tab 0 (nav):      1=Dashboard, 2=Products, 3=Orders, 4=Operations, 5=History
 *   Tab 1 (settings): 1=Danger
 *   Tab 2 (help):     1=Support
 *
 * C / R switch to the settings / help tab respectively.
 */
export function StoreKeyboardShortcutsProvider({ subdomain }: { subdomain: string }) {
  const intlRouter = useIntlRouter()
  // Wrap intl router with bprogress so keyboard shortcut navigation
  // triggers the same top progress bar as clicking a <Link>
  const router = useBProgressRouter({ customRouter: () => intlRouter })
  const pathname = usePathname()

  const storeBase = pathname.split(`/stores/${subdomain}`)[0] + `/stores/${subdomain}`
  const afterBase = pathname.split(`/stores/${subdomain}`)[1] ?? ''
  const segments = afterBase.replace(/^\//, '').split('/')
  const segment = segments[0] ?? ''

  // Mirror the active-tab logic from StoreAdminSidebar
  const activeTab = segment === 'settings' ? 1
    : ['support', 'docs', 'feedback'].includes(segment) ? 2
    : 0

  const { hintMode } = useKeyboardShortcutsStore()
  const disabled = hintMode === 'disabled'

  // Numbers 1–5: navigate within the active tab
  useKeyboardShortcuts({
    isInStore: true,
    disabled,
    onSectionChange: (num) => {
      const routes: Record<number, Record<number, string>> = {
        0: { 1: '', 2: '/products', 3: '/orders', 4: '/operations', 5: '/history' },
        1: { 1: '/settings/danger' },
        2: { 1: '/support' },
      }
      const path = routes[activeTab]?.[num]
      if (path !== undefined) router.push(`${storeBase}${path}`)
    },
  })

  const storesListHref = pathname.split(`/stores/${subdomain}`)[0] + '/stores'

  // 0 — go back to stores list (Volver)
  useHotkeys('0', (e) => {
    if (disabled) return
    e.preventDefault()
    router.push(storesListHref)
  }, { enableOnFormTags: false })

  // M — switch to main nav tab (Mi Tienda)
  useHotkeys('m', (e) => {
    if (disabled) return
    e.preventDefault()
    router.push(storeBase)
  }, { enableOnFormTags: false })

  // J — switch to settings tab (aJustes)
  useHotkeys('j', (e) => {
    if (disabled) return
    e.preventDefault()
    router.push(`${storeBase}/settings/danger`)
  }, { enableOnFormTags: false })

  // R — switch to help/resources tab (Recursos)
  useHotkeys('r', (e) => {
    if (disabled) return
    e.preventDefault()
    router.push(`${storeBase}/support`)
  }, { enableOnFormTags: false })

  // ============================================================
  // Products sub-navigation (active when in /products segment)
  // ============================================================

  // F — all products (Todos)
  useHotkeys('f', (e) => {
    if (disabled || segment !== 'products') return
    e.preventDefault()
    router.push(`${storeBase}/products`)
  }, { enableOnFormTags: false })

  // G — categories (Cate[G]orías)
  useHotkeys('g', (e) => {
    if (disabled || segment !== 'products') return
    e.preventDefault()
    router.push(`${storeBase}/products/categories`)
  }, { enableOnFormTags: false })

  // ============================================================
  // Operations sub-navigation (active when in /operations segment)
  // ============================================================

  // S — branches ([S]ucursales)
  useHotkeys('s', (e) => {
    if (disabled || segment !== 'operations') return
    e.preventDefault()
    router.push(`${storeBase}/operations/branches`)
  }, { enableOnFormTags: false })

  // L — employees (emp[L]eados)
  useHotkeys('l', (e) => {
    if (disabled || segment !== 'operations') return
    e.preventDefault()
    router.push(`${storeBase}/operations/employees`)
  }, { enableOnFormTags: false })

  // V — suppliers (pro[V]eedor)
  useHotkeys('v', (e) => {
    if (disabled || segment !== 'operations') return
    e.preventDefault()
    router.push(`${storeBase}/operations/suppliers`)
  }, { enableOnFormTags: false })

  // U — purchase orders (active when in /operations segment)
  useHotkeys('u', (e) => {
    if (disabled || segment !== 'operations') return
    e.preventDefault()
    router.push(`${storeBase}/operations/purchase-orders`)
  }, { enableOnFormTags: false })

  // ============================================================
  // Quick actions via custom events (picked up by StoreAdminSidebar)
  // ============================================================

  // C — create product (Dashboard and Products segments)
  useHotkeys('c', (e) => {
    if (disabled || (segment !== '' && segment !== 'products')) return
    e.preventDefault()
    document.dispatchEvent(new CustomEvent('store:action:createProduct'))
  }, { enableOnFormTags: false })

  // B — add branch (Operations segment)
  useHotkeys('b', (e) => {
    if (disabled || segment !== 'operations') return
    e.preventDefault()
    document.dispatchEvent(new CustomEvent('store:action:createBranch'))
  }, { enableOnFormTags: false })

  return null
}
