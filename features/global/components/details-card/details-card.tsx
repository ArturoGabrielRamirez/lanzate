import { getTranslations } from "next-intl/server";

import { DragScroll } from "@/features/global/components/drag-scroll";
import { IndustrialCard } from "@/features/global/components/industrial-card";
import { StatTile } from "@/features/global/components/stat-tile/stat-tile";
import { Text } from "@/features/global/components/typography/text/text";
import { Title } from "@/features/global/components/typography/title/title";
import { Typography } from "@/features/global/components/typography/typography/typography";
import type { DetailsCardProps } from "@/features/global/types/details-card.types";
import { cn } from "@/features/shadcn/utils/cn";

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
  const hasHeader = Boolean(entityTitle || metaValue);
  return (
    <IndustrialCard
      tone="raised"
      grainy
      tag={title}
      rev={badge}
      className={className}
      contentClassName="gap-0 pb-2"
    >
      {/* Entity title + meta (both optional) */}
      {hasHeader ? (
        <div className="flex items-start justify-between gap-2 px-3 pt-2.5 pb-3">
          {entityTitle ? (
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
          ) : null}
          {metaValue ? (
            <div className="shrink-0 flex flex-col items-end gap-px">
              <Typography as="span" variant="eyebrow-sm" weight="semibold" className="tracking-wider leading-none">
                {metaLabel}
              </Typography>
              <span className="text-sm font-bold text-foreground">{metaValue}</span>
            </div>
          ) : null}
        </div>
      ) : null}
      {tiles && tiles.length > 0 && (
        // Without the entity header (its own top padding gave the air under the strip) the tiles bring it
        <DragScroll className={cn("grid grid-flow-col auto-cols-[minmax(9rem,1fr)] gap-2 overflow-x-auto px-3 pb-3", !hasHeader && "pt-3")}>
          {tiles.map((tile, index) => (
            <StatTile key={index} {...tile} />
          ))}
        </DragScroll>
      )}
      <div className="px-2">
        {subheaderSlot}
      </div>
      {/* Sections */}
      <div className="flex flex-col">{children}</div>
    </IndustrialCard>
  );
}
