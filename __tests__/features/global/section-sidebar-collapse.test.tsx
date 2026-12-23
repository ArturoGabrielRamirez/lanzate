/**
 * Section sidebar collapse (SectionSidebarLayout + SectionSideNav, through the
 * store and profile adapters)
 *
 * Verifies the icon-rail collapse shared by the store admin and the profile:
 * - the initial state comes from the server (cookie) and is rendered as-is
 * - the toggle button flips the state, its ARIA attributes and the grid width
 * - the choice is persisted in the shared sidebar cookie
 * - Ctrl/⌘+B toggles too, except while a modal is open
 * - rows are NOT remounted on toggle (the label fade needs the same element)
 *   and keep their label in the DOM so links keep their accessible name
 * - the profile sidebar is the same sheet: tag, toggle, disabled "Feedback" row
 * - the top nav's seam mark follows the same width as the grid
 */

import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'

import { act, fireEvent, render, renderHook } from '@/__tests__/helpers/render-with-intl'
import { SectionSidebarLayout } from '@/features/global/components/section-sidebar-layout/section-sidebar-layout'
import {
  SECTION_SIDEBAR_COLLAPSED_WIDTH_CLASSNAME,
  SECTION_SIDEBAR_COOKIE_NAME,
  SECTION_SIDEBAR_EXPANDED_WIDTH_CLASSNAME,
  SECTION_SIDEBAR_ID,
} from '@/features/global/constants/section-layout.constants'
import { useSectionSidebar } from '@/features/global/hooks/use-section-sidebar'
import { modalDepth } from '@/features/global/stores/modal-depth'
import { ProfileSideNav } from '@/features/profile/components/profile-side-nav'
import { ProfileTopNav } from '@/features/profile/components/profile-top-nav'
import { StoreSideNav } from '@/features/stores/components/store-side-nav'

// ── Hotkey registry mock ─────────────────────────────────────────────────────
const mockHotkeys: Record<string, ((e: { preventDefault: () => void }) => void)[]> = {}
mock.module('react-hotkeys-hook', () => ({
  useHotkeys: (keys: string, callback: (e: { preventDefault: () => void }) => void) => {
    // Re-registered on every render: keep only the latest callback per key.
    mockHotkeys[keys] = [callback]
  },
}))

const fireKey = (key: string) =>
  mockHotkeys[key]?.forEach((cb) => cb({ preventDefault: () => {} }))

// Radix tooltips need a provider and portals; the rows' tooltip is not under test.
mock.module('@/features/global/components/tooltip/tooltip', () => ({
  TooltipProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  Tooltip: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  TooltipTrigger: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  TooltipContent: () => null,
}))

function renderStoreSidebar(initialCollapsed: boolean) {
  return render(
    <SectionSidebarLayout initialCollapsed={initialCollapsed}>
      <StoreSideNav subdomain="mystore" />
      <div data-testid="content" />
    </SectionSidebarLayout>,
    { pathname: '/es/stores/mystore/operations' },
  )
}

function renderProfileSidebar(initialCollapsed: boolean) {
  return render(
    <SectionSidebarLayout initialCollapsed={initialCollapsed} header={<ProfileTopNav />}>
      <ProfileSideNav />
      <div data-testid="content" />
    </SectionSidebarLayout>,
    { pathname: '/es/profile/account' },
  )
}

const getAside = (container: HTMLElement) =>
  container.querySelector(`#${SECTION_SIDEBAR_ID}`) as HTMLElement
const getToggle = (container: HTMLElement) =>
  container.querySelector(`button[aria-controls="${SECTION_SIDEBAR_ID}"]`) as HTMLButtonElement
// The grid is the element wrapping the aside (ContainerInner).
const getGrid = (container: HTMLElement) => getAside(container).parentElement as HTMLElement
const hasAllClasses = (el: HTMLElement, classNames: string) =>
  classNames.split(' ').every((c) => el.classList.contains(c))

function clearCookie() {
  document.cookie = `${SECTION_SIDEBAR_COOKIE_NAME}=; path=/; max-age=0`
}

beforeEach(() => {
  while (modalDepth.get() > 0) modalDepth.pop()
  for (const key in mockHotkeys) delete mockHotkeys[key]
  clearCookie()
})

afterEach(() => {
  clearCookie()
  document.body.innerHTML = ''
})

