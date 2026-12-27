import { SettingsSection } from '@/features/global/components/settings-section';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';
import type { CollapsedSettingsCardSkeletonProps } from '@/features/stores/types/collapsed-settings-card-skeleton.types';

/**
 * Loading state of a settings card that starts collapsed (the accordions of the POS and payments
 * pages open only their first card): its header with the toggle, and nothing below. Drawing its
 * content too made the skeleton much taller than the page that replaces it.
 */
export function CollapsedSettingsCardSkeleton({ tag, title, description }: CollapsedSettingsCardSkeletonProps) {
  return (
    <SettingsSection
      tag={tag}
      title={title}
      description={description}
      status={<Skeleton className="h-5 w-6" />}
    />
  );
}
