/**
 * SectionPageFrame, the shared section header pieces and SectionSideNavRow
 *
 * Covers:
 * - SectionPageFrame: tag and rev slots, children, and the mobile bottom room
 *   for the floating nav (pb-20 under md)
 * - SectionHeaderTitle: the name, fading badges and persistent badges in one row
 * - SectionHeaderDescription: renders its text
 * - SectionSideNavRow: link rows with their id, the count badge (capped at 99+)
 *   and disabled rows (no link)
 */

import { afterEach, describe, expect, it, mock } from 'bun:test'

import { cleanup, render } from '@/__tests__/helpers/render-with-intl'
import { SectionHeaderDescription } from '@/features/global/components/section-header/section-header-description'
import { SectionHeaderTitle } from '@/features/global/components/section-header/section-header-title'
import { SectionPageFrame } from '@/features/global/components/section-page-frame/section-page-frame'
import { SectionSideNavRow } from '@/features/global/components/section-side-nav/section-side-nav-row'

// Radix tooltips need a provider and portals; the rows' tooltip is not under test.
mock.module('@/features/global/components/tooltip/tooltip', () => ({
  TooltipProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  Tooltip: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  TooltipTrigger: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  TooltipContent: () => null,
}))

afterEach(() => {
  cleanup()
})

describe('SectionPageFrame', () => {
  it('renders the title, the rev slot and the content with room for the mobile nav', () => {
    const { getByText, getByTestId } = render(
      <SectionPageFrame tag="Mi plan" rev={<span>Perfil / Mi plan</span>}>
        <div data-testid="page" />
      </SectionPageFrame>,
    )

    expect(getByText('Mi plan')).toBeTruthy()
    expect(getByText('Perfil / Mi plan')).toBeTruthy()
    const contentColumn = getByTestId('page').parentElement as HTMLElement
    expect(contentColumn.classList.contains('pb-20')).toBe(true)
    expect(contentColumn.classList.contains('md:pb-4')).toBe(true)
  })
})

describe('SectionHeaderTitle and SectionHeaderDescription', () => {
  it('renders the name with both kinds of badges', () => {
    const { getByText } = render(
      <SectionHeaderTitle
        title="Kiosco El Rincón"
        fadingBadges={<span>Propietario</span>}
        persistentBadges={<span>Deshabilitada</span>}
      />,
    )

    expect(getByText('Kiosco El Rincón')).toBeTruthy()
    expect(getByText('Propietario')).toBeTruthy()
    expect(getByText('Deshabilitada')).toBeTruthy()
  })

  it('leaves out the badge slots it is not given', () => {
    const { container } = render(<SectionHeaderTitle title="horacio" />)

    // Only the title's own wrapper: no empty badge boxes next to it.
    expect(container.firstElementChild?.childElementCount).toBe(1)
  })

  it('renders the description text', () => {
    const { getByText } = render(<SectionHeaderDescription>Almacén de barrio</SectionHeaderDescription>)
    expect(getByText('Almacén de barrio')).toBeTruthy()
  })
})

describe('SectionSideNavRow', () => {
  it('renders a link row with its id', () => {
    const { container } = render(
      <SectionSideNavRow item={{ icon: null, label: 'Sucursales', href: '/stores/test/operations/branches', id: 'tour-branches' }} collapsed={false} />,
    )

    const link = container.querySelector('a#tour-branches')
    expect(link?.getAttribute('href')).toContain('/operations/branches')
    expect(link?.textContent).toContain('Sucursales')
  })

  it('caps the count badge at 99+', () => {
    const { getByText } = render(
      <SectionSideNavRow item={{ icon: null, label: 'Pedidos', href: '/x', badge: 150 }} collapsed={false} />,
    )
    expect(getByText('99+')).toBeTruthy()
  })

  it('does not render a link for a disabled row even with an href', () => {
    const { container } = render(
      <SectionSideNavRow item={{ icon: null, label: 'Feedback', href: '/x', disabled: true }} collapsed={false} />,
    )

    expect(container.querySelector('a')).toBeNull()
    expect(container.querySelector('[aria-disabled="true"]')).toBeTruthy()
  })
})
