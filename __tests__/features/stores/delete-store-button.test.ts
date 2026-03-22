/**
 * DeleteStoreButton Confirmation Logic Tests
 *
 * Tests the confirm-by-name behavior of the DeleteStoreButton component.
 * These tests verify the logic that controls whether the delete button is enabled,
 * without rendering the component (avoids complex React/jsdom setup for unit tests).
 *
 * Tests cover:
 * - Confirm button is disabled when confirmText is empty
 * - Confirm button is disabled when confirmText does not match store name
 * - Confirm button is enabled when confirmText matches store name exactly
 * - Case sensitivity: partial or differently-cased names do not match
 */

import { describe, it, expect } from 'bun:test';

/**
 * Mirrors the isConfirmed logic from DeleteStoreButton.
 * If the logic changes in the component, this must be updated too.
 */
function isConfirmed(confirmText: string, storeName: string): boolean {
  return confirmText === storeName;
}

describe('DeleteStoreButton - Confirmation Logic', () => {
  it('should be disabled (not confirmed) when confirmText is empty', () => {
    expect(isConfirmed('', 'My Store')).toBe(false);
  });

  it('should be disabled when confirmText does not match the store name', () => {
    expect(isConfirmed('My Stor', 'My Store')).toBe(false);
    expect(isConfirmed('my store', 'My Store')).toBe(false);
    expect(isConfirmed('MY STORE', 'My Store')).toBe(false);
    expect(isConfirmed('Different Name', 'My Store')).toBe(false);
  });

  it('should be enabled when confirmText matches the store name exactly', () => {
    expect(isConfirmed('My Store', 'My Store')).toBe(true);
    expect(isConfirmed('tienda-abc', 'tienda-abc')).toBe(true);
    expect(isConfirmed('UPPER CASE STORE', 'UPPER CASE STORE')).toBe(true);
  });

  it('should be case-sensitive — only an exact match enables the button', () => {
    // Extra characters or missing characters must not match
    expect(isConfirmed('My Store ', 'My Store')).toBe(false);
    expect(isConfirmed(' My Store', 'My Store')).toBe(false);
    expect(isConfirmed('My Store!', 'My Store')).toBe(false);
  });
});
