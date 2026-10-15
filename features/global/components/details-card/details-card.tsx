import { getTranslations } from "next-intl/server";

import {
  BaseCard,
  BaseCardContent,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { Text } from "@/features/global/components/typography/text/text";
import { Title } from "@/features/global/components/typography/title/title";
import { Typography } from "@/features/global/components/typography/typography/typography";
import type { DetailsCardProps } from "@/features/global/types/details-card.types";
import { cn } from "@/features/shadcn/utils/cn";

export async function DetailsCard({
  title,
  icon,
  badge,
  entityTitle,
  entitySubtitle,
  metaLabel,
  metaValue,
  children,
  className,
  subheaderSlot,
}: DetailsCardProps) {
  const t = await getTranslations('global.detailsCard');
  return (
    <BaseCard
      rounded="md"
      size="sm"
      padding="none"
      grainy
      divided
      className={cn("group/card", className)}
    >
      <BaseCardHeader
        icon={
          <span className="opacity-70 transition-opacity group-hover/card:opacity-100">
            {icon}
          </span>
        }
        className="gap-y-0"
        title={
          <span className="opacity-70 transition-opacity group-hover/card:opacity-100">
            {title}
          </span>
        }
        action={badge}
      />

      <BaseCardContent className="flex flex-col gap-0 p-0 pb-2">
        {/* Entity title + meta */}
        <div className="flex items-start justify-between gap-2 px-3 pt-2.5 pb-3">
          <div className="flex flex-col gap-1 min-w-0">
            <Title size="sm" className="text-2xl sm:text-3xl leading-[0.8]">
              {entityTitle}
            </Title>
            {entitySubtitle ? (
              <Text size="xs" className="text-muted-foreground text-base sm:text-lg line-clamp-2">
                {entitySubtitle}
              </Text>
            ) : (
              <span className="text-muted-foreground/60 italic text-base sm:text-lg">
                {t('noDescription')}
              </span>
            )}
          </div>
          <div className="shrink-0 flex flex-col items-end gap-px">
            <Typography as="span" variant="eyebrow-sm" weight="semibold" className="tracking-wider leading-none">
              {metaLabel}
            </Typography>
            <span className="text-sm font-bold text-foreground">{metaValue}</span>
          </div>
        </div>
        <div className="px-2">
          {subheaderSlot}
        </div>
        {/* Sections */}
        <div className="flex flex-col">{children}</div>
      </BaseCardContent>
    </BaseCard>
  );
}
