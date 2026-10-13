/**
 * Delete Store Service Tests — Storage Cleanup
 *
 * Unit tests for deleteStoreService with all external dependencies mocked.
 *
 * Tests cover:
 * - Service calls deleteStoreData and completes when store has no images
 * - Service completes when store has both coverImage and logoUrl (storage mocked)
 * - Service throws when store is not found (ownership check returns null)
 * - Service completes even when storage cleanup throws (non-blocking behavior)
 */

import { describe, it, expect, mock, beforeEach } from 'bun:test';

// Mock next/headers — required when any module imports from @/lib/supabase/server
mock.module('next/headers', () => ({
  cookies: async () => ({
    getAll: () => [],
    set: () => {},
  }),
}));

// Mock createClient so storage cleanup does not make real Supabase network calls
const mockStorageRemove = mock(async () => ({ error: null }));
mock.module('@/lib/supabase/server', () => ({
  createClient: async () => ({
    storage: {
      from: () => ({
        remove: mockStorageRemove,
      }),
    },
  }),
}));

// Mock data layer functions — service tests should not hit the DB
const mockGetOwnedStore = mock(async () => ({
  id: 'store-id-123',
  name: 'Test Store',
  subdomain: 'test-store',
  coverImage: null,
  logoUrl: null,
  ownerId: 'user-id-456',
}));
const mockDeleteStoreData = mock(async () => {});

mock.module('@/features/stores/data/get-owned-store-by-id.data', () => ({
  getOwnedStoreByIdData: mockGetOwnedStore,
}));

mock.module('@/features/stores/data/delete-store.data', () => ({
  deleteStoreData: mockDeleteStoreData,
}));

import { deleteStoreService } from '@/features/stores/services/delete-store.service';

beforeEach(() => {
  mockGetOwnedStore.mockClear();
  mockDeleteStoreData.mockClear();
  mockStorageRemove.mockClear();

  // Default: store exists with no images
  mockGetOwnedStore.mockImplementation(async () => ({
    id: 'store-id-123',
    name: 'Test Store',
    subdomain: 'test-store',
    coverImage: null,
    logoUrl: null,
    ownerId: 'user-id-456',
  }));
  mockDeleteStoreData.mockImplementation(async () => {});
  mockStorageRemove.mockImplementation(async () => ({ error: null }));
});

describe('deleteStoreService - Core Flow', () => {
  it('should delete store successfully when store has no images', async () => {
    await expect(deleteStoreService('store-id-123', 'user-id-456')).resolves.toMatchObject({ subdomain: 'test-store', name: 'Test Store' });

    expect(mockDeleteStoreData).toHaveBeenCalledTimes(1);
    expect(mockDeleteStoreData).toHaveBeenCalledWith('store-id-123');
  });

  it('should throw when store is not found or user does not own it', async () => {
    mockGetOwnedStore.mockImplementation(async () => null as unknown as { id: string; name: string; subdomain: string; coverImage: null; logoUrl: null; ownerId: string });

    await expect(deleteStoreService('store-id-123', 'wrong-user-id')).rejects.toThrow();

    // deleteStoreData must NOT be called when ownership check fails
    expect(mockDeleteStoreData).toHaveBeenCalledTimes(0);
  });
});

describe('deleteStoreService - Storage Cleanup', () => {
  it('should complete successfully when store has both coverImage and logoUrl', async () => {
    mockGetOwnedStore.mockImplementation(async () => ({
      id: 'store-id-123',
      name: 'Test Store',
      subdomain: 'test-store',
      coverImage: 'https://example.supabase.co/storage/v1/object/public/store-banners/store-abc/banner.webp',
      logoUrl: 'https://example.supabase.co/storage/v1/object/public/store-logos/store-abc/logo.webp',
      ownerId: 'user-id-456',
    } as any));

    await expect(deleteStoreService('store-id-123', 'user-id-456')).resolves.toMatchObject({ subdomain: 'test-store', name: 'Test Store' });

    expect(mockDeleteStoreData).toHaveBeenCalledTimes(1);
  });

  it('should still complete store deletion when storage cleanup returns an error', async () => {
    mockGetOwnedStore.mockImplementation(async () => ({
      id: 'store-id-123',
      name: 'Test Store',
      subdomain: 'test-store',
      coverImage: 'https://example.supabase.co/storage/v1/object/public/store-banners/store-abc/banner.webp',
      logoUrl: null,
      ownerId: 'user-id-456',
    } as any));
    // Simulate storage failure
    mockStorageRemove.mockImplementation(async () => ({ error: { message: 'Storage unavailable' } } as unknown as { error: null }));

    // Deletion must succeed even when storage cleanup reports an error
    await expect(deleteStoreService('store-id-123', 'user-id-456')).resolves.toMatchObject({ subdomain: 'test-store', name: 'Test Store' });

    expect(mockDeleteStoreData).toHaveBeenCalledTimes(1);
  });
});
