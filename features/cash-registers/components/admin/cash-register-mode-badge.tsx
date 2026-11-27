'use client';

import { ChevronDown, Settings } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { CASH_REGISTER_MODE_BADGE_VARIANTS } from '@/features/cash-registers/constants/cash-registers-table.constants';
import type { CashRegisterModeBadgeProps } from '@/features/cash-registers/types/cash-registers.types';
import { Badge } from '@/features/global/components/badge/badge';
import { Button } from '@/features/global/components/button/button';
import { PopoverDrawer } from '@/features/global/components/popover-drawer/popover-drawer';
import { Text } from '@/features/global/components/typography/text/text';
import { Link } from '@/i18n/navigation';

/**
 * The store's cash mode in the cash-registers filter row: a badge as tall as
 * the row's controls (36px) that opens a small panel with what the mode means
 * and where it is changed (`settings/pos`), as a popover (`PopoverDrawer`).
 * Hidden on phones: the filter row has no room for it. The link to the settings only shows to whoever
 * can change them (`canConfigure`); everyone else is told who can.
 */
export function CashRegisterModeBadge({ mode, subdomain, canConfigure }: CashRegisterModeBadgeProps) {
  const t = useTranslations('store.cashRegisters');
  const modeLabel = t(`modes.${mode}.label`);
  const variant = CASH_REGISTER_MODE_BADGE_VARIANTS[mode];

  return (
    <PopoverDrawer
      title={t('settings.modeLabel')}
      description={t('settings.modeHelp')}
      trigger={
        <Button
          type="button"
          variant="ghost"
          aria-label={t('list.mode.triggerAria', { mode: modeLabel })}
          noTooltip
          // The badge is the whole control: no padding, no ghost background of its own.
          // Hidden on phones, where the filter row has no room for it
          className="hidden h-9 shrink-0 p-0 hover:bg-transparent md:inline-flex dark:hover:bg-transparent"
        >
          <Badge size="field" variant={variant} className="hover:brightness-95 dark:hover:brightness-110">
            {modeLabel}
            <ChevronDown aria-hidden="true" className="size-3" />
          </Badge>
        </Button>
      }
    >
      {(close) => (
        <div className="flex flex-col gap-3">
          <div className="flex flex-col items-start gap-2">
            <Badge size="sm" variant={variant}>
              {modeLabel}
            </Badge>
            <Text size="xs">{t(`modes.${mode}.description`)}</Text>
          </div>
          <p className="text-sm text-foreground">
            {t('list.mode.configuredIn')}
            {!canConfigure && <> {t('list.mode.askManager')}</>}
          </p>
          {canConfigure && (
            <Button asChild variant="outline" size="field" className="w-full">
              <Link href={`/stores/${subdomain}/settings/pos`} onClick={close}>
                <Settings aria-hidden="true" className="size-4" />
                {t('list.mode.goToSettings')}
              </Link>
            </Button>
          )}
        </div>
      )}
    </PopoverDrawer>
  );
}
