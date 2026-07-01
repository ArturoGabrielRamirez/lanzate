/**
 * useDeletionPoll Hook
 *
 * Polls getDeletionStatusAction every 30 seconds while `isDeletionRequested`
 * is true and the user session is active.
 *
 * On `isAnonymized === true` the hook delegates to `onAnonymized` so the
 * caller (DangerZoneContainer) owns the finalization + signout flow.
 *
 * The interval is cleared on unmount to prevent memory leaks.
 */

'use client';

import { useEffect } from 'react';

import { getDeletionStatusAction } from '@/features/profile/actions/get-deletion-status.action';
import type { DeletionStatus } from '@/features/profile/types/deletion.types';

// Poll every 30 seconds
const POLL_INTERVAL_MS = 30_000;

interface UseDeletionPollOptions {
  /** Whether a deletion is currently requested — polling only runs when true. */
  isDeletionRequested: boolean;
  /** Called when polling returns an updated DeletionStatus. */
  onStatusUpdate: (status: DeletionStatus) => void;
  /** Called once when polling detects isAnonymized = true. */
  onAnonymized: () => void;
}

/**
 * Polls the server for deletion status while a deletion is pending.
 * Calls onAnonymized when the account has been processed by the cron job.
 *
 * @param options.isDeletionRequested - Controls whether polling is active
 * @param options.onStatusUpdate      - Callback with each polled status
 * @param options.onAnonymized        - Callback when isAnonymized becomes true
 */
export function useDeletionPoll({ isDeletionRequested, onStatusUpdate, onAnonymized }: UseDeletionPollOptions): void {
  useEffect(() => {
    if (!isDeletionRequested) {
      return;
    }

    const poll = async () => {
      const result = await getDeletionStatusAction();

      if (result.hasError || !result.payload) {
        return;
      }

      onStatusUpdate(result.payload);

      if (result.payload.isAnonymized) {
        onAnonymized();
      }
    };

    const intervalId = setInterval(poll, POLL_INTERVAL_MS);

    return () => {
      clearInterval(intervalId);
    };
  }, [isDeletionRequested, onStatusUpdate, onAnonymized]);
}
