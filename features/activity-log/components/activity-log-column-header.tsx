import { useTranslations } from 'next-intl';

import { ACTIVITY_LOG_ROW_GRID_CLASSNAME } from '@/features/activity-log/constants';
import { IndustrialTableHeader } from '@/features/global/components/industrial-table';

export function ActivityLogColumnHeader() {
  const t = useTranslations('activityLog.columns');

  return (
    <IndustrialTableHeader
      gridClassName={ACTIVITY_LOG_ROW_GRID_CLASSNAME}
      columns={[
        { key: 'user', label: t('userAction') },
        { key: 'type', label: t('type') },
        { key: 'entity', label: t('entity') },
        { key: 'details', label: t('details'), align: 'left' },
        { key: 'date', label: t('date') },
        { key: 'actions', align: 'left' },
      ]}
    />
  );
}
