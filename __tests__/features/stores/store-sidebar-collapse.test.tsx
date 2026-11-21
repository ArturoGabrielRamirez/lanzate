/**
 * Store sidebar collapse (StoreSidebarLayout + StoreSideNav)
 *
 * Verifies the icon-rail collapse of the store admin sidebar:
 * - the initial state comes from the server (cookie) and is rendered as-is
 * - the toggle button flips the state, its ARIA attributes and the grid width
 * - the choice is persisted in the `store_sidebar_collapsed` cookie
 * - Ctrl/⌘+B toggles too, except while a modal is open
 * - rows are NOT remounted on toggle (the label fade needs the same element)
 *   and keep their label in the DOM so links keep their accessible name
 */

import { act, fireEvent, render, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'

import {
  SECTION_SIDEBAR_COLLAPSED_WIDTH_CLASSNAME,
  SECTION_SIDEBAR_EXPANDED_WIDTH_CLASSNAME,
} from '@/features/global/constants/section-layout.constants'
import { modalDepth } from '@/features/global/stores/modal-depth'
import { StoreSideNav } from '@/features/stores/components/store-side-nav'
import { StoreSidebarLayout } from '@/features/stores/components/store-sidebar-layout'
import {
  STORE_SIDEBAR_COOKIE_NAME,
  STORE_SIDEBAR_ID,
} from '@/features/stores/constants/store-sidebar.constants'
import { useStoreSidebar } from '@/features/stores/hooks/use-store-sidebar'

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

// ── Framework mocks ──────────────────────────────────────────────────────────
mock.module('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}))

mock.module('@/i18n/navigation', () => ({
  Link: ({ children, href, id }: { children: React.ReactNode; href: string; id?: string }) => (
    <a href={href} id={id}>{children}</a>
  ),
  usePathname: () => '/stores/mystore/operations',
  useRouter: () => ({ back: mock(), push: mock() }),
}))

mock.module('@/features/shadcn/components/ui/tooltip', () => ({
  TooltipProvider: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  Tooltip: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  TooltipTrigger: ({ children }: { children: React.ReactNode }) => <>{children}</>,
  TooltipContent: () => null,
}))

function renderSidebar(initialCollapsed: boolean) {
  return render(
    <StoreSidebarLayout initialCollapsed={initialCollapsed}>
      <StoreSideNav subdomain="mystore" />
      <div data-testid="content" />
    </StoreSidebarLayout>,
  )
}

const getAside = (container: HTMLElement) =>
  container.querySelector(`#${STORE_SIDEBAR_ID}`) as HTMLElement
const getToggle = (container: HTMLElement) =>
  container.querySelector(`button[aria-controls="${STORE_SIDEBAR_ID}"]`) as HTMLButtonElement
// The grid is the element wrapping the aside (ContainerInner).
const getGrid = (container: HTMLElement) => getAside(container).parentElement as HTMLElement
const hasAllClasses = (el: HTMLElement, classNames: string) =>
  classNames.split(' ').every((c) => el.classList.contains(c))

function clearCookie() {
  document.cookie = `${STORE_SIDEBAR_COOKIE_NAME}=; path=/; max-age=0`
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

describe('StoreSidebarLayout — collapse to icon rail', () => {
  /** Expanded by default: full-width column and a "collapse" toggle. */
  it('renders expanded when the cookie says so', () => {
    const { container } = renderSidebar(false)

    expect(getAside(container).getAttribute('data-collapsed')).toBe('false')
    expect(getToggle(container).getAttribute('aria-expanded')).toBe('true')
    expect(getToggle(container).getAttribute('aria-label')).toBe('collapse')
    expect(hasAllClasses(getGrid(container), SECTION_SIDEBAR_EXPANDED_WIDTH_CLASSNAME)).toBe(true)
  })

  /** The server-read state is used on the first render (no expanded flash). */
  it('renders collapsed from the first render when initialCollapsed is true', () => {
    const { container } = renderSidebar(true)

    expect(getAside(container).getAttribute('data-collapsed')).toBe('true')
    expect(getToggle(container).getAttribute('aria-expanded')).toBe('false')
    expect(getToggle(container).getAttribute('aria-label')).toBe('expand')
    expect(hasAllClasses(getGrid(container), SECTION_SIDEBAR_COLLAPSED_WIDTH_CLASSNAME)).toBe(true)
  })

  /** Clicking the toggle collapses the column and persists the choice. */
  it('toggles the state, the grid width and the cookie on click', () => {
    const { container } = renderSidebar(false)

    fireEvent.click(getToggle(container))

    expect(getAside(container).getAttribute('data-collapsed')).toBe('true')
    expect(hasAllClasses(getGrid(container), SECTION_SIDEBAR_COLLAPSED_WIDTH_CLASSNAME)).toBe(true)
    expect(document.cookie).toContain(`${STORE_SIDEBAR_COOKIE_NAME}=true`)

    fireEvent.click(getToggle(container))

    expect(getAside(container).getAttribute('data-collapsed')).toBe('false')
    expect(document.cookie).toContain(`${STORE_SIDEBAR_COOKIE_NAME}=false`)
  })

  /** Rows survive the toggle (same DOM node) and keep their visible label text. */
  it('keeps the same row elements and their labels across a toggle', () => {
    const { container } = renderSidebar(false)
    const linkBefore = getAside(container).querySelector('a[href$="/operations/branches"]')
    expect(linkBefore).toBeTruthy()

    fireEvent.click(getToggle(container))

    const linkAfter = getAside(container).querySelector('a[href$="/operations/branches"]')
    expect(linkAfter).toBe(linkBefore)
    expect(linkAfter?.textContent).toContain('branches')
  })

  /** The sheet's tag bar names the current section; the toggle sits in that bar. */
  it('shows the section name and the toggle in the sheet header', () => {
    const { container } = renderSidebar(false)
    const toggle = getToggle(container)
    const headerBar = toggle.closest('.justify-between') as HTMLElement

    expect(headerBar).toBeTruthy()
    expect(headerBar.textContent).toContain('operations')
  })

  /** The toggle advertises its hotkey to assistive tech. */
  it('exposes the Ctrl/⌘+B hotkey on the toggle', () => {
    const { container } = renderSidebar(false)
    expect(getToggle(container).getAttribute('aria-keyshortcuts')).toBe('Control+B Meta+B')
  })

  /** Ctrl/⌘+B toggles, but not while a modal is open. */
  it('toggles with mod+b unless a modal is open', () => {
    const { container } = renderSidebar(false)

    act(() => fireKey('mod+b'))
    expect(getAside(container).getAttribute('data-collapsed')).toBe('true')

    modalDepth.push()
    act(() => fireKey('mod+b'))
    expect(getAside(container).getAttribute('data-collapsed')).toBe('true')
  })

  /** The hook is only valid inside the layout. */
  it('useStoreSidebar throws outside StoreSidebarLayout', () => {
    expect(() => renderHook(() => useStoreSidebar())).toThrow()
  })
})
