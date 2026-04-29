'use client'


import { useRouter as useBProgressRouter } from '@bprogress/next/app'
import { useHotkeys } from 'react-hotkeys-hook'

import { useKeyboardShortcuts } from '@/features/global/hooks/use-keyboard-shortcuts'
import { useKeyboardShortcutsStore } from '@/features/global/stores/keyboard-shortcuts-store'
import { modalDepth } from '@/features/global/stores/modal-depth'
import { STORE_SETTINGS_SECTIONS } from '@/features/stores/constants/routes'
import { useRouter as useIntlRouter, usePathname } from '@/i18n/navigation'

/**
 * StoreKeyboardShortcutsProvider
 *
 * Client wrapper that registers store-specific shortcuts for navigation.
 *
 * Numbers 1–6 are context-aware: they navigate within the currently active sidebar tab.
 *   Tab 0 (nav):      1=Dashboard, 2=Products, 3=Orders, 4=Operations, 5=History, 6=Settings
 *   Tab 1 (settings): 1=General, 2=Payments, 3=POS, 4=Alerts, 5=Appearance, 6=Danger
 *   Tab 2 (help):     1=Support
 *
 * M / J / R switch to the nav / settings / help tab respectively.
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

  // Numbers 1–6: always navigate the main-level sections regardless of active tab.
  // Settings sub-sections use letter keys below so the numeric hierarchy is preserved
  // from any sidebar tab.
  useKeyboardShortcuts({
    isInStore: true,
    disabled,
    onSectionChange: (num) => {
      const s = STORE_SETTINGS_SECTIONS
      const mainRoutes: Record<number, string> = {
        1: '', 2: '/products', 3: '/orders', 4: '/operations/branches', 5: '/history', 6: `/settings/${s.GENERAL}`,
      }
      const routes: Record<number, Record<number, string>> = {
        0: mainRoutes,
        1: mainRoutes,
        2: { 1: '/support' },
      }
      const path = routes[activeTab]?.[num]
      if (path !== undefined) router.push(`${storeBase}${path}`)
    },
  })

  // ============================================================
  // Settings sub-nav — letter keys (Tab J only, activeTab === 1)
  // Letters avoid conflicts with the numeric main-nav hierarchy.
  // G=General  C=Cobros(Pagos)  O=POS  Q=Alertas  V=apariencia(Visual)  Z=Zona de peligro
  // ============================================================
  const s = STORE_SETTINGS_SECTIONS

  useHotkeys('g', (e) => {
    if (disabled || activeTab !== 1) return
    e.preventDefault()
    router.push(`${storeBase}/settings/${s.GENERAL}`)
  }, { enableOnFormTags: false })

  useHotkeys('c', (e) => {
    if (disabled || activeTab !== 1) return
    e.preventDefault()
    router.push(`${storeBase}/settings/${s.PAYMENTS}`)
  }, { enableOnFormTags: false })

  useHotkeys('o', (e) => {
    if (disabled || activeTab !== 1) return
    e.preventDefault()
    router.push(`${storeBase}/settings/${s.POS}`)
  }, { enableOnFormTags: false })

  useHotkeys('q', (e) => {
    if (disabled || activeTab !== 1) return
    e.preventDefault()
    router.push(`${storeBase}/settings/${s.ALERTS}`)
  }, { enableOnFormTags: false })

  useHotkeys('v', (e) => {
    if (disabled || activeTab !== 1) return
    e.preventDefault()
    router.push(`${storeBase}/settings/${s.APPEARANCE}`)
  }, { enableOnFormTags: false })

  useHotkeys('z', (e) => {
    if (disabled || activeTab !== 1) return
    e.preventDefault()
    router.push(`${storeBase}/settings/${s.DANGER}`)
  }, { enableOnFormTags: false })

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

  // J — switch to settings tab (aJustes) → lands on General
  useHotkeys('j', (e) => {
    if (disabled) return
    e.preventDefault()
    router.push(`${storeBase}/settings/${STORE_SETTINGS_SECTIONS.GENERAL}`)
  }, { enableOnFormTags: false })

  // R — switch to help/resources tab (Recursos).
  // Skipped on order detail pages where R = refund (reembolso).
  useHotkeys('r', (e) => {
    if (disabled || (segment === 'orders' && segments.length > 1)) return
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

  // Ctrl+S — save current settings card (settings tab only, no modal open)
  useHotkeys('ctrl+s', (e) => {
    if (disabled || activeTab !== 1 || modalDepth.get() > 0) return
    e.preventDefault()
    const btn = document.querySelector<HTMLElement>('[data-settings-save]:not([disabled])')
    btn?.click()
  }, { enableOnFormTags: true })

  return null
}
