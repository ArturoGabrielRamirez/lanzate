import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { Typography } from '@/features/global/components/typography/typography/typography';
import { cn } from '@/features/shadcn/utils/cn';

const columnLabelClassName =
  'py-2 px-3 font-mono text-[10px] uppercase tracking-wider text-muted-foreground';

export function ActivityLogColumnHeader() {
  return (
    <>
      {false && (
        <BaseSurface
          grainy
          rounded="md"
          variant="muted"
          padding="sm"
          className="hidden md:grid grid-cols-[2fr_1.5fr_1fr_1fr_1fr_80px] items-center"
        >
          <Typography variant="muted">User / Action</Typography>
          <Typography variant="muted" className="border-l border-border text-center">Type</Typography>
          <Typography variant="muted" className="border-l border-border text-center">Entity</Typography>
          <Typography variant="muted" className="border-l border-border">Details</Typography>
          <Typography variant="muted" className="border-l border-border text-center">Date</Typography>
          <span className="border-l border-border" />
        </BaseSurface>
      )}
      <div className="hidden md:grid grid-cols-[2fr_1.5fr_1fr_1fr_1fr_80px] items-center border-b border-border">
        <span className={columnLabelClassName}>User / Action</span>
        <span className={cn(columnLabelClassName, 'border-l border-border text-center')}>Type</span>
        <span className={cn(columnLabelClassName, 'border-l border-border text-center')}>Entity</span>
        <span className={cn(columnLabelClassName, 'border-l border-border')}>Details</span>
        <span className={cn(columnLabelClassName, 'border-l border-border text-center')}>Date</span>
        <span className="border-l border-border" />
      </div>
    </>
  );
}
