import { BaseCard, BaseCardHeader } from '@/features/global/components/base-card';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';
import type { CollapsedSettingsCardSkeletonProps } from '@/features/stores/types/collapsed-settings-card-skeleton.types';

/**
 * Loading state of a settings card that starts collapsed (the accordions of the POS and payments
 * pages open only their first card): its header with the toggle, and nothing below. Drawing its
 * content too made the skeleton much taller than the page that replaces it.
 */
export function CollapsedSettingsCardSkeleton({ title, description, icon }: CollapsedSettingsCardSkeletonProps) {
  return (
    <BaseCard variant="default" rounded="md" grainy>
      <BaseCardHeader
        title={title}
        description={description}
        icon={icon}
        action={<Skeleton className="size-7 rounded-md" />}
      />
    </BaseCard>
  );
}
