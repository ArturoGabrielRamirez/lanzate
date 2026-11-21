/**
 * ProductFilters Tests
 *
 * The product list filters keep their state in the URL (nuqs), not in props. These tests cover:
 * 1. The search box starts with the `search` of the URL and writes what is typed back to it, after the debounce
 * 2. The filters button (the global FiltersDialog) shows how many filters are active, and nothing when there are none
 * 3. The clear button of the search box shows up only when there is text, and empties it
 *
 * It renders with the real Spanish messages and nuqs' testing adapter (see the render helper).
 * Replaces the old preservation and bug exploration property tests, which passed the filters as
 * props to a component that no longer takes them.
 */

import { describe, it, expect, afterEach, mock } from 'bun:test';

import { render, fireEvent, cleanup, waitFor } from '@/__tests__/helpers/render-with-intl';
import { DEBOUNCE_SEARCH } from '@/features/global/constants';
import { ProductFilters } from '@/features/products/components/product-filters';
import messages from '@/messages/es.json';

const filters = messages.products.filters;
const filtersDialog = messages.global.filtersDialog;

afterEach(() => {
  cleanup();
});

function getSearchInput(container: HTMLElement) {
  return container.querySelector(`input[placeholder="${filters.searchPlaceholder}"]`) as HTMLInputElement;
}

function getFiltersButton(container: HTMLElement) {
  return container.querySelector(`button[aria-label="${filtersDialog.buttonAria}"]`) as HTMLButtonElement;
}

describe('ProductFilters search', () => {
  it('starts with the search of the URL', () => {
    const { container } = render(<ProductFilters />, { nuqs: { searchParams: { search: 'coca' } } });

    expect(getSearchInput(container).value).toBe('coca');
  });

  it('writes what is typed to the URL once the debounce passes', async () => {
    const onUrlUpdate = mock((_event: { queryString: string }) => {});
    const { container } = render(<ProductFilters />, { nuqs: { onUrlUpdate } });

    fireEvent.change(getSearchInput(container), { target: { value: 'fernet' } });
    expect(onUrlUpdate).not.toHaveBeenCalled();

    await waitFor(() => expect(onUrlUpdate).toHaveBeenCalled(), { timeout: DEBOUNCE_SEARCH * 4 });
    expect(onUrlUpdate.mock.calls.at(-1)?.[0].queryString).toContain('search=fernet');
  });

  it('shows the clear button only when there is text, and empties the box with it', () => {
    const { container, queryByLabelText, getByLabelText } = render(<ProductFilters />, {
      nuqs: { searchParams: { search: 'coca' } },
    });

    fireEvent.click(getByLabelText(filters.searchClearAria));

    expect(getSearchInput(container).value).toBe('');
    expect(queryByLabelText(filters.searchClearAria)).toBeNull();
  });
});

describe('ProductFilters active filters count', () => {
  it('shows no count when every filter has its default value', () => {
    const { container } = render(<ProductFilters />);

    expect(getFiltersButton(container).textContent).not.toMatch(/\d/);
  });

  it('counts the search, the status and the sort that are not at their default', () => {
    const { container } = render(<ProductFilters />, {
      nuqs: { searchParams: { search: 'coca', status: 'ACTIVE', sort: 'price-asc' } },
    });

    expect(getFiltersButton(container).textContent).toContain('3');
  });

  it('counts only the filters that are set', () => {
    const { container } = render(<ProductFilters />, { nuqs: { searchParams: { status: 'DRAFT' } } });

    expect(getFiltersButton(container).textContent).toContain('1');
  });
});
