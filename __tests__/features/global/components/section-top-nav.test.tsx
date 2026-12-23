/**
 * SectionTopNav + its two adapters (StoreTopNav visuals are covered by the shared
 * component; ProfileTopNav is checked end to end because it has no other test).
 *
 * Covers:
 * - Tabs render with their label, href, shortcut hint, DOM id and active state
 * - Corner marks: both outer corners and the seam
 * - The sidebar width class (from SectionSidebarLayout) lands on the bar so the seam mark can follow it
 * - The actions slot only renders when given
 * - ProfileTopNav marks the right tab active from the pathname and uses the shared bar
 */

import { afterEach, describe, expect, it } from 'bun:test'

import { cleanup, render } from '@/__tests__/helpers/render-with-intl'
import { SectionSidebarLayout } from '@/features/global/components/section-sidebar-layout/section-sidebar-layout'
import { SectionTopNav } from '@/features/global/components/section-top-nav/section-top-nav'
import { SECTION_SIDEBAR_EXPANDED_WIDTH_CLASSNAME } from '@/features/global/constants/section-layout.constants'
import {
  SECTION_TOP_NAV_TAB_ACTIVE_CLASS,
  SECTION_TOP_NAV_TAB_INACTIVE_CLASS,
} from '@/features/global/constants/section-top-nav.constants'
import type { SectionTopNavItem } from '@/features/global/types/section-top-nav.types'
import { ProfileTopNav } from '@/features/profile/components/profile-top-nav'

afterEach(() => {
  cleanup()
})

const hasAllClasses = (el: Element, classNames: string) =>
  classNames.split(' ').every((c) => el.classList.contains(c))

/** SectionTopNav reads the sidebar width from the layout's context, so it always renders in its header slot. */
const inLayout = (node: React.ReactNode) => <SectionSidebarLayout initialCollapsed={false} header={node}>{null}</SectionSidebarLayout>

const items: SectionTopNavItem[] = [
  { key: 'home', label: 'Inicio', href: '/stores/test', active: true, shortcut: '1' },
  { key: 'products', label: 'Productos', href: '/stores/test/products', active: false, shortcut: '2', id: 'tour-products' },
]

describe('SectionTopNav', () => {
  it('renders each tab with its href, id and active state', () => {
    const { getByRole } = render(inLayout(<SectionTopNav items={items} />))

    const home = getByRole('link', { name: /Inicio/ })
    const products = getByRole('link', { name: /Productos/ })

    expect(home.getAttribute('href')).toContain('/stores/test')
    expect(home.getAttribute('aria-current')).toBe('page')
    expect(hasAllClasses(home, SECTION_TOP_NAV_TAB_ACTIVE_CLASS)).toBe(true)

    expect(products.id).toBe('tour-products')
    expect(products.getAttribute('aria-current')).toBeNull()
    expect(hasAllClasses(products, SECTION_TOP_NAV_TAB_INACTIVE_CLASS)).toBe(true)
  })

  it('draws the start, seam and end marks', () => {
    const { container } = render(inLayout(<SectionTopNav items={items} />))

    const marks = [...container.querySelectorAll('[data-corner-mark]')].map((el) => el.getAttribute('data-corner-mark'))
    expect(marks).toEqual(['start', 'seam', 'end'])
  })

  it('puts the sidebar width class on the element that holds the marks', () => {
    const { container } = render(inLayout(<SectionTopNav items={items} />))

    const seam = container.querySelector('[data-corner-mark="seam"]')
    expect(seam?.parentElement && hasAllClasses(seam.parentElement, SECTION_SIDEBAR_EXPANDED_WIDTH_CLASSNAME)).toBe(true)
  })

  it('renders the actions slot only when given', () => {
    const { queryByText, rerender } = render(inLayout(<SectionTopNav items={items} />))
    expect(queryByText('Acción')).toBeNull()

    rerender(inLayout(<SectionTopNav items={items} actions={<button>Acción</button>} />))
    expect(queryByText('Acción')).not.toBeNull()
  })
})

describe('ProfileTopNav', () => {
  it('marks the billing tab active on /profile/billing', () => {
    const { getAllByRole } = render(inLayout(<ProfileTopNav />), { pathname: '/es/profile/billing' })

    const active = getAllByRole('link').filter((link) => link.getAttribute('aria-current') === 'page')
    expect(active).toHaveLength(1)
    expect(active[0].getAttribute('href')).toContain('/profile/billing')
  })

  it('keeps "Mi perfil" active on its sub-routes', () => {
    const { getAllByRole } = render(inLayout(<ProfileTopNav />), { pathname: '/es/profile/password' })

    const active = getAllByRole('link').filter((link) => link.getAttribute('aria-current') === 'page')
    expect(active).toHaveLength(1)
    expect(active[0].getAttribute('href')).toMatch(/\/profile$/)
  })
})
