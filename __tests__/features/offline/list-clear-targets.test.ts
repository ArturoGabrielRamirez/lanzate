/**
 * listClearTargets Tests
 *
 * What the sign-out removes, as data: `lanzate_offline` always, `lanzate_pos` (the queue of sales) only without
 * `keepQueue`, and from `localStorage` only the keys that start with `pos:`.
 */

import { describe, expect, it } from 'bun:test';

import { OFFLINE_DB_NAME } from '@/features/offline/constants/offline.constants';
import { listClearTargets } from '@/features/offline/utils/list-clear-targets';
import { OFFLINE_QUEUE_DB_NAME } from '@/features/sales/constants/offline-queue';

const keys = ['pos:lastStore:u1', 'pos:branch:u1', 'theme', 'NEXT_LOCALE', 'xpos:nope', 'POS:upper', 'sb-proj-auth-token', 'pos:'];

describe('listClearTargets', () => {
  it('keepQueue: only lanzate_offline, never the queue of sales', () => {
    const targets = listClearTargets({ keepQueue: true, offlineDbName: OFFLINE_DB_NAME, localStorageKeys: keys });

    expect(targets.databases).toEqual([OFFLINE_DB_NAME]);
    expect(targets.databases).not.toContain(OFFLINE_QUEUE_DB_NAME);
    expect(OFFLINE_QUEUE_DB_NAME).toBe('lanzate_pos');
  });

  it('without keepQueue: both databases, offline first', () => {
    const targets = listClearTargets({ keepQueue: false, offlineDbName: OFFLINE_DB_NAME, localStorageKeys: keys });

    expect(targets.databases).toEqual([OFFLINE_DB_NAME, OFFLINE_QUEUE_DB_NAME]);
  });

  it('only the keys that start with pos: (exact case) are listed; the session cookie-like and others stay', () => {
    const targets = listClearTargets({ keepQueue: true, offlineDbName: OFFLINE_DB_NAME, localStorageKeys: keys });

    expect(targets.localStorageKeys).toEqual(['pos:lastStore:u1', 'pos:branch:u1', 'pos:']);
  });

  it('no keys: nothing to remove', () => {
    expect(listClearTargets({ keepQueue: true, offlineDbName: OFFLINE_DB_NAME, localStorageKeys: [] }).localStorageKeys).toEqual([]);
  });
});
