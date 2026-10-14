import GoodTeamImg from '@/features/landing/assets/good-team.svg';
import { Exhibit } from '@/features/landing/components/industrial/exhibit';
import { Reveal } from '@/features/landing/components/industrial/reveal';
import { SectionShell } from '@/features/landing/components/industrial/section-shell';
import type { IndustrialLandingContent } from '@/features/landing/types/industrial-landing.types';
import { LAYOUT_TEAM_ROUTE } from '@/features/layout/constants/routes';
import { Link } from '@/i18n/navigation';

export function TeamSection({ team }: { team: IndustrialLandingContent['team'] }) {
  return (
    <SectionShell id="equipo" eyebrow={team.eyebrow}>
      <div className="grid gap-10 md:grid-cols-[1fr_1.4fr]">
        <div className="flex flex-col gap-6">
          <Reveal>
            <h2 className="text-balance text-3xl font-semibold text-foreground md:text-4xl">
              {team.titleBefore}
              {team.titleBefore ? ' ' : ''}
              <span className="text-primary">{team.titleHighlight}</span>
              {team.titleAfter ? ' ' : ''}
              {team.titleAfter}
            </h2>
            <p className="mt-3 text-muted-foreground">{team.subtitle}</p>
          </Reveal>

          <Reveal delay={0.1}>
            <Exhibit src={GoodTeamImg} alt="" caption={team.figureCaption} />
          </Reveal>
        </div>

        <Reveal delay={0.15} className="border border-border bg-muted p-6">
          <span className="font-mono text-[11px] uppercase tracking-wide text-muted-foreground">
            {team.overlayTitle}
          </span>
          <p className="mt-1 text-sm font-medium text-foreground">{team.overlaySubtitle}</p>
          <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
            {team.body}{' '}
            <Link href={LAYOUT_TEAM_ROUTE} className="text-primary hover:text-primary/80 transition-colors">
              {team.readMoreLabel}
            </Link>
          </p>
        </Reveal>
      </div>
    </SectionShell>
  );
}
