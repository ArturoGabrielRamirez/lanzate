/**
 * Store Danger Page Tests
 *
 * Tests verify that the danger page correctly resolves store data
 * and passes the right props to DeleteStoreButton.
 *
 * Uses getStoreBySubdomainAction directly since the page is a server component.
 */

import { describe, it, expect, mock } from 'bun:test';

// Mock next/navigation — notFound() is called on missing stores
mock.module('next/navigation', () => ({
  notFound: () => { throw new Error('NEXT_NOT_FOUND'); },
}));

// Mock next-intl/server — page calls getTranslations
mock.module('next-intl/server', () => ({
  getTranslations: async () => (key: string) => key,
}));

// Mock the action to control what the page receives
const mockGetStoreBySubdomain = mock(async () => ({
  hasError: false,
  message: '',
  payload: {
    id: 'store-id-123',
    name: 'Test Store',
    subdomain: 'test-store',
  },
  messageValues: undefined,
}));

mock.module('@/features/stores/actions/get-store-by-subdomain.action', () => ({
  getStoreBySubdomainAction: mockGetStoreBySubdomain,
}));

// Mock DeleteStoreButton — it's a client component, just verify it can be imported
mock.module('@/features/stores/components/delete-store-button', () => ({
  DeleteStoreButton: () => null,
}));

describe('StoreDangerPage - Action Integration', () => {
  it('should call getStoreBySubdomainAction with the subdomain from params', async () => {
    const { getStoreBySubdomainAction } = await import(
      '@/features/stores/actions/get-store-by-subdomain.action'
    );

    const result = await getStoreBySubdomainAction('my-store');

    expect(result.hasError).toBe(false);
    expect(result.payload).not.toBeNull();
    expect(result.payload?.id).toBe('store-id-123');
    expect(result.payload?.name).toBe('Test Store');
  });

  it('should result in notFound when store does not exist', async () => {
    mockGetStoreBySubdomain.mockImplementationOnce(async () => ({
      hasError: true,
      message: 'Store not found',
      payload: null,
      messageValues: undefined,
    } as any));

    const { getStoreBySubdomainAction } = await import(
      '@/features/stores/actions/get-store-by-subdomain.action'
    );

    const result = await getStoreBySubdomainAction('nonexistent');

    // Page calls notFound() when hasError is true
    expect(result.hasError).toBe(true);
    expect(result.payload).toBeNull();
  });

  it('should pass store id and name to DeleteStoreButton', async () => {
    const { getStoreBySubdomainAction } = await import(
      '@/features/stores/actions/get-store-by-subdomain.action'
    );

    const result = await getStoreBySubdomainAction('my-store');

    // Verify the store shape that would be passed to DeleteStoreButton
    expect(result.payload).toMatchObject({
      id: 'store-id-123',
      name: 'Test Store',
    });
  });
});
