'use client'


import { useRouter as useBProgressRouter } from '@bprogress/next/app'
import { useHotkeys } from 'react-hotkeys-hook'

import { useKeyboardShortcuts } from '@/features/global/hooks/use-keyboard-shortcuts'
import { modalDepth } from '@/features/global/stores/modal-depth'
import { STORE_SETTINGS_SECTIONS } from '@/features/stores/constants/routes'
import { useRouter as useIntlRouter, usePathname } from '@/i18n/navigation'

/**
 * StoreKeyboardShortcutsProvider
 *
 * Client wrapper that registers store-specific shortcuts for navigation.
 *
 * Numbers 1–6 navigate main sections from any tab:
 *   1=Mi Tienda, 2=Products, 3=Orders, 4=History, 5=Analytics, 6=Settings
 *
 * Tab 2 (help) overrides: 1=Support
 * Products sub-sections: O=prOductos (the list), E=vEncimiento, P=[P]romociones, G=cate[G]orías (E is also reachable from Operations, see below)
 * Operations (Mi Tienda) sub-sections: X=Inicio, S=Sucursales, L=empLeados, V=proVeedores, U=orden compra
 * Operations quick actions: B=nueva Sucursal, I=Invitar empleado
 *
 * M / J / R switch to the nav / settings / help tab respectively.
 * Settings sub-sections: G=General, V=Apariencia, L=Legales, C=Cobros, E=Envíos y límites, O=Punto de venta, Q=Alertas, Z=Peligro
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

  // Employees land on storeBase (segment='') and see the operations sub-nav sidebar.
  // All operations shortcuts must be active there too, not only inside /operations.
  const isOpsContext = segment === 'operations' || segment === ''

  // Mirror the active-tab logic from StoreAdminSidebar
  const activeTab = segment === 'settings' ? 1
    : ['support', 'docs', 'feedback'].includes(segment) ? 2
    : 0

  // Numbers 1–7: always navigate the main-level sections regardless of active tab.
  // Settings sub-sections use letter keys below so the numeric hierarchy is preserved
  // from any sidebar tab.
  useKeyboardShortcuts({
    isInStore: true,
    onSectionChange: (num) => {
      const s = STORE_SETTINGS_SECTIONS
      const mainRoutes: Record<number, string> = {
        1: '', 2: '/products', 3: '/orders', 4: '/history', 5: '/analytics', 6: `/settings/${s.GENERAL}`,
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
  // G=General  V=apariencia(Visual)  L=Legales  C=Cobros  E=Envíos y límites  O=punto de venta  Q=Alertas  Z=Zona de peligro
  // E here is Envíos; the E of vencimientos (below) never answers inside Settings.
  // ============================================================
  const s = STORE_SETTINGS_SECTIONS

  useHotkeys('g', (e) => {
    if (activeTab !== 1) return
    e.preventDefault()
    router.push(`${storeBase}/settings/${s.GENERAL}`)
  }, { enableOnFormTags: false })

  useHotkeys('c', (e) => {
    if (activeTab !== 1) return
    e.preventDefault()
    router.push(`${storeBase}/settings/${s.PAYMENTS}`)
  }, { enableOnFormTags: false })

  useHotkeys('e', (e) => {
    if (activeTab !== 1) return
    e.preventDefault()
    router.push(`${storeBase}/settings/${s.SHIPPING}`)
  }, { enableOnFormTags: false })

  useHotkeys('o', (e) => {
    if (activeTab !== 1) return
    e.preventDefault()
    router.push(`${storeBase}/settings/${s.POS}`)
  }, { enableOnFormTags: false })

  useHotkeys('q', (e) => {
    if (activeTab !== 1) return
    e.preventDefault()
    router.push(`${storeBase}/settings/${s.ALERTS}`)
  }, { enableOnFormTags: false })

  useHotkeys('v', (e) => {
    if (activeTab !== 1) return
    e.preventDefault()
    router.push(`${storeBase}/settings/${s.APPEARANCE}`)
  }, { enableOnFormTags: false })

  useHotkeys('l', (e) => {
    if (activeTab !== 1) return
    e.preventDefault()
    router.push(`${storeBase}/settings/${s.LEGAL}`)
  }, { enableOnFormTags: false })

  useHotkeys('z', (e) => {
    if (activeTab !== 1) return
    e.preventDefault()
    router.push(`${storeBase}/settings/${s.DANGER}`)
  }, { enableOnFormTags: false })

  const storesListHref = pathname.split(`/stores/${subdomain}`)[0] + '/stores'

  // 0 — go back to stores list (Volver)
  useHotkeys('0', (e) => {
    e.preventDefault()
    router.push(storesListHref)
  }, { enableOnFormTags: false })

  // M — switch to main nav tab (Mi Tienda): owners land on /operations via redirect; employees on their home
  useHotkeys('m', (e) => {
    e.preventDefault()
    router.push(storeBase)
  }, { enableOnFormTags: false })

  // J — switch to settings tab (aJustes) → lands on General
  useHotkeys('j', (e) => {
    e.preventDefault()
    router.push(`${storeBase}/settings/${STORE_SETTINGS_SECTIONS.GENERAL}`)
  }, { enableOnFormTags: false })

  // G — guide (Guía): active outside settings tab and products segment
  useHotkeys('g', (e) => {
    if (activeTab === 1 || segment === 'products') return
    e.preventDefault()
    router.push(`${storeBase}/guide`)
  }, { enableOnFormTags: false })

  // R — switch to help/resources tab (Recursos).
  // Skipped on order detail pages where R = refund (reembolso).
  useHotkeys('r', (e) => {
    if (segment === 'orders' && segments.length > 1) return
    e.preventDefault()
    router.push(`${storeBase}/support`)
  }, { enableOnFormTags: false })

  // ============================================================
  // Products sub-navigation (active when in /products segment)
  // ============================================================

  // O — the product list (prOductos). F is the filters dialog of every list page (FiltersDialog).
  useHotkeys('o', (e) => {
    if (segment !== 'products') return
    e.preventDefault()
    router.push(`${storeBase}/products`)
  }, { enableOnFormTags: false })

  // G — categories (Cate[G]orías)
  useHotkeys('g', (e) => {
    if (segment !== 'products') return
    e.preventDefault()
    router.push(`${storeBase}/products/categories`)
  }, { enableOnFormTags: false })

  // E — expiry (V[E]ncimiento) (active in /products or operations context)
  useHotkeys('e', (e) => {
    if (segment !== 'products' && !isOpsContext) return
    e.preventDefault()
    router.push(`${storeBase}/products/expiry`)
  }, { enableOnFormTags: false })

  // T — expiry reports (repor[T]es de lotes). R is taken by Recursos.
  useHotkeys('t', (e) => {
    if (segment !== 'products') return
    e.preventDefault()
    router.push(`${storeBase}/products/expiry/reports`)
  }, { enableOnFormTags: false })

  // P — promotions ([P]romociones)
  useHotkeys('p', (e) => {
    if (segment !== 'products') return
    e.preventDefault()
    router.push(`${storeBase}/products/promotions`)
  }, { enableOnFormTags: false })

  // ============================================================
  // Operations sub-navigation (active when in /operations segment)
  // ============================================================

  // X — Inicio (Home): owners land on /operations via server redirect; employees on employee home
  useHotkeys('x', (e) => {
    if (!isOpsContext) return
    e.preventDefault()
    router.push(storeBase)
  }, { enableOnFormTags: false })

  // S — branches ([S]ucursales)
  useHotkeys('s', (e) => {
    if (!isOpsContext) return
    e.preventDefault()
    router.push(`${storeBase}/operations/branches`)
  }, { enableOnFormTags: false })

  // L — employees (emp[L]eados)
  useHotkeys('l', (e) => {
    if (!isOpsContext) return
    e.preventDefault()
    router.push(`${storeBase}/operations/employees`)
  }, { enableOnFormTags: false })

  // V — suppliers (pro[V]eedor)
  useHotkeys('v', (e) => {
    if (!isOpsContext) return
    e.preventDefault()
    router.push(`${storeBase}/operations/suppliers`)
  }, { enableOnFormTags: false })

  // U — purchase orders
  useHotkeys('u', (e) => {
    if (!isOpsContext) return
    e.preventDefault()
    router.push(`${storeBase}/operations/purchase-orders`)
  }, { enableOnFormTags: false })

  // I — invite employee ([I]nvitar empleado)
  useHotkeys('i', (e) => {
    if (!isOpsContext) return
    e.preventDefault()
    document.dispatchEvent(new CustomEvent('store:action:inviteEmployee'))
  }, { enableOnFormTags: false })

  // ============================================================
  // Quick actions via custom events (picked up by StoreAdminSidebar)
  // ============================================================

  // C — create product (operations home context and products segment)
  useHotkeys('c', (e) => {
    const isInicio = isOpsContext && (segments[1] ?? '') === ''
    if (!isInicio && segment !== 'products') return
    e.preventDefault()
    document.dispatchEvent(new CustomEvent('store:action:createProduct'))
  }, { enableOnFormTags: false })

  // B — add branch
  useHotkeys('b', (e) => {
    if (!isOpsContext) return
    e.preventDefault()
    document.dispatchEvent(new CustomEvent('store:action:createBranch'))
  }, { enableOnFormTags: false })

  // Ctrl+S — save current settings card (settings tab only, no modal open)
  useHotkeys('ctrl+s', (e) => {
    if (activeTab !== 1 || modalDepth.get() > 0) return
    e.preventDefault()
    const btn = document.querySelector<HTMLElement>('[data-settings-save]:not([disabled])')
    btn?.click()
  }, { enableOnFormTags: true })

  return null
}
