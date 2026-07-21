'use client';

import { Label } from '@/features/shadcn/components/ui/label';
import { Switch } from '@/features/shadcn/components/ui/switch';
import type { PrivacyToggleRowProps } from '@/features/user-profile/types';

export function PrivacyToggleRow({ id, label, description, checked, onCheckedChange }: PrivacyToggleRowProps) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="flex flex-col gap-0.5">
        <Label htmlFor={id} className="text-sm font-medium cursor-pointer">
          {label}
        </Label>
        <p className="text-xs text-muted-foreground">{description}</p>
      </div>
      <Switch id={id} checked={checked} onCheckedChange={onCheckedChange} />
    </div>
  );
}
