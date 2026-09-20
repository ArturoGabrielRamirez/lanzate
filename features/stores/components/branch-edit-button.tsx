'use client';

import { Edit } from 'lucide-react';

import { Button } from '@/features/global/components/button/button';
import { EditBranchForm } from '@/features/stores/components/edit-branch-form';
import type { BranchEditButtonProps } from '@/features/stores/types';

export function BranchEditButton({ branchId, storeId, initialStep, ctaLabel }: BranchEditButtonProps) {
  return (
    <EditBranchForm
      branchId={branchId}
      storeId={storeId}
      initialStep={initialStep}
      trigger={
        <Button variant="default">
          <Edit />
          <span className="hidden md:inline">{ctaLabel}</span>
        </Button>
      }
    />
  );
}
