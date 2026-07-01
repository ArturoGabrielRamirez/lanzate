'use client';

import { useEffect } from 'react';

import { getDeletionStatusAction } from '@/features/profile/actions/get-deletion-status.action';
import { DELETION_POLL_INTERVAL_MS } from '@/features/profile/constants/deletion.constants';
import type { UseDeletionPollOptions } from '@/features/profile/types/deletion.types';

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

    const intervalId = setInterval(poll, DELETION_POLL_INTERVAL_MS);

    return () => {
      clearInterval(intervalId);
    };
  }, [isDeletionRequested, onStatusUpdate, onAnonymized]);
}
