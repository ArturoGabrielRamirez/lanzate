'use client';

import { SwitchField } from '@/features/global/components/form';
import { Item } from '@/features/global/components/item/item';
import type { PrivacyToggleRowProps } from '@/features/user-profile/types';

export function PrivacyToggleRow({ label, description, checked, onCheckedChange }: PrivacyToggleRowProps) {
  return (
    <Item
      variant="ghost"
      hover="muted"
      padding="sm"
      rounded="md"
      interactive
      className="bg-transparent -mx-2 items-start"
      onClick={() => onCheckedChange(!checked)}
    >
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-sm font-medium leading-none">{label}</span>
        <span className="text-xs text-muted-foreground leading-snug">{description}</span>
      </div>
      {/* The whole row toggles on click: the switch must not hand its own click to the row */}
      <div className="ml-auto shrink-0" onClick={(e) => e.stopPropagation()}>
        <SwitchField hideLabel label={label} checked={checked} onCheckedChange={onCheckedChange} />
      </div>
    </Item>
  );
}
