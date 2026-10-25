"use client";

import { useTranslations } from 'next-intl';

import { NaviMascot } from '@/features/ai-assistant/components/lanzatito-mascot/navi-mascot';
import type { NaviStorePickerProps } from '@/features/ai-assistant/types/ai-assistant.types';
import { Button } from '@/features/global/components/button/button';

/**
 * Welcome screen of the Navi chat card for people with more than one store:
 * one big option per store, shown until a store is chosen.
 */
export function NaviStorePicker({ stores, onSelect }: NaviStorePickerProps) {
  const t = useTranslations('aiAssistant.storeSelector');

  return (
    <div className="flex-1 flex flex-col items-center justify-start gap-5 p-5 pt-8 overflow-y-auto">
      <div className="flex flex-col items-center gap-1 text-center">
        <span className="text-sm font-semibold text-foreground">{t('pickerTitle')}</span>
        <span className="text-xs text-muted-foreground">{t('pickerSubtitle')}</span>
      </div>
      <div className="flex flex-col gap-3 w-full">
        {stores.map((store) => (
          <Button
            key={store.id}
            variant="outline"
            onClick={() => onSelect(store.id)}
            // [&_svg]:size-12! keeps the 48px mascot: Button shrinks every inner svg to size-4
            className="h-auto w-full justify-start gap-4 rounded-xl px-4 py-3.5 text-left active:scale-100 [&_svg]:size-12!"
          >
            <NaviMascot state="searching" size={48} />
            <div className="flex min-w-0 flex-col gap-0.5">
              <span className="truncate text-base font-medium text-foreground">{store.name}</span>
              {store.role === 'EMPLOYEE' && (
                <span className="text-xs font-normal text-muted-foreground">{t('employee')}</span>
              )}
            </div>
          </Button>
        ))}
      </div>
    </div>
  );
}
