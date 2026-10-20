import { ACTIVITY_LOG_ROW_GRID_CLASSNAME } from '@/features/activity-log/constants';
import { IndustrialTableHeader } from '@/features/global/components/industrial-table';

export function ActivityLogColumnHeader() {
  return (
    <IndustrialTableHeader
      gridClassName={ACTIVITY_LOG_ROW_GRID_CLASSNAME}
      columns={[
        { key: 'user', label: 'User / Action' },
        { key: 'type', label: 'Type' },
        { key: 'entity', label: 'Entity' },
        { key: 'details', label: 'Details', align: 'left' },
        { key: 'date', label: 'Date' },
        { key: 'actions', align: 'left' },
      ]}
    />
  );
}
