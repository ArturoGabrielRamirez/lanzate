/**
 * canManageMedia tests
 *
 * The upload and delete actions only checked the sign-in (and, for deleting, the user's own files),
 * so anyone signed in could write to or delete from any store folder. These tests cover the rule of
 * each upload type with a fake store lookup.
 */

import { describe, it, expect } from 'bun:test';

import type { StoreMembership } from '@/features/global/types/media-ownership.types';
import { canManageMedia } from '@/features/global/utils/media/can-manage-media';

const lookup = (membership: StoreMembership) => async () => membership;

const owner = lookup({ exists: true, isOwner: true, isMember: true });
const employee = lookup({ exists: true, isOwner: false, isMember: true });
const stranger = lookup({ exists: true, isOwner: false, isMember: false });
const noStore = lookup({ exists: false });

describe('canManageMedia', () => {
  describe('user files', () => {
    it('allows the files of the user themselves', async () => {
      expect(await canManageMedia('user-avatar', 'user-1', 'user-1', stranger)).toBe(true);
      expect(await canManageMedia('user-banner', 'user-1', 'user-1', stranger)).toBe(true);
    });

    it('denies the folder of another user', async () => {
      expect(await canManageMedia('user-avatar', 'user-2', 'user-1', owner)).toBe(false);
    });
  });

  describe('product files', () => {
    it('allows the owner and the employees of the store', async () => {
      expect(await canManageMedia('product-image', 'store-1', 'u', owner)).toBe(true);
      expect(await canManageMedia('product-image', 'store-1', 'u', employee)).toBe(true);
    });

    it('denies anyone outside the store', async () => {
      expect(await canManageMedia('product-image', 'store-1', 'u', stranger)).toBe(false);
    });

    it('denies a folder that is not a store', async () => {
      expect(await canManageMedia('product-image', 'nothing', 'u', noStore)).toBe(false);
    });
  });

  describe('logo and banner', () => {
    it('allows only the owner of the store', async () => {
      expect(await canManageMedia('store-logo', 'store-1', 'u', owner)).toBe(true);
      expect(await canManageMedia('store-banner', 'store-1', 'u', employee)).toBe(false);
      expect(await canManageMedia('store-logo', 'store-1', 'u', stranger)).toBe(false);
    });

    it('allows a folder that is not a store yet (store creation form)', async () => {
      expect(await canManageMedia('store-logo', 'uuid-before-store', 'u', noStore)).toBe(true);
      expect(await canManageMedia('store-banner', 'uuid-before-store', 'u', noStore)).toBe(true);
    });
  });

  describe('receipts (off-drawer expense photos, cash registers stage 18: folder = store id)', () => {
    it('allows the owner and the employees of the store', async () => {
      expect(await canManageMedia('receipt', 'store-1', 'u', owner)).toBe(true);
      expect(await canManageMedia('receipt', 'store-1', 'u', employee)).toBe(true);
    });

    it('denies anyone outside the store, a folder that is not a store and no folder', async () => {
      expect(await canManageMedia('receipt', 'store-1', 'u', stranger)).toBe(false);
      expect(await canManageMedia('receipt', 'nothing', 'u', noStore)).toBe(false);
      expect(await canManageMedia('receipt', null, 'u', owner)).toBe(false);
    });
  });

  describe('files that cannot be tied to the user', () => {
    it('only needs the sign-in for payment QR', async () => {
      expect(await canManageMedia('payment-qr', 'mercadopago', 'u', stranger)).toBe(true);
    });
  });

  it('denies when there is no folder to check', async () => {
    expect(await canManageMedia('product-image', null, 'u', owner)).toBe(false);
  });

  it('denies an unknown upload type', async () => {
    expect(await canManageMedia('unknown' as never, 'x', 'u', owner)).toBe(false);
  });
});
