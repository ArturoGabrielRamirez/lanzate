/**
 * useDeletionPoll Hook
 *
 * Polls getDeletionStatusAction every 30 seconds while `isDeletionRequested`
 * is true and the user session is active.
 *
 * On `isAnonymized === true` the hook:
 *  1. Calls Supabase client signOut()
 *  2. Clears localStorage and sessionStorage
 *  3. Redirects to /login?message=account_deleted after a 3-second delay
 *
 * The interval is cleared on unmount to prevent memory leaks.
 */

'use client';

import { useEffect } from 'react';

import { getDeletionStatusAction } from '@/features/profile/actions/get-deletion-status.action';
import type { DeletionStatus } from '@/features/profile/types/deletion.types';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from '@/i18n/navigation';

// Poll every 30 seconds
const POLL_INTERVAL_MS = 30_000;

// Delay before redirect after anonymization (ms)
const REDIRECT_DELAY_MS = 3_000;

interface UseDeletionPollOptions {
  /** Whether a deletion is currently requested — polling only runs when true. */
  isDeletionRequested: boolean;
  /** Called when polling returns an updated DeletionStatus. */
  onStatusUpdate: (status: DeletionStatus) => void;
}

/**
 * Polls the server for deletion status while a deletion is pending.
 * Automatically signs out and redirects the user if their account is anonymized.
 *
 * @param options.isDeletionRequested - Controls whether polling is active
 * @param options.onStatusUpdate      - Callback with each polled status
 */
export function useDeletionPoll({ isDeletionRequested, onStatusUpdate }: UseDeletionPollOptions): void {
  const router = useRouter();

  useEffect(() => {
    if (!isDeletionRequested) {
      return;
    }

    const supabase = createClient();

    const poll = async () => {
      const result = await getDeletionStatusAction();

      if (result.hasError || !result.payload) {
        return;
      }

      onStatusUpdate(result.payload);

      if (result.payload.isAnonymized) {
        // Sign out and clear all client-side storage
        await supabase.auth.signOut();
        localStorage.clear();
        sessionStorage.clear();

        // Give the user a moment to see any anonymized-state UI before redirecting
        setTimeout(() => {
          router.push('/login?message=account_deleted');
        }, REDIRECT_DELAY_MS);
      }
    };

    const intervalId = setInterval(poll, POLL_INTERVAL_MS);

    return () => {
      clearInterval(intervalId);
    };
  }, [isDeletionRequested, onStatusUpdate, router]);
}
