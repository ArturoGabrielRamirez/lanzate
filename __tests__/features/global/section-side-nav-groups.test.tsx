/**
 * SectionSideNav groups (NavBtn.group + SectionSideNavGroupHeading)
 *
 * - a heading is drawn where `group` changes (not on "first item of a group")
 * - `group: ''` draws only a separator line, no text
 * - `group: undefined` draws nothing (today's sidebars)
 * - a permission filter that removes the first entry of a group leaves the
 *   heading on the next entry
 * - collapsed rail: only the thin line, no heading text
 * - the first group has no line above it
 * - row keys stay stable: rows are not remounted when groups appear/disappear
 */

import { afterEach, describe, expect, it, mock } from 'bun:test'

import { fireEvent, render } from '@/__tests__/helpers/render-with-intl'
import { SectionSideNav } from '@/features/global/components/section-side-nav/section-side-nav'
import { SectionSidebarLayout } from '@/features/global/components/section-sidebar-layout/section-sidebar-layout'
import { SECTION_SIDEBAR_ID } from '@/features/global/constants/section-layout.constants'
import type { NavBtn } from '@/features/global/types/sidebar-nav.types'

mock.module('react-hotkeys-hook', () => ({ useHotkeys: () => {} }))

// Radix tooltips need a provider and portals; the rows' tooltip is not under test.
mock.module('@/features/global/components/tooltip/tooltip', () => ({
  TooltipProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  Tooltip: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  TooltipTrigger: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  TooltipContent: () => null,
}))

const HEADING = '[data-slot="section-side-nav-group-heading"]'

const item = (label: string, group?: string): NavBtn => ({
  icon: <span />,
  label,
  href: `/x/${label.toLowerCase()}`,
  group,
})

function renderNav(sectionItems: NavBtn[], collapsed = false) {
  return render(
    <SectionSidebarLayout initialCollapsed={collapsed}>
      <SectionSideNav
        sectionLabel="Config"
        backItem={{ icon: <span />, label: 'Volver', href: '/x/back' }}
        sectionItems={sectionItems}
        footerItems={[]}
        toggleLabels={{ expand: 'Expandir', collapse: 'Contraer' }}
      />
      <div />
    </SectionSidebarLayout>,
    { pathname: '/es/x' },
  )
}

const headings = (container: HTMLElement) =>
  Array.from(container.querySelectorAll<HTMLElement>(HEADING))
const aside = (container: HTMLElement) => container.querySelector(`#${SECTION_SIDEBAR_ID}`) as HTMLElement

afterEach(() => {
  document.body.innerHTML = ''
})

