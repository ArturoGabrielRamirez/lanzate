/**
 * decidePosDataSource Tests (spec 4.6)
 *
 * Where the POS takes its data from: the server when it answered well, the saved copy only when the request got NO
 * response and the copy is the same person's, nothing otherwise. A refusal (an answer with an error) never uses the copy.
 */

import { describe, expect, it } from 'bun:test';

import { decidePosDataSource } from '@/features/offline/utils/decide-pos-data-source';

const SNAPSHOT = { ownerId: 'user-1', savedAt: '2026-12-05T10:00:00.000Z' };

describe('decidePosDataSource', () => {
  it('ok: the server, even when there is a saved copy', () => {
    expect(decidePosDataSource({ answer: 'ok', snapshot: SNAPSHOT, currentOwnerId: 'user-1' })).toBe('server');
    expect(decidePosDataSource({ answer: 'ok', snapshot: null, currentOwnerId: null })).toBe('server');
  });

  it('no-response with a saved copy of the same person: the copy', () => {
    expect(decidePosDataSource({ answer: 'no-response', snapshot: SNAPSHOT, currentOwnerId: 'user-1' })).toBe('snapshot');
  });

  it('no-response with a copy of another person: empty', () => {
    expect(decidePosDataSource({ answer: 'no-response', snapshot: SNAPSHOT, currentOwnerId: 'user-2' })).toBe('empty');
  });

  it('no-response with no current person (no session): empty, never the copy', () => {
    expect(decidePosDataSource({ answer: 'no-response', snapshot: SNAPSHOT, currentOwnerId: null })).toBe('empty');
  });

  it('no-response with nothing saved: empty', () => {
    expect(decidePosDataSource({ answer: 'no-response', snapshot: null, currentOwnerId: 'user-1' })).toBe('empty');
  });

  it('refused NEVER falls back to the saved copy, whatever the copy and the owner', () => {
    expect(decidePosDataSource({ answer: 'refused', snapshot: SNAPSHOT, currentOwnerId: 'user-1' })).toBe('empty');
    expect(decidePosDataSource({ answer: 'refused', snapshot: null, currentOwnerId: 'user-1' })).toBe('empty');
    expect(decidePosDataSource({ answer: 'refused', snapshot: SNAPSHOT, currentOwnerId: null })).toBe('empty');
  });
});
