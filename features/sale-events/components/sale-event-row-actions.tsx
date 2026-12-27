'use client';

import { Archive, Eye, ImageDown, Pause, Pencil, Play } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { RowActions } from '@/features/global/components/row-actions/row-actions';
import type { SaleEventRowActionsProps } from '@/features/sale-events/types/sale-events-list.types';

/**
 * SaleEventRowActions - the actions of a campaign row through the shared RowActions: icon buttons
 * with tooltip on a computer, one "more actions" sheet on a phone. In the shared order: view
 * detail (opens the detail dialog: campaigns have no detail page), edit, generate flyer, pause or
 * resume (ONE action that follows the state: a paused or archived campaign is resumed, any other
 * is paused) and, last and inside the menu, archive.
 *
 * Every campaign shows the same set. What its state rules out (edit and archive of an archived
 * one, the flyer of an expired or archived one, pausing an expired one) is drawn disabled with its
 * reason, not hidden; while a status change is running the status actions are disabled without a
 * reason. The dialogs are rendered by the row, outside the menu.
 */
export function SaleEventRowActions({
  event,
  actions,
  dates,
  isSelected,
  onView,
  onEdit,
  onGenerateFlyer,
}: SaleEventRowActionsProps) {
  const t = useTranslations('store.saleEvents');
  const reason = (allowed: boolean, key: Parameters<typeof t>[0]) => (allowed ? undefined : t(key));
  const isResume = actions.canResume;
  const canToggle = actions.canResume || actions.canPause;

  return (
    <RowActions
      menuTitle={t('table.moreActions')}
      menuDescription={`${event.name} · ${dates}`}
      isSelected={isSelected}
      actions={[
        {
          key: 'view',
          kind: 'view',
          label: t('table.viewDetail'),
          icon: <Eye />,
          onSelect: onView,
          shortcut: '↵',
        },
        {
          key: 'edit',
          kind: 'edit',
          label: t('actions.edit'),
          icon: <Pencil />,
          onSelect: onEdit,
          shortcut: 'E',
          disabled: !actions.canEdit,
          disabledReason: reason(actions.canEdit, 'actions.editUnavailable'),
        },
        {
          key: 'flyer',
          label: t('flyer.generateMenuItem'),
          icon: <ImageDown />,
          onSelect: onGenerateFlyer,
          disabled: !actions.canGenerateFlyer,
          disabledReason: reason(actions.canGenerateFlyer, 'actions.flyerUnavailable'),
        },
        {
          key: 'toggle',
          label: isResume ? t('actions.resume') : t('actions.pause'),
          icon: isResume ? <Play /> : <Pause />,
          onSelect: isResume ? actions.resume : actions.pause,
          disabled: !canToggle || actions.isPending,
          disabledReason: reason(canToggle, 'actions.pauseUnavailable'),
        },
        {
          key: 'archive',
          label: t('actions.archive'),
          icon: <Archive />,
          onSelect: actions.archive,
          destructive: true,
          disabled: !actions.canArchive || actions.isPending,
          disabledReason: reason(actions.canArchive, 'actions.archiveUnavailable'),
        },
      ]}
    />
  );
}
