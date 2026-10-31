/**
 * Background removal progress tests
 *
 * advanceBackgroundRemovalProgress folds the `progress(key, current, total)` reports of
 * @imgly/background-removal into one percentage and a stage:
 * - fetch:<resource> (bytes) when the model has to be downloaded, the first time
 * - compute:decode|inference|mask|encode (steps 0 to 4) while it processes
 */

import { describe, it, expect } from 'bun:test';

import { BG_REMOVAL_DOWNLOAD_SHARE } from '@/features/global/constants/media.constants';
import type { BackgroundRemovalProgressState } from '@/features/global/types/background-removal-progress.types';
import {
  advanceBackgroundRemovalProgress,
  INITIAL_BACKGROUND_REMOVAL_PROGRESS,
} from '@/features/global/utils/media/background-removal-progress';

function run(
  reports: Array<[string, number, number]>,
  from: BackgroundRemovalProgressState = INITIAL_BACKGROUND_REMOVAL_PROGRESS,
) {
  return reports.reduce(
    (state, [key, current, total]) => advanceBackgroundRemovalProgress(state, key, current, total),
    from,
  );
}

describe('advanceBackgroundRemovalProgress – model already cached', () => {
  it('starts at 0 and in the idle stage', () => {
    expect(INITIAL_BACKGROUND_REMOVAL_PROGRESS).toEqual({ downloads: {}, percent: 0, stage: 'idle' });
  });

  it('uses the whole bar for processing when nothing was downloaded', () => {
    const decoded = run([['compute:decode', 0, 4]]);
    const inferring = run([['compute:inference', 1, 4]], decoded);
    const masked = run([['compute:mask', 2, 4]], inferring);
    const done = run([['compute:encode', 4, 4]], masked);

    expect(decoded.percent).toBe(0);
    expect(inferring.percent).toBe(30);
    expect(masked.percent).toBe(90);
    expect(done.percent).toBe(100);
    expect([decoded, inferring, masked, done].every((state) => state.stage === 'processing')).toBe(true);
  });
});

describe('advanceBackgroundRemovalProgress – first time, with the download', () => {
  it('gives the download the first part of the bar, as a share of the bytes of all the files', () => {
    const state = run([
      ['fetch:/models/isnet', 25, 100],
      ['fetch:/wasm/ort', 25, 100],
    ]);

    // 50 of 200 bytes = 25 % of the download share
    expect(state.percent).toBe(Math.round(0.25 * BG_REMOVAL_DOWNLOAD_SHARE));
    expect(state.stage).toBe('downloading');
  });

  it('reaches the end of the download share when everything is downloaded', () => {
    const state = run([
      ['fetch:/models/isnet', 100, 100],
      ['fetch:/wasm/ort', 40, 40],
    ]);

    expect(state.percent).toBe(BG_REMOVAL_DOWNLOAD_SHARE);
  });

  it('is already "processing" once every reported file is complete, before the first compute step', () => {
    // Loading the model into memory takes a while even when it comes from the cache
    const state = run([
      ['fetch:/models/isnet', 100, 100],
      ['fetch:/wasm/ort', 40, 40],
    ]);

    expect(state.stage).toBe('processing');
  });

  it('goes back to "downloading" if a new file is reported after the others were complete', () => {
    const complete = run([['fetch:/models/isnet', 100, 100]]);
    const next = run([['fetch:/wasm/ort', 10, 400]], complete);

    expect(complete.stage).toBe('processing');
    expect(next.stage).toBe('downloading');
  });

  it('then processes in the rest of the bar and ends at 100', () => {
    const downloaded = run([['fetch:/models/isnet', 100, 100]]);
    const decoded = run([['compute:decode', 0, 4]], downloaded);
    const inferring = run([['compute:inference', 1, 4]], decoded);
    const done = run([['compute:encode', 4, 4]], inferring);

    expect(decoded.percent).toBe(BG_REMOVAL_DOWNLOAD_SHARE);
    expect(inferring.percent).toBeGreaterThan(decoded.percent);
    expect(done.percent).toBe(100);
    expect(decoded.stage).toBe('processing');
  });

  it('never goes back when a new file raises the expected total', () => {
    const first = run([['fetch:/models/isnet', 100, 100]]);
    // A second, big file is reported: the share downloaded would drop to 100 / 1100
    const second = run([['fetch:/wasm/ort', 0, 1000]], first);

    expect(second.percent).toBe(first.percent);
  });
});

describe('advanceBackgroundRemovalProgress – other reports', () => {
  it('ignores keys it does not know', () => {
    const state = run([['compute:inference', 1, 4]]);

    expect(advanceBackgroundRemovalProgress(state, 'something:else', 5, 10)).toBe(state);
  });

  it('does not change the state it received', () => {
    const before = run([['fetch:/models/isnet', 10, 100]]);
    const snapshot = JSON.parse(JSON.stringify(before));

    advanceBackgroundRemovalProgress(before, 'fetch:/models/isnet', 90, 100);

    expect(before).toEqual(snapshot);
  });

  it('handles a fetch that reports no size without dividing by zero', () => {
    const state = run([['fetch:/models/isnet', 0, 0]]);

    expect(state.percent).toBe(0);
    expect(Number.isNaN(state.percent)).toBe(false);
  });

  it('reads steps of any other total as a plain fraction', () => {
    const state = run([['compute:custom', 1, 2]]);

    expect(state.percent).toBe(50);
  });
});
