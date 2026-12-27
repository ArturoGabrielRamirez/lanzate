/**
 * isStoreAccessRefusal / isNotAuthenticated Tests
 *
 * The preload clears the data of a store only for an explicit refusal of access (the four store messages of
 * `requireStoreAccessForAction`), and stops without clearing for "no session" (the three NOT_AUTHENTICATED messages
 * the actions use). Any other message, or an answer without error, is neither. The tests use the constants, so
 * renaming a text does not break them; a NEW refusal message that is not in the lists fails here on purpose.
 */

import { describe, expect, it } from 'bun:test';

import { AUTH_ERROR_MESSAGES } from '@/features/auth/constants/messages';
import { isNotAuthenticated, isStoreAccessRefusal } from '@/features/offline/utils/is-access-refusal';
import { ORDER_ERROR_MESSAGES, SALE_ERROR_MESSAGES } from '@/features/sales/constants/messages';
import { STORE_ERROR_MESSAGES } from '@/features/stores/constants/messages';

const error = (message: string) => ({ hasError: true, message });

describe('isStoreAccessRefusal', () => {
  it.each([
    ['NOT_FOUND', STORE_ERROR_MESSAGES.NOT_FOUND],
    ['DISABLED', STORE_ERROR_MESSAGES.DISABLED],
    ['NO_PERMISSION', STORE_ERROR_MESSAGES.NO_PERMISSION],
    ['CLOSED', STORE_ERROR_MESSAGES.CLOSED],
  ])('%s is a refusal of access', (_name, message) => {
    expect(isStoreAccessRefusal(error(message))).toBe(true);
  });

  it('the same text without hasError is not a refusal (a successful answer that carries a message)', () => {
    expect(isStoreAccessRefusal({ hasError: false, message: STORE_ERROR_MESSAGES.CLOSED })).toBe(false);
  });

  it('a message that is not a refusal (500, timeout, lock wait, foreign text) is not', () => {
    for (const message of ['errors.generic', 'Internal Server Error', 'canceling statement due to lock timeout', '', 'errors.store.noPermissionAtAll']) {
      expect(isStoreAccessRefusal(error(message))).toBe(false);
    }
  });

  it('the not-authenticated messages are not store refusals (they are another case)', () => {
    for (const message of [AUTH_ERROR_MESSAGES.NOT_AUTHENTICATED, ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED, SALE_ERROR_MESSAGES.NOT_AUTHENTICATED]) {
      expect(isStoreAccessRefusal(error(message))).toBe(false);
    }
  });
});

describe('isNotAuthenticated', () => {
  it.each([
    ['AUTH', AUTH_ERROR_MESSAGES.NOT_AUTHENTICATED],
    ['ORDER', ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED],
    ['SALE', SALE_ERROR_MESSAGES.NOT_AUTHENTICATED],
  ])('%s NOT_AUTHENTICATED says there is no session', (_name, message) => {
    expect(isNotAuthenticated(error(message))).toBe(true);
  });

  it('without hasError it is not', () => {
    expect(isNotAuthenticated({ hasError: false, message: AUTH_ERROR_MESSAGES.NOT_AUTHENTICATED })).toBe(false);
  });

  it('a foreign message and the four store refusals are not', () => {
    for (const message of ['errors.generic', '', STORE_ERROR_MESSAGES.NOT_FOUND, STORE_ERROR_MESSAGES.DISABLED, STORE_ERROR_MESSAGES.NO_PERMISSION, STORE_ERROR_MESSAGES.CLOSED]) {
      expect(isNotAuthenticated(error(message))).toBe(false);
    }
  });

  it('the three constants are three different texts (a merge of two would hide a case)', () => {
    expect(new Set([AUTH_ERROR_MESSAGES.NOT_AUTHENTICATED, ORDER_ERROR_MESSAGES.NOT_AUTHENTICATED, SALE_ERROR_MESSAGES.NOT_AUTHENTICATED]).size).toBe(3);
  });
});
