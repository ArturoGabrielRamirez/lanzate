'use client';

import { Edit } from 'lucide-react';

import { Button } from '@/features/global/components/button/button';
import { useOfflineWriteGuard } from '@/features/offline/hooks/use-offline-write-guard';
import { EditBranchForm } from '@/features/stores/components/edit-branch-form';
import type { BranchEditButtonProps } from '@/features/stores/types';

export function BranchEditButton({ branchId, storeId, initialStep, ctaLabel }: BranchEditButtonProps) {
  // Editing a branch needs the server: disabled without a connection (saved home pages, offline stage 6).
  const writeGuard = useOfflineWriteGuard();

  return (
    <EditBranchForm
      branchId={branchId}
      storeId={storeId}
      initialStep={initialStep}
      trigger={
        <Button
          variant="default"
          startIcon={<Edit />}
          hideTextOnMobile
          disabled={writeGuard.isOffline}
          tooltip={writeGuard.tooltip}
        >
          {ctaLabel}
        </Button>
      }
    />
  );
}