describe('SectionSideNav groups', () => {
  /** One heading per change of group, in order, with its text. */
  it('draws a heading each time the group changes (expanded)', () => {
    const { container } = renderNav([
      item('A1', 'Ventas'),
      item('A2', 'Ventas'),
      item('B1', 'Tienda'),
    ])
    const hs = headings(container)

    expect(hs.map((h) => h.textContent)).toEqual(['Ventas', 'Tienda'])
  })

  /** The heading sits immediately before the first row of its group. */
  it('places the heading right before the first row of the group', () => {
    const { container } = renderNav([item('A1', 'Ventas'), item('A2', 'Ventas'), item('B1', 'Tienda')])
    const [first, second] = headings(container)

    expect(first.nextElementSibling?.getAttribute('href')).toBe('/es/x/a1')
    expect(second.nextElementSibling?.getAttribute('href')).toBe('/es/x/b1')
  })

  /** No `group` anywhere: identical to today, no headings at all. */
  it('draws nothing when no item has a group', () => {
    const { container } = renderNav([item('A1'), item('A2')])
    expect(headings(container)).toHaveLength(0)
  })

  /** `''` is a separator only: a line, no text. */
  it("draws only a separator for group ''", () => {
    const { container } = renderNav([item('A1', 'Ventas'), item('B1', ''), item('B2', '')])
    const hs = headings(container)

    expect(hs).toHaveLength(2)
    expect(hs[1].textContent).toBe('')
    expect(hs[1].classList.contains('border-t')).toBe(true)
  })

  /** A first group of '' has neither line nor text: nothing is rendered. */
  it("renders nothing for a leading '' group", () => {
    const { container } = renderNav([item('A1', ''), item('B1', 'Tienda')])
    const hs = headings(container)

    expect(hs.map((h) => h.textContent)).toEqual(['Tienda'])
  })

  /** An undefined row after a group does not start a heading, and a later group does. */
  it('does not draw a heading on an undefined row after a group, and redraws on the next group', () => {
    const { container } = renderNav([item('A1', 'Ventas'), item('A2'), item('B1', 'Ventas')])

    // A2 (undefined) has no heading; B1 differs from the previous row (undefined) so it starts one.
    expect(headings(container).map((h) => h.textContent)).toEqual(['Ventas', 'Ventas'])
  })

  /** The permission filter dropped the first entry of "Tienda": the heading moves to the next one. */
  it('keeps the heading on the next entry when a filter removes the first of a group', () => {
    const all = [item('A1', 'Ventas'), item('B1', 'Tienda'), item('B2', 'Tienda'), item('B3', 'Tienda')]
    const filtered = all.filter((i) => i.label !== 'B1')
    const { container } = renderNav(filtered)
    const hs = headings(container)

    expect(hs.map((h) => h.textContent)).toEqual(['Ventas', 'Tienda'])
    expect(hs[1].nextElementSibling?.getAttribute('href')).toBe('/es/x/b2')
  })

  /** A whole group filtered out leaves no orphan heading. */
  it('draws no heading for a group with no remaining entries', () => {
    const all = [item('A1', 'Ventas'), item('B1', 'Tienda')]
    const { container } = renderNav(all.filter((i) => i.group !== 'Tienda'))

    expect(headings(container).map((h) => h.textContent)).toEqual(['Ventas'])
  })

  /** First group: no line above it; later groups do get one. */
  it('has no separator above the first group but has one above the next', () => {
    const { container } = renderNav([item('A1', 'Ventas'), item('B1', 'Tienda')])
    const [first, second] = headings(container)

    expect(first.classList.contains('border-t')).toBe(false)
    expect(second.classList.contains('border-t')).toBe(true)
  })

  /** Rail: no text at all; only the thin line, and not above the first group. */
  it('shows only thin lines, without text, in the collapsed rail', () => {
    const { container } = renderNav(
      [item('A1', 'Ventas'), item('B1', 'Tienda'), item('C1', 'Otros')],
      true,
    )
    const hs = headings(container)

    expect(aside(container).getAttribute('data-collapsed')).toBe('true')
    // First group has no line and no text: not rendered. The other two are lines only.
    expect(hs).toHaveLength(2)
    for (const h of hs) {
      expect(h.textContent).toBe('')
      expect(h.classList.contains('border-t')).toBe(true)
    }
    expect(aside(container).textContent).not.toContain('Ventas')
    expect(aside(container).textContent).not.toContain('Tienda')
    expect(aside(container).textContent).not.toContain('Otros')
  })

  /** The rail's separator for '' is also just a line. */
  it("keeps the line for group '' in the collapsed rail", () => {
    const { container } = renderNav([item('A1', 'Ventas'), item('B1', '')], true)
    const hs = headings(container)

    expect(hs).toHaveLength(1)
    expect(hs[0].textContent).toBe('')
    expect(hs[0].classList.contains('border-t')).toBe(true)
  })

  /** Toggling expanded/collapsed brings the label back without remounting the rows. */
  it('shows the label again when expanded and keeps the same row elements', () => {
    const { container } = renderNav([item('A1', 'Ventas'), item('B1', 'Tienda')], true)
    const rowBefore = aside(container).querySelector('a[href="/es/x/b1"]')
    expect(aside(container).textContent).not.toContain('Tienda')

    fireEvent.click(container.querySelector(`button[aria-controls="${SECTION_SIDEBAR_ID}"]`) as HTMLButtonElement)

    expect(aside(container).textContent).toContain('Tienda')
    expect(aside(container).querySelector('a[href="/es/x/b1"]')).toBe(rowBefore)
  })

  /** Key = href ?? label: adding groups must not remount the rows. */
  it('does not remount rows when groups are added to the same items', () => {
    const base = [item('A1'), item('B1')]
    const { container, rerender } = renderNav(base)
    const rowBefore = container.querySelector('a[href="/es/x/b1"]')

    rerender(
      <SectionSidebarLayout initialCollapsed={false}>
        <SectionSideNav
          sectionLabel="Config"
          backItem={{ icon: <span />, label: 'Volver', href: '/x/back' }}
          sectionItems={[item('A1', 'Ventas'), item('B1', 'Tienda')]}
          footerItems={[]}
          toggleLabels={{ expand: 'Expandir', collapse: 'Contraer' }}
        />
        <div />
      </SectionSidebarLayout>,
    )

    expect(headings(container)).toHaveLength(2)
    expect(container.querySelector('a[href="/es/x/b1"]')).toBe(rowBefore)
  })

  /** Items without href key by label: duplicates of the same label across groups are not expected, but distinct labels work. */
  it('renders rows without href (keyed by label) under their group', () => {
    const noHref = (label: string, group: string): NavBtn => ({ icon: <span />, label, group })
    const { container } = renderNav([noHref('Uno', 'G1'), noHref('Dos', 'G2')])

    expect(headings(container).map((h) => h.textContent)).toEqual(['G1', 'G2'])
    expect(aside(container).textContent).toContain('Uno')
    expect(aside(container).textContent).toContain('Dos')
  })
})
