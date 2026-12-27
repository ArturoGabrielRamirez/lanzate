/**
 * useStorePageHeaderData Tests
 *
 * The header title and breadcrumb trail of a store sub-route come from the pathname. These tests
 * cover the expiry routes: the batches list keeps the "expiry" label, and the batch reports page
 * gets its own title and a trail that goes through the batches list.
 */

import { describe, expect, it } from 'bun:test';

import { render } from '@/__tests__/helpers/render-with-intl';
import { useStorePageHeaderData } from '@/features/stores/hooks/use-store-page-header-data';
import messages from '@/messages/es.json';

function HeaderProbe() {
  const data = useStorePageHeaderData('demo');
  return <pre data-testid="header">{JSON.stringify(data)}</pre>;
}

function readHeader(pathname: string) {
  const { getByTestId, unmount } = render(<HeaderProbe />, { pathname });
  const data = JSON.parse(getByTestId('header').textContent ?? 'null') as {
    title: string;
    breadcrumbs: { label: string; href?: string }[];
  };
  unmount();
  return data;
}

const header = messages.store.storePageHeader;

describe('useStorePageHeaderData - expiry routes', () => {
  it('uses the batch reports title and a trail through the batches list on products/expiry/reports', () => {
    const data = readHeader('/es/stores/demo/products/expiry/reports');

    expect(data.title).toBe('Reportes de lotes');
    expect(data.breadcrumbs.map((b) => b.label)).toEqual(['Tiendas', 'demo', header.products, header.expiry, 'Reportes de lotes']);
    expect(data.breadcrumbs[3].href).toBe('/es/stores/demo/products/expiry');
    expect(data.breadcrumbs[4].href).toBeUndefined();
  });

  it('keeps the expiry label on products/expiry', () => {
    const data = readHeader('/es/stores/demo/products/expiry');

    expect(data.title).toBe(header.expiry);
    expect(data.breadcrumbs.at(-1)?.label).toBe(header.expiry);
    expect(data.breadcrumbs.at(-1)?.href).toBeUndefined();
  });
});
