/**
 * DangerZoneContainer Component
 *
 * Top-level client container for the Danger Zone page at /profile/danger.
 *
 * On mount: calls getDeletionStatusAction and stores the result in local state.
 * While loading: renders a skeleton.
 *
 * When deletion is NOT requested:
 *   Shows a description and an "Eliminar cuenta" button that opens
 *   DeleteConfirmationDialog.
 *
 * When deletion IS requested:
 *   Shows DeletionCountdown with a "Cancelar eliminación" trigger.
 *   Also mounts CancelDeletionDialog (controlled by local state).
 *
 * While deletion is pending: useDeletionPoll polls every 30 seconds.
 * On anonymization: the poll hook signs the user out and redirects.
 */

'use client';

import { AlertTriangle } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useState } from 'react';

import { getCurrentUserAction } from '@/features/auth/actions';
import {
  BaseCard,
  BaseCardContent,
  BaseCardFooter,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { Text } from '@/features/global/components/typography/text/text';
import { clearDeviceAfterAccountDeletion } from '@/features/offline/services/clear-device-after-account-deletion';
import { finalizeAccountDeletionAction } from '@/features/profile/actions/finalize-account-deletion.action';
import { getDeletionStatusAction } from '@/features/profile/actions/get-deletion-status.action';
import { CancelDeletionDialog } from '@/features/profile/components/cancel-deletion-dialog';
import { DeleteConfirmationDialog } from '@/features/profile/components/delete-confirmation-dialog';
import { DeletionCountdown } from '@/features/profile/components/deletion-countdown';
import { useDeletionPoll } from '@/features/profile/hooks/use-deletion-poll';
import type { DeletionStatus } from '@/features/profile/types/deletion.types';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';
import { useRouter } from '@/i18n/navigation';
import { createClient } from '@/lib/supabase/client';

const REDIRECT_DELAY_MS = 3_000;

export function DangerZoneContainer() {
  const t = useTranslations('profile.dangerZone');
  const router = useRouter();

  // ── State ───────────────────────────────────────────────────────────────────
  const [status, setStatus] = useState<DeletionStatus | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [hasPassword, setHasPassword] = useState(false);

  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const [cancelModalOpen, setCancelModalOpen] = useState(false);

  // ── Finalization (called when isAnonymized = true is detected) ──────────────

  const handleAnonymized = useCallback(async () => {
    await finalizeAccountDeletionAction();
    const supabase = createClient();
    await supabase.auth.signOut();
    await clearDeviceAfterAccountDeletion();
    setTimeout(() => router.push('/login?message=account_deleted'), REDIRECT_DELAY_MS);
  }, [router]);

  // ── Initial load ────────────────────────────────────────────────────────────

  const loadStatus = useCallback(async () => {
    const result = await getDeletionStatusAction();
    if (!result.hasError && result.payload) {
      setStatus(result.payload);
      if (result.payload.isAnonymized) {
        await handleAnonymized();
        return;
      }
    }
    setIsLoading(false);
  }, [handleAnonymized]);

  useEffect(() => {
    loadStatus();

    // Fetch whether the user has a password to determine the modal confirmation flow.
    // Uses authUser (Supabase Auth user) which carries identities and user_metadata.
    getCurrentUserAction().then((result) => {
      if (!result.hasError && result.payload?.authUser) {
        const authUser = result.payload.authUser;
        const hp =
          authUser.user_metadata?.has_password === true ||
          (authUser.identities?.some((i: { provider: string }) => i.provider === 'email') ?? false);
        setHasPassword(hp);
      }
    });
  }, [loadStatus]);

  // ── Polling (active only while deletion is requested) ───────────────────────

  const handleStatusUpdate = useCallback((updated: DeletionStatus) => {
    setStatus(updated);
  }, []);

  useDeletionPoll({
    isDeletionRequested: status?.isDeletionRequested ?? false,
    onStatusUpdate: handleStatusUpdate,
    onAnonymized: handleAnonymized,
  });

  // ── Callbacks ───────────────────────────────────────────────────────────────

  function handleDeletionSuccess() {
    // Reload status to show the countdown view immediately
    setIsLoading(true);
    loadStatus();
  }

  function handleCancelSuccess() {
    // Reload status to return to the "request deletion" view
    setIsLoading(true);
    loadStatus();
  }

  // ── Loading skeleton ────────────────────────────────────────────────────────

  if (isLoading) {
    return (
      <div className="space-y-4 max-w-lg">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-3/4" />
        <Skeleton className="h-10 w-40" />
      </div>
    );
  }

  // ── Deletion requested — show countdown ─────────────────────────────────────

  if (status?.isDeletionRequested && status.deletionScheduledAt) {
    return (
      <div className="space-y-4 max-w-lg">
        <DeletionCountdown
          deletionScheduledAt={new Date(status.deletionScheduledAt)}
          onCancelClick={() => setCancelModalOpen(true)}
          onExpired={loadStatus}
        />

        <CancelDeletionDialog
          open={cancelModalOpen}
          onOpenChange={setCancelModalOpen}
          onSuccess={handleCancelSuccess}
        />
      </div>
    );
  }

  // ── Default — no pending deletion ───────────────────────────────────────────

  return (
    <div className="space-y-6">
      <BaseCard variant="destructive" rounded="md" size="lg">
        <BaseCardHeader
          icon={<AlertTriangle className="size-5 text-destructive" />}
          title={<span className="text-destructive">{t('title')}</span>}
        />

        <BaseCardContent className="border-t border-destructive/30">
          <Text size="xs" leading="relaxed">
            {t('description')}
          </Text>
        </BaseCardContent>

        <BaseCardFooter align="end" divided className="border-destructive/30">
          <Button
            variant="destructive"
            onClick={() => setDeleteModalOpen(true)}
          >
            {t('deleteButton')}
          </Button>
        </BaseCardFooter>
      </BaseCard>

      <DeleteConfirmationDialog
        open={deleteModalOpen}
        onOpenChange={setDeleteModalOpen}
        hasPassword={hasPassword}
        onSuccess={handleDeletionSuccess}
      />
    </div>
  );
}
