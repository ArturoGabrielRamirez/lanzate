import {
  BG_REMOVAL_COMPUTE_STEPS,
  BG_REMOVAL_DOWNLOAD_SHARE,
} from '@/features/global/constants/media.constants'
import type { BackgroundRemovalProgressState } from '@/features/global/types/background-removal-progress.types'

export const INITIAL_BACKGROUND_REMOVAL_PROGRESS: BackgroundRemovalProgressState = {
  downloads: {},
  percent: 0,
  stage: 'idle',
}

const FETCH_PREFIX = 'fetch:'
const COMPUTE_PREFIX = 'compute:'

/** Fraction (0 to 1) of the processing part that is done when the library reports `current` of `total` steps. */
function computeFraction(current: number, total: number): number {
  if (total === BG_REMOVAL_COMPUTE_STEPS.length - 1) {
    const index = Math.min(Math.max(Math.round(current), 0), BG_REMOVAL_COMPUTE_STEPS.length - 1)
    return BG_REMOVAL_COMPUTE_STEPS[index]
  }
  return total > 0 ? Math.min(Math.max(current / total, 0), 1) : 0
}

/**
 * Folds one report of `@imgly/background-removal`'s `progress(key, current, total)` callback into
 * the progress of the whole run.
 *
 * The library reports two kinds of keys: `fetch:<resource>` with the bytes downloaded and expected
 * of each file of the model (only the first time, then it comes from the cache), and
 * `compute:decode|inference|mask|encode` with a step from 0 to 4. When something had to be
 * downloaded, the download takes the first BG_REMOVAL_DOWNLOAD_SHARE % of the bar and processing
 * the rest; when nothing was, processing takes the whole bar.
 *
 * The stage is "downloading" only while bytes are still missing: once every reported file is
 * complete, what follows (loading the model into memory, which takes seconds even when it comes from
 * the cache) is already "processing".
 *
 * The result never goes back (the expected size grows as new files are reported) and unknown keys
 * leave the state as it was.
 */
export function advanceBackgroundRemovalProgress(
  state: BackgroundRemovalProgressState,
  key: string,
  current: number,
  total: number,
): BackgroundRemovalProgressState {
  if (key.startsWith(FETCH_PREFIX)) {
    const downloads = { ...state.downloads, [key]: { current, total } }
    const resources = Object.values(downloads)
    const downloaded = resources.reduce((sum, resource) => sum + resource.current, 0)
    const expected = resources.reduce((sum, resource) => sum + resource.total, 0)
    const fraction = expected > 0 ? Math.min(downloaded / expected, 1) : 0

    return {
      downloads,
      percent: Math.max(state.percent, Math.round(fraction * BG_REMOVAL_DOWNLOAD_SHARE)),
      stage: fraction < 1 ? 'downloading' : 'processing',
    }
  }

  if (key.startsWith(COMPUTE_PREFIX)) {
    const fraction = computeFraction(current, total)
    const hasDownloads = Object.keys(state.downloads).length > 0
    const percent = hasDownloads
      ? BG_REMOVAL_DOWNLOAD_SHARE + fraction * (100 - BG_REMOVAL_DOWNLOAD_SHARE)
      : fraction * 100

    return {
      downloads: state.downloads,
      percent: Math.max(state.percent, Math.round(percent)),
      stage: 'processing',
    }
  }

  return state
}
