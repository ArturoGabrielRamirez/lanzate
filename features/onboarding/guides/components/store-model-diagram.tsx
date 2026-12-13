'use client';

import { motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { type FocusEvent, useEffect, useState } from 'react';

import { Badge } from '@/features/global/components/badge/badge';
import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { SwitchField } from '@/features/global/components/form/switch-field';
import { Money } from '@/features/global/components/money/money';
import { Text } from '@/features/global/components/typography/text/text';
import { useReducedMotion } from '@/features/global/hooks/use-reduced-motion';
import { ConceptCaption } from '@/features/onboarding/guides/components/concept-caption';
import { ConnectorLines } from '@/features/onboarding/guides/components/connector-lines';
import { PanaSpotTile, RegisterSpot, StoreSpot } from '@/features/onboarding/guides/components/pana-spots';
import { CONCEPT_DIMMED_CLASSNAME, CONCEPT_FOCUS_RING_CLASSNAME } from '@/features/onboarding/guides/constants/concept-diagram.constants';
import {
  STORE_MODEL_BRANCH_ITEMS,
  STORE_MODEL_CARDS_GRID_CLASSNAME,
  STORE_MODEL_LEDGER,
  STORE_MODEL_LEDGER_ROW_DELAY_S,
  STORE_MODEL_LINE_X,
  STORE_MODEL_PARTS,
  STORE_MODEL_STEP_MS,
} from '@/features/onboarding/guides/constants/store-model-diagram.constants';
import type { StoreModelBranchItem, StoreModelPart } from '@/features/onboarding/guides/types/guides.types';
import { cn } from '@/features/shadcn/utils/cn';

/**
 * Store -> branch and register, the two hanging from the store (the register belongs to the store and
 * to whoever charges, not to the branch). A short tour lights the store, then the branch and then the
 * register, each with its connector line and a hint below. Hovering, focusing or tapping a card (or a
 * spot of the branch) stops the tour and explains that one. With reduced motion nothing moves by itself:
 * it only answers to the hover, the focus or the tap. The register switch only changes the example.
 */
export function StoreModelDiagram() {
  const t = useTranslations('onboarding.guides.concept.storeBranch');
  const reducedMotion = useReducedMotion();
  const [active, setActive] = useState<StoreModelPart>('store');
  const [detail, setDetail] = useState<StoreModelBranchItem | null>(null);
  const [paused, setPaused] = useState(false);
  const [registerOn, setRegisterOn] = useState(true);

  const autoplay = !paused && !reducedMotion;
  // Without the tour and without the user pointing at something, everything is drawn at full strength.
  const highlighting = autoplay || paused;

  useEffect(() => {
    if (!autoplay) return;
    const id = window.setTimeout(() => {
      const next = (STORE_MODEL_PARTS.indexOf(active) + 1) % STORE_MODEL_PARTS.length;
      setActive(STORE_MODEL_PARTS[next]);
    }, STORE_MODEL_STEP_MS[active]);
    return () => window.clearTimeout(id);
  }, [active, autoplay]);

  const point = (part: StoreModelPart) => {
    setPaused(true);
    setActive(part);
  };
  const release = () => {
    setPaused(false);
    setDetail(null);
  };
  const releaseOnBlur = (event: FocusEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) release();
  };
  const partHandlers = (part: StoreModelPart) => ({
    tabIndex: 0,
    onMouseEnter: () => point(part),
    onMouseLeave: release,
    onFocus: () => point(part),
    onBlur: releaseOnBlur,
    onClick: () => point(part),
  });
  const dimmed = (part: StoreModelPart) => highlighting && active !== part;

  const trunkLit = !highlighting || active !== 'store';
  const branchLit = !highlighting || active === 'branch';
  const registerLit = registerOn && (!highlighting || active === 'register');
  const trunkStroke = highlighting && active === 'register' ? 'stroke-muted-foreground' : 'stroke-primary';

  const revealLedger = autoplay && active === 'register' && registerOn;
  const ledgerRows = [
    { key: 'opening', amount: STORE_MODEL_LEDGER.opening },
    { key: 'sales', amount: STORE_MODEL_LEDGER.sales },
    { key: 'supplier', amount: STORE_MODEL_LEDGER.supplier },
    { key: 'expected', amount: STORE_MODEL_LEDGER.opening + STORE_MODEL_LEDGER.sales - STORE_MODEL_LEDGER.supplier },
  ] as const;

  const caption = (() => {
    if (detail) return { title: t(`items.${detail}.name`), body: t(`items.${detail}.hint`) };
    if (!highlighting) return { title: null, body: t('exploreHint') };
    if (active === 'register' && !registerOn) return { title: t('registerOffTitle'), body: t('registerOffHint') };
    return { title: t(active), body: t(`${active}Hint`) };
  })();

  return (
    <div className="flex min-w-0 flex-col">
      <Text size="eyebrow-sm">{t('customersTag')}</Text>
      <BaseSurface
        variant="primary"
        padding="sm"
        rounded="none"
        className={cn('mt-2 flex items-center gap-3 transition-opacity', dimmed('store') && CONCEPT_DIMMED_CLASSNAME, CONCEPT_FOCUS_RING_CLASSNAME)}
        {...partHandlers('store')}
      >
        <PanaSpotTile size="md">
          <StoreSpot />
        </PanaSpotTile>
        <div className="min-w-0">
          <Text size="sm" weight="medium">{t('store')}</Text>
          <Text size="caption" mono>{t('storeUrl')}</Text>
        </div>
      </BaseSurface>

      <ConnectorLines
        moving={autoplay}
        trunk={{ lit: trunkLit, stroke: trunkStroke }}
        branches={[
          { key: 'branch', x: STORE_MODEL_LINE_X.branch, lit: branchLit, stroke: 'stroke-primary' },
          { key: 'register', x: STORE_MODEL_LINE_X.register, lit: registerLit, stroke: 'stroke-muted-foreground' },
        ]}
      />

      <div className={STORE_MODEL_CARDS_GRID_CLASSNAME}>
        <BaseSurface
          variant="outline"
          padding="sm"
          rounded="none"
          className={cn('flex min-w-0 flex-col gap-1 transition-opacity', dimmed('branch') && CONCEPT_DIMMED_CLASSNAME, CONCEPT_FOCUS_RING_CLASSNAME)}
          {...partHandlers('branch')}
        >
          <div className="flex min-w-0 flex-wrap items-center gap-1.5">
            <Text size="sm" weight="medium">{t('branch')}</Text>
            <Badge variant="primary" size="sm">{t('mainBadge')}</Badge>
          </div>
          <Text size="2xs">{t('branchSubtitle')}</Text>
          <div className="mt-1.5 grid grid-cols-3 gap-x-1 gap-y-2">
            {STORE_MODEL_BRANCH_ITEMS.map(({ key, Spot }) => (
              <div
                key={key}
                tabIndex={0}
                className={cn('flex flex-col items-center gap-1 rounded-sm', CONCEPT_FOCUS_RING_CLASSNAME)}
                onMouseEnter={() => setDetail(key)}
                onMouseLeave={() => setDetail(null)}
                onFocus={() => setDetail(key)}
                onBlur={() => setDetail(null)}
                onClick={() => setDetail(key)}
              >
                <PanaSpotTile highlighted={key === 'counter'}>
                  <Spot />
                </PanaSpotTile>
                <Text size="2xs" align="center">{t(`items.${key}.name`)}</Text>
                {key === 'counter' && <Text size="2xs" tone="primary" align="center">{t('items.counter.always')}</Text>}
              </div>
            ))}
          </div>
        </BaseSurface>

        <BaseSurface
          variant="outline"
          padding="sm"
          rounded="none"
          className={cn(
            'flex min-w-0 flex-col gap-1 transition-opacity',
            !registerOn && 'border-dashed',
            dimmed('register') && CONCEPT_DIMMED_CLASSNAME,
            CONCEPT_FOCUS_RING_CLASSNAME,
          )}
          {...partHandlers('register')}
        >
          <div className="flex items-center justify-between gap-2">
            <PanaSpotTile>
              <RegisterSpot />
            </PanaSpotTile>
            <SwitchField label={t('registerToggle')} hideLabel checked={registerOn} onCheckedChange={setRegisterOn} />
          </div>
          <div className="mt-1 flex min-w-0 flex-wrap items-center gap-1.5">
            <Text size="sm" weight="medium">{t('register')}</Text>
            <Badge variant="muted" size="sm">{t('optionalBadge')}</Badge>
          </div>
          <Text size="2xs">{t('registerSubtitle')}</Text>
          <div key={revealLedger ? 'reveal' : 'static'} className={cn('mt-1 transition-opacity', !registerOn && 'opacity-30')}>
            {ledgerRows.map((row, index) => (
              <motion.div
                key={row.key}
                initial={revealLedger ? { opacity: 0 } : false}
                animate={{ opacity: 1 }}
                transition={{ delay: (index + 0.5) * STORE_MODEL_LEDGER_ROW_DELAY_S }}
                className={cn(row.key === 'expected' && 'border-t border-border')}
              >
                <Text
                  size="2xs"
                  as="div"
                  weight={row.key === 'expected' ? 'medium' : 'inherit'}
                  className="flex items-baseline justify-between gap-1"
                >
                  <Text size="inherit" as="span" className="whitespace-nowrap">{t(`ledger.${row.key}`)}</Text>
                  <Money amount={row.amount} />
                </Text>
              </motion.div>
            ))}
          </div>
        </BaseSurface>
      </div>

      <ConceptCaption title={caption.title} body={caption.body} live={!autoplay} />
    </div>
  );
}
