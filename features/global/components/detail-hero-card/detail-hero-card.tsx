import { BaseCard } from '@/features/global/components/base-card';
import type { DetailHeroCardProps } from '@/features/global/types/detail-hero-card.types';

export function DetailHeroCard({ divided, size, className, children }: DetailHeroCardProps) {
  return (
    <BaseCard rounded="md" padding="none" grainy divided={divided} size={size} className={className}>
      {children}
    </BaseCard>
  );
}
