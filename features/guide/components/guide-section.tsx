import { IndustrialCard } from '@/features/global/components/industrial-card';
import { GuideItem } from '@/features/guide/components/guide-item';
import type { GuideSection as GuideSectionType } from '@/features/guide/types/guide.types';

interface GuideSectionProps {
  section: GuideSectionType;
}

export function GuideSection({ section }: GuideSectionProps) {
  return (
    <IndustrialCard tag={section.tag}>
      <div className="px-4 py-3 border-b border-border flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold">{section.title}</h2>
        {section.hasNaviCoverage && (
          <span className="font-mono text-[10px] tracking-wide text-primary/70">
            ✦ NAVI
          </span>
        )}
      </div>

      <div>
        {section.items.map((item) => (
          <GuideItem key={item.id} item={item} />
        ))}
      </div>

      {section.comingSoonNote && (
        <div className="px-4 py-2 border-t border-border">
          <p className="font-mono text-[10px] text-muted-foreground tracking-wide">
            {section.comingSoonNote}
          </p>
        </div>
      )}
    </IndustrialCard>
  );
}
