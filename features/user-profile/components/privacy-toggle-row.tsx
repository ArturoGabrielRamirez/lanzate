'use client';

import { Item } from '@/features/global/components/item/item';
import { Switch } from '@/features/shadcn/components/ui/switch';
import type { PrivacyToggleRowProps } from '@/features/user-profile/types';

export function PrivacyToggleRow({ id, label, description, checked, onCheckedChange }: PrivacyToggleRowProps) {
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
      <Switch
        id={id}
        checked={checked}
        onCheckedChange={onCheckedChange}
        onClick={(e) => e.stopPropagation()}
        className="ml-auto shrink-0"
      />
    </Item>
  );
}
