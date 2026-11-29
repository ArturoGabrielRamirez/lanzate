/**
 * ListPagination Tests
 *
 * The loading state has to look like the loaded paginator (same icon buttons at both ends, same
 * layout) with everything disabled and dashes in place of the counts, so a list's skeleton lines
 * up with the list that replaces it.
 */

import { describe, it, expect, afterEach } from 'bun:test';

import { render, screen, cleanup } from '@/__tests__/helpers/render-with-intl';
import { ListPagination } from '@/features/global/components/pagination/list-pagination';

afterEach(() => {
  cleanup();
});

describe('ListPagination', () => {
  it('while loading, shows dashes instead of the counts', () => {
    render(<ListPagination currentPage={1} pageSize={5} totalItems={0} isLoading />);

    expect(screen.getAllByText('—')).toHaveLength(3);
  });

  it('while loading, has the same controls as the loaded paginator, all disabled', () => {
    render(<ListPagination currentPage={1} pageSize={5} totalItems={0} isLoading />);

    const previous = screen.getByRole('button', { name: 'Anterior' }) as HTMLButtonElement;
    const next = screen.getByRole('button', { name: 'Siguiente' }) as HTMLButtonElement;
    const pageOne = screen.getByRole('button', { name: '1' }) as HTMLButtonElement;

    expect(previous.disabled).toBe(true);
    expect(next.disabled).toBe(true);
    expect(pageOne.disabled).toBe(true);
    expect(screen.getByRole('combobox').hasAttribute('disabled')).toBe(true);
  });

  it('while loading, has no border of its own: the list frame is the same as the loaded one', () => {
    const { container } = render(<ListPagination currentPage={1} pageSize={5} totalItems={0} isLoading />);

    expect((container.firstChild as HTMLElement).className).not.toContain('border-t');
  });

  it('loaded, shows the counts and enables the next page when there is one', () => {
    render(<ListPagination currentPage={1} pageSize={5} totalItems={12} />);

    expect(screen.queryByText('—')).toBeNull();
    expect((screen.getByRole('button', { name: 'Siguiente' }) as HTMLButtonElement).disabled).toBe(false);
    expect((screen.getByRole('button', { name: 'Anterior' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('shows a page size that is not an option, e.g. an old ?pageSize=5 link', () => {
    render(<ListPagination currentPage={1} pageSize={5} totalItems={12} />);

    expect(screen.getByRole('combobox').textContent).toContain('5');
  });
});
