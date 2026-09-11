'use client';

import { Edit } from 'lucide-react';

import { Button } from '@/features/global/components/button/button';
import { EditBranchForm } from '@/features/stores/components/edit-branch-form';

interface BranchEditButtonProps {
  branchId: string;
  storeId: string;
  initialStep: number;
  ctaLabel: string;
}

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
