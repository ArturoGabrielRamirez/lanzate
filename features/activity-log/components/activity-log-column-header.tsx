import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { Typography } from '@/features/global/components/typography/typography/typography';

export function ActivityLogColumnHeader() {
  return (
    <BaseSurface
      grainy
      rounded="md"
      variant="muted"
      padding="sm"
      className="hidden md:grid grid-cols-[2fr_1.5fr_1fr_1fr_1fr_60px] items-center"
    >
      <Typography variant="muted">User / Action</Typography>
      <Typography variant="muted" className="border-l border-border text-center">Type</Typography>
      <Typography variant="muted" className="border-l border-border text-center">Entity</Typography>
      <Typography variant="muted" className="border-l border-border">Details</Typography>
      <Typography variant="muted" className="border-l border-border text-center">Date</Typography>
      <span className="border-l border-border" />
    </BaseSurface>
  );
}
