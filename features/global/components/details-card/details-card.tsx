import { getTranslations } from "next-intl/server";

import { IndustrialCard } from "@/features/global/components/industrial-card";
import { StatTile } from "@/features/global/components/stat-tile/stat-tile";
import { Text } from "@/features/global/components/typography/text/text";
import { Title } from "@/features/global/components/typography/title/title";
import { Typography } from "@/features/global/components/typography/typography/typography";
import type { DetailsCardProps } from "@/features/global/types/details-card.types";

export async function DetailsCard({
  title,
  badge,
  entityTitle,
  entitySubtitle,
  metaLabel,
  metaValue,
  children,
  className,
  subheaderSlot,
  tiles,
}: DetailsCardProps) {
  const t = await getTranslations('global.detailsCard');
  return (
    <IndustrialCard
      tone="raised"
      grainy
      tag={title}
      rev={badge}
      className={className}
      contentClassName="gap-0 pb-2"
    >
      {/* Entity title + meta */}
      <div className="flex items-start justify-between gap-2 px-3 pt-2.5 pb-3">
        <div className="flex flex-col gap-1 min-w-0">
          <Title size="sm" className="text-2xl sm:text-3xl leading-[0.8]">
            {entityTitle}
          </Title>
          {entitySubtitle ? (
            <Text size="xs" clamp={2} className="text-base sm:text-lg">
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
      {tiles && tiles.length > 0 && (
        <div className="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-2 px-3 pb-3">
          {tiles.map((tile, index) => (
            <StatTile key={index} {...tile} />
          ))}
        </div>
      )}
      <div className="px-2">
        {subheaderSlot}
      </div>
      {/* Sections */}
      <div className="flex flex-col">{children}</div>
    </IndustrialCard>
  );
}