describe('SectionSidebarLayout — collapse to icon rail (store)', () => {
  /** Expanded by default: full-width column and a "collapse" toggle. */
  it('renders expanded when the cookie says so', () => {
    const { container } = renderStoreSidebar(false)

    expect(getAside(container).getAttribute('data-collapsed')).toBe('false')
    expect(getToggle(container).getAttribute('aria-expanded')).toBe('true')
    expect(getToggle(container).getAttribute('aria-label')).toBe('Contraer menú')
    expect(hasAllClasses(getGrid(container), SECTION_SIDEBAR_EXPANDED_WIDTH_CLASSNAME)).toBe(true)
  })

  /** The server-read state is used on the first render (no expanded flash). */
  it('renders collapsed from the first render when initialCollapsed is true', () => {
    const { container } = renderStoreSidebar(true)

    expect(getAside(container).getAttribute('data-collapsed')).toBe('true')
    expect(getToggle(container).getAttribute('aria-expanded')).toBe('false')
    expect(getToggle(container).getAttribute('aria-label')).toBe('Expandir menú')
    expect(hasAllClasses(getGrid(container), SECTION_SIDEBAR_COLLAPSED_WIDTH_CLASSNAME)).toBe(true)
  })

  /** Clicking the toggle collapses the column and persists the choice. */
  it('toggles the state, the grid width and the cookie on click', () => {
    const { container } = renderStoreSidebar(false)

    fireEvent.click(getToggle(container))

    expect(getAside(container).getAttribute('data-collapsed')).toBe('true')
    expect(hasAllClasses(getGrid(container), SECTION_SIDEBAR_COLLAPSED_WIDTH_CLASSNAME)).toBe(true)
    expect(document.cookie).toContain(`${SECTION_SIDEBAR_COOKIE_NAME}=true`)

    fireEvent.click(getToggle(container))

    expect(getAside(container).getAttribute('data-collapsed')).toBe('false')
    expect(document.cookie).toContain(`${SECTION_SIDEBAR_COOKIE_NAME}=false`)
  })

  /** Rows survive the toggle (same DOM node) and keep their visible label text. */
  it('keeps the same row elements and their labels across a toggle', () => {
    const { container } = renderStoreSidebar(false)
    const linkBefore = getAside(container).querySelector('a[href$="/operations/branches"]')
    expect(linkBefore).toBeTruthy()

    fireEvent.click(getToggle(container))

    const linkAfter = getAside(container).querySelector('a[href$="/operations/branches"]')
    expect(linkAfter).toBe(linkBefore)
    expect(linkAfter?.textContent).toContain('Sucursales')
  })

  /** The sheet's tag bar names the current section; the toggle sits in that bar. */
  it('shows the section name and the toggle in the sheet header', () => {
    const { container } = renderStoreSidebar(false)
    const headerBar = getToggle(container).closest('.justify-between') as HTMLElement

    expect(headerBar).toBeTruthy()
    expect(headerBar.textContent).toContain('Operaciones')
  })

  /** The toggle advertises its hotkey to assistive tech. */
  it('exposes the Ctrl/⌘+B hotkey on the toggle', () => {
    const { container } = renderStoreSidebar(false)
    expect(getToggle(container).getAttribute('aria-keyshortcuts')).toBe('Control+B Meta+B')
  })

  /** Ctrl/⌘+B toggles, but not while a modal is open. */
  it('toggles with mod+b unless a modal is open', () => {
    const { container } = renderStoreSidebar(false)

    act(() => fireKey('mod+b'))
    expect(getAside(container).getAttribute('data-collapsed')).toBe('true')

    modalDepth.push()
    act(() => fireKey('mod+b'))
    expect(getAside(container).getAttribute('data-collapsed')).toBe('true')
  })

  /** The hook is only valid inside the layout. */
  it('useSectionSidebar throws outside SectionSidebarLayout', () => {
    expect(() => renderHook(() => useSectionSidebar())).toThrow()
  })
})

describe('SectionSidebarLayout — profile', () => {
  /** Same sheet as the store: section name in the tag bar, collapse toggle next to it. */
  it('renders the profile sidebar as a collapsible sheet', () => {
    const { container } = renderProfileSidebar(false)
    const headerBar = getToggle(container).closest('.justify-between') as HTMLElement

    expect(headerBar.textContent).toContain('Mi perfil')
    expect(getAside(container).querySelector('a[href$="/profile/account"]')?.textContent).toContain('Mi cuenta')

    fireEvent.click(getToggle(container))
    expect(getAside(container).getAttribute('data-collapsed')).toBe('true')
    expect(hasAllClasses(getGrid(container), SECTION_SIDEBAR_COLLAPSED_WIDTH_CLASSNAME)).toBe(true)
  })

  /** "Feedback" is not built yet: a disabled row, not a link and not clickable. */
  it('renders the disabled row without a link', () => {
    const { getByText } = renderProfileSidebar(false)
    const feedback = getByText('Feedback').closest('[aria-disabled="true"]')

    expect(feedback).toBeTruthy()
    expect(feedback?.closest('a')).toBeNull()
  })

  /** The tabs' seam mark reads the same width class as the grid, in both states. */
  it('moves the top nav seam mark with the sidebar width', () => {
    const { container } = renderProfileSidebar(true)
    const seamHolder = container.querySelector('[data-corner-mark="seam"]')?.parentElement as HTMLElement

    expect(hasAllClasses(seamHolder, SECTION_SIDEBAR_COLLAPSED_WIDTH_CLASSNAME)).toBe(true)

    act(() => fireKey('mod+b'))
    expect(hasAllClasses(seamHolder, SECTION_SIDEBAR_EXPANDED_WIDTH_CLASSNAME)).toBe(true)
  })
})
