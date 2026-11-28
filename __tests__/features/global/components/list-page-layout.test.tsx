/**
 * ListToolbar, ListPageLayout and ListFooter
 *
 * Covers:
 * - the toolbar DOM follows search -> filters -> active filters -> trailing -> primary action
 * - with a footer and little content, the footer is the last child of the layout
 * - ListFooter renders nothing with totalItems 0 and not loading, and the dash structure while loading
 * - with an empty list the banner and the toolbar are still there
 */

import { afterEach, describe, expect, it } from 'bun:test'

import { cleanup, render } from '@/__tests__/helpers/render-with-intl'
import { ListFooter } from '@/features/global/components/list-footer/list-footer'
import { ListPageLayout } from '@/features/global/components/list-page-layout/list-page-layout'
import { ListToolbar } from '@/features/global/components/list-toolbar/list-toolbar'

afterEach(() => {
  cleanup()
})

describe('ListToolbar', () => {
  it('keeps the order search, filters, active filters, trailing, primary action', () => {
    const { container } = render(
      <ListToolbar
        primaryAction={<button>primary</button>}
        trailing={<button>trailing</button>}
        activeFilters={<span>active</span>}
        filters={<button>filters</button>}
        search={<input aria-label="search" />}
      />,
    )
    const order = Array.from(container.querySelectorAll('input, button, span')).map(
      (el) => el.getAttribute('aria-label') ?? el.textContent,
    )
    expect(order).toEqual(['search', 'filters', 'active', 'trailing', 'primary'])
  })
})

describe('ListPageLayout', () => {
  it('puts the footer last, after the banner, toolbar and children', () => {
    const { getByTestId } = render(
      <ListPageLayout
        banner={<div>banner</div>}
        toolbar={<div>toolbar</div>}
        footer={<div data-testid="footer">footer</div>}
      >
        <div>content</div>
      </ListPageLayout>,
    )
    const root = getByTestId('footer').parentElement as HTMLElement
    expect(Array.from(root.children).map((c) => c.textContent)).toEqual(['banner', 'toolbar', 'content', 'footer'])
  })

  it('keeps the banner and the toolbar with an empty list', () => {
    const { getByText, queryByText } = render(
      <ListPageLayout
        banner={<div>banner</div>}
        toolbar={<div>toolbar</div>}
        footer={<ListFooter currentPage={1} pageSize={10} totalItems={0} isLoading={false} />}
      >
        <div>empty state</div>
      </ListPageLayout>,
    )
    expect(getByText('banner')).toBeTruthy()
    expect(getByText('toolbar')).toBeTruthy()
    expect(getByText('empty state')).toBeTruthy()
    expect(queryByText('Filas por página')).toBeNull()
  })
})

describe('ListFooter', () => {
  it('renders nothing with no items and not loading', () => {
    const { container } = render(<ListFooter currentPage={1} pageSize={10} totalItems={0} isLoading={false} />)
    expect(container.innerHTML).toBe('')
  })

  it('renders the structure with dashes while loading', () => {
    const { container } = render(<ListFooter currentPage={1} pageSize={10} totalItems={0} isLoading />)
    expect(container.textContent).toContain('—')
  })

  it('renders the pagination with items', () => {
    const { container } = render(<ListFooter currentPage={1} pageSize={10} totalItems={25} />)
    expect(container.textContent).toContain('25')
  })
})
