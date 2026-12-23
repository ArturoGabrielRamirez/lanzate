/**
 * isSnapshotUsable / selectSnapshotsToDelete Tests
 *
 * A saved record is read only by its owner and only with the schema this code understands; at sign-in of `ownerId`
 * everything that belongs to someone else is deleted and what is theirs stays.
 */

import { describe, expect, it } from 'bun:test';

import { isSnapshotUsable } from '@/features/offline/utils/is-snapshot-usable';
import { selectSnapshotsToDelete } from '@/features/offline/utils/select-snapshots-to-delete';

describe('isSnapshotUsable', () => {
  it('same owner and same schema: usable', () => {
    expect(isSnapshotUsable({ ownerId: 'u1', schema: 1 }, 'u1', 1)).toBe(true);
  });

  it('another owner: not usable', () => {
    expect(isSnapshotUsable({ ownerId: 'u1', schema: 1 }, 'u2', 1)).toBe(false);
  });

  it('another schema (older or newer): not usable', () => {
    expect(isSnapshotUsable({ ownerId: 'u1', schema: 0 }, 'u1', 1)).toBe(false);
    expect(isSnapshotUsable({ ownerId: 'u1', schema: 2 }, 'u1', 1)).toBe(false);
  });

  it('no record, or nobody signed in (null or empty owner): not usable', () => {
    expect(isSnapshotUsable(null, 'u1', 1)).toBe(false);
    expect(isSnapshotUsable(undefined, 'u1', 1)).toBe(false);
    expect(isSnapshotUsable({ ownerId: 'u1', schema: 1 }, null, 1)).toBe(false);
    expect(isSnapshotUsable({ ownerId: '', schema: 1 }, '', 1)).toBe(false);
  });
});

describe('selectSnapshotsToDelete', () => {
  it('keeps the own records and selects the ones of other owners, in order', () => {
    const records = [
      { ownerId: 'u1', key: 'a' },
      { ownerId: 'u2', key: 'b' },
      { ownerId: 'u1', key: 'c' },
      { ownerId: 'u3', key: 'd' },
    ];

    expect(selectSnapshotsToDelete(records, 'u1').map((record) => record.key)).toEqual(['b', 'd']);
  });

  it('nothing of another owner: nothing selected; empty list: empty', () => {
    expect(selectSnapshotsToDelete([{ ownerId: 'u1' }], 'u1')).toEqual([]);
    expect(selectSnapshotsToDelete([], 'u1')).toEqual([]);
  });

  it('everything of another owner: all selected, and the input is not mutated', () => {
    const records = [{ ownerId: 'u2' }, { ownerId: 'u3' }];

    expect(selectSnapshotsToDelete(records, 'u1')).toHaveLength(2);
    expect(records).toHaveLength(2);
  });
});
