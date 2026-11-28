import { Badge } from "@/features/global/components/badge/badge";
import { DetailFigure } from "@/features/global/components/detail-summary-card/detail-figure";
import { DetailMetaList } from "@/features/global/components/detail-summary-card/detail-meta-list";
import { IndustrialCard } from "@/features/global/components/industrial-card";
import { Text } from "@/features/global/components/typography/text/text";
import { Title } from "@/features/global/components/typography/title/title";
import type { DetailSummaryCardProps } from "@/features/global/types/detail-summary-card.types";

/**
 * Full-width card at the top of an entity's detail page: what the entity is (strip), its name,
 * its state (badges), its key figures and a few facts. Everything arrives translated; each page
 * builds the props with a pure function. Data that does not exist is simply not passed.
 */
export function DetailSummaryCard({
  tag,
  rev,
  title,
  titleAccent,
  subtitle,
  chip,
  badges,
  figures,
  meta,
  className,
}: DetailSummaryCardProps) {
  const hasBadges = badges && badges.length > 0;
  const hasFigures = figures && figures.length > 0;

  return (
    <IndustrialCard tone="raised" grainy tag={tag} rev={rev} className={className} contentClassName="gap-4 p-4 sm:p-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="flex min-w-0 flex-col gap-1.5">
          <Title size="lg" className="break-words">
            {title}
            {titleAccent ? (
              <>
                {" "}
                <Text as="span" size="inherit" tone="primary" data-slot="detail-summary-accent">
                  {titleAccent}
                </Text>
              </>
            ) : null}
          </Title>
          {subtitle || chip ? (
            <div className="flex flex-wrap items-center gap-2">
              {subtitle ? <Text size="sm" tone="muted">{subtitle}</Text> : null}
              {chip ? (
                <Badge variant="muted" size="sm" data-slot="detail-summary-chip">
                  {chip}
                </Badge>
              ) : null}
            </div>
          ) : null}
        </div>
        {hasBadges ? (
          <div className="flex flex-wrap gap-2 sm:max-w-[40%] sm:flex-col sm:items-end">
            {badges.map((badge) => (
              <Badge key={badge.label} variant={badge.variant} size="sm" tooltip={badge.tooltip}>
                {badge.label}
              </Badge>
            ))}
          </div>
        ) : null}
      </div>
      {meta || hasFigures ? (
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <DetailMetaList items={meta ?? []} />
          {hasFigures ? (
            <div className="flex flex-wrap gap-x-8 gap-y-3 sm:justify-end">
              {figures.map((figure) => (
                <DetailFigure key={figure.label} {...figure} />
              ))}
            </div>
          ) : null}
        </div>
      ) : null}
    </IndustrialCard>
  );
}
