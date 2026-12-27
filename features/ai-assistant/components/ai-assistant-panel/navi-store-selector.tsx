"use client";

import { ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';

import type { NaviStoreSelectorProps } from '@/features/ai-assistant/types/ai-assistant.types';
import { Button } from '@/features/global/components/button/button';
import { PopoverDrawer } from '@/features/global/components/popover-drawer/popover-drawer';
import { Text } from '@/features/global/components/typography/text/text';
import { cn } from '@/features/shadcn/utils/cn';

export function NaviStoreSelector({
  stores,
  activeStore,
  activeStoreId,
  open,
  onOpenChange,
  onSelect,
}: NaviStoreSelectorProps) {
  const t = useTranslations('aiAssistant.storeSelector');

  return (
    <PopoverDrawer
      title={t('title')}
      description={t('description')}
      align="start"
      contentClassName="w-52"
      open={open}
      onOpenChange={onOpenChange}
      trigger={
        <Button
          variant="ghost"
          size="xs"
          title={activeStore?.name ?? ''}
          className="max-w-[100px] truncate text-muted-foreground! hover:text-foreground!"
        >
          <span className="truncate">{activeStore?.name ?? '...'}</span>
          <ChevronDown className="h-3 w-3 shrink-0" />
        </Button>
      }
    >
      <div className="flex max-h-[50dvh] flex-col gap-0.5 overflow-y-auto md:max-h-48">
        {stores.map((store) => (
          <Button
            key={store.id}
            variant="ghost"
            onClick={() => onSelect(store.id)}
            className={cn(
              'h-auto w-full flex-col items-start justify-start gap-0 px-2 py-1.5 text-left text-xs active:scale-100',
              store.id === activeStoreId ? 'bg-muted font-medium' : 'text-muted-foreground! hover:text-foreground!'
            )}
          >
            <span className="w-full truncate">{store.name}</span>
            {store.role === 'EMPLOYEE' && (
              <Text as="span" size="2xs" weight="normal">{t('employeeSuffix')}</Text>
            )}
          </Button>
        ))}
      </div>
    </PopoverDrawer>
  );
}
