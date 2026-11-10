/**
 * assertBranchesOpen Tests
 *
 * The stock rows that a caller names itself must be open branches of the store: a branch of another
 * store, or a closed one, used to take the units.
 */

import { describe, it, expect } from 'bun:test';

import { PRODUCT_ERROR_MESSAGES } from '@/features/products/constants/messages';
import { assertBranchesOpen } from '@/features/products/utils/assert-branches-open';

const open = [
  { id: 'main', isMain: true },
  { id: 'norte', isMain: false },
];

describe('assertBranchesOpen', () => {
  it('accepts ids that are all open branches of the store', () => {
    expect(() => assertBranchesOpen(open, ['main', 'norte'])).not.toThrow();
  });

  it('accepts no ids at all', () => {
    expect(() => assertBranchesOpen(open, [])).not.toThrow();
  });

  it('refuses an id that is not an open branch of the store (closed, or from another store)', () => {
    expect(() => assertBranchesOpen(open, ['main', 'other-store-branch'])).toThrow(PRODUCT_ERROR_MESSAGES.BRANCH_NOT_FOUND);
  });

  it('refuses everything when the store has no open branch', () => {
    expect(() => assertBranchesOpen([], ['main'])).toThrow(PRODUCT_ERROR_MESSAGES.BRANCH_NOT_FOUND);
  });
});
