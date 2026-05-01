import { Users } from 'lucide-react';
import { getTranslations } from 'next-intl/server';

import {
  BaseCard,
  BaseCardContent,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { Item } from '@/features/global/components/item/item';

export async function BranchEmployeesPlaceholderCard() {
  const t = await getTranslations('store.branches.detail.employees');

  return (
    <BaseCard rounded="md" size="sm" padding="none" grainy divided className="h-full">
      <BaseCardHeader
        icon={<Users className="size-4 text-muted-foreground" />}
        title={t('sectionTitle')}
      />
      <BaseCardContent className="flex flex-col gap-2">
        <Item
          variant="ghost"
          rounded="md"
          padding="sm"
          icon={<Users className="size-4" />}
          label={t('placeholderName')}
          description={t('placeholderDescription')}
        />
      </BaseCardContent>
    </BaseCard>
  );
}
