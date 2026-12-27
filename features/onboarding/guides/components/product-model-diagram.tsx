'use client';

import { motion } from 'motion/react';
import { useTranslations } from 'next-intl';
import { type FocusEvent, useEffect, useState } from 'react';

import { Badge } from '@/features/global/components/badge/badge';
import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { Money } from '@/features/global/components/money/money';
import { SelectableChip } from '@/features/global/components/selectable-chip/selectable-chip';
import { Text } from '@/features/global/components/typography/text/text';
import { useReducedMotion } from '@/features/global/hooks/use-reduced-motion';
import { formatMoney } from '@/features/global/utils/format-money';
import { ConceptCaption } from '@/features/onboarding/guides/components/concept-caption';
import { ConnectorLines } from '@/features/onboarding/guides/components/connector-lines';
import { PanaSpotTile, TshirtSpot, VariantBoxSpot } from '@/features/onboarding/guides/components/pana-spots';
import { CONCEPT_DIMMED_CLASSNAME, CONCEPT_FOCUS_RING_CLASSNAME } from '@/features/onboarding/guides/constants/concept-diagram.constants';
import {
  PRODUCT_MODEL_OPTION_ON_DELAY_MS,
  PRODUCT_MODEL_OPTIONS,
  PRODUCT_MODEL_SALE_DELAY_MS,
  PRODUCT_MODEL_STEP_MS,
  PRODUCT_MODEL_STEPS,
} from '@/features/onboarding/guides/constants/product-model-diagram.constants';
import type { ProductModelOption } from '@/features/onboarding/guides/types/guides.types';
import { buildProductModelVariants } from '@/features/onboarding/guides/utils/build-product-model-variants';
import { cn } from '@/features/shadcn/utils/cn';

type Focus = 'product' | number | null;

const NO_OPTIONS: Record<ProductModelOption, boolean> = { size: false, color: false };

/**
 * Product -> its variants. The product card is what the customer sees (photo, name, description: no
 * stock of its own); the boxes below are what is sold and counted in stock. A short tour shows the simple
 * product with its single variant, then adds the size and the color one at a time (the variants split, one
 * per combination) and ends with a sale that lowers the stock of that variant only.
 *
 * Hovering, focusing or tapping the product or a variant stops the tour and explains it. Once the options
 * are shown they can be turned on and off: that leaves the tour for good (manual mode). With reduced motion
 * it starts in manual mode, with nothing moving by itself.
 */
export function ProductModelDiagram() {
  const t = useTranslations('onboarding.guides.concept.productModel');
  const reducedMotion = useReducedMotion();
  const [phase, setPhase] = useState(0);
  const [subDone, setSubDone] = useState(false);
  const [paused, setPaused] = useState(false);
  const [manual, setManual] = useState(false);
  const [manualOn, setManualOn] = useState(NO_OPTIONS);
  const [focus, setFocus] = useState<Focus>(null);

  const interactive = manual || reducedMotion;
  const autoplay = !paused && !interactive;
  const step = PRODUCT_MODEL_STEPS[phase];
  const stepIndex = (name: (typeof PRODUCT_MODEL_STEPS)[number]) => PRODUCT_MODEL_STEPS.indexOf(name);

  // In the tour, each option shows up in its own step (turned off) and turns on a moment later.
  const visible: Record<ProductModelOption, boolean> = interactive
    ? { size: true, color: true }
    : { size: phase >= stepIndex('size'), color: phase >= stepIndex('color') };
  const on: Record<ProductModelOption, boolean> = interactive
    ? manualOn
    : {
        size: phase > stepIndex('size') || (step === 'size' && subDone),
        color: phase > stepIndex('color') || (step === 'color' && subDone),
      };
  const sold = !interactive && step === 'sale' && subDone;

  useEffect(() => {
    if (!autoplay) return;
    const timers: number[] = [];
    if (step === 'size' || step === 'color') {
      timers.push(window.setTimeout(() => setSubDone(true), PRODUCT_MODEL_OPTION_ON_DELAY_MS));
    }
    if (step === 'sale') timers.push(window.setTimeout(() => setSubDone(true), PRODUCT_MODEL_SALE_DELAY_MS));
    timers.push(
      window.setTimeout(() => {
        setPhase((current) => (current + 1) % PRODUCT_MODEL_STEPS.length);
        setSubDone(false);
      }, PRODUCT_MODEL_STEP_MS[step]),
    );
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [step, autoplay]);

  const variants = buildProductModelVariants({
    on,
    singleLabel: t('singleVariant'),
    colorName: (key) => t(`colors.${key}`),
  });
  const single = variants.length === 1;
  const lastIndex = variants.length - 1;
  const stockOf = (index: number) => variants[index].stock - (sold && index === lastIndex ? 1 : 0);
  // At most two columns: a box fills the width alone, and four go 2 x 2 (they would not fit four in a row on a phone).
  const columns = single ? 1 : 2;
  const columnOf = (index: number) => index % columns;

  const point = (target: Focus) => {
    setPaused(true);
    // An option caught half way (shown but not on yet) is turned on, so no box is left half split.
    if (step === 'size' || step === 'color') setSubDone(true);
    setFocus(target);
  };
  const release = () => {
    setPaused(false);
    setFocus(null);
  };
  const releaseOnBlur = (event: FocusEvent<HTMLElement>) => {
    if (!event.currentTarget.contains(event.relatedTarget)) release();
  };
  const pointHandlers = (target: Exclude<Focus, null>) => ({
    tabIndex: 0,
    onMouseEnter: () => point(target),
    onMouseLeave: release,
    onFocus: () => point(target),
    onBlur: releaseOnBlur,
    onClick: () => point(target),
  });

  const toggleOption = (option: ProductModelOption) => {
    setManualOn({ ...on, [option]: !on[option] });
    setManual(true);
    setFocus(null);
  };

  // What is lit: the product card, the boxes (all, one or none) and the lines that reach them.
  const lit = (() => {
    if (focus === 'product') return { product: true, boxes: null };
    if (typeof focus === 'number') return { product: false, boxes: focus };
    if (interactive) return { product: true, boxes: 'all' as const };
    if (step === 'product') return { product: true, boxes: null };
    if (step === 'simple') return { product: false, boxes: 'all' as const };
    if (step === 'sale') return { product: false, boxes: lastIndex };
    return subDone ? { product: true, boxes: 'all' as const } : { product: true, boxes: null };
  })();
  const highlighting = !interactive || focus !== null;
  const boxLit = (index: number) => lit.boxes === 'all' || lit.boxes === index;
  const dimmed = (isLit: boolean) => highlighting && !isLit;

  const caption = (() => {
    if (focus === 'product') return { title: t('productTitle'), body: t('productHint') };
    if (typeof focus === 'number') {
      const variant = variants[focus];
      const values = { variant: variant.label, price: formatMoney(variant.price), stock: stockOf(focus) };
      return { title: variant.label, body: single ? t('singleVariantHint', values) : t('variantHint', values) };
    }
    if (interactive) {
      return single
        ? { title: t('idleSimpleTitle'), body: t('idleSimpleHint') }
        : { title: t('idleVariantsTitle', { count: variants.length }), body: t('idleVariantsHint') };
    }
    switch (step) {
      case 'product':
        return { title: t('productTitle'), body: t('productHint') };
      case 'simple':
        return { title: t('simpleTitle'), body: t('simpleHint') };
      case 'size':
      case 'color':
        return { title: t(`${step}Title`), body: subDone ? t(`${step}Hint`) : t('addingOption') };
      case 'sale':
        return {
          title: t('saleTitle', { variant: variants[lastIndex].label }),
          body: t('saleHint', { from: variants[lastIndex].stock, to: variants[lastIndex].stock - 1 }),
        };
    }
  })();

  return (
    <div className="flex min-w-0 flex-col">
      <Text size="eyebrow-sm">{t('customersTag')}</Text>
      <BaseSurface
        variant="primary"
        padding="sm"
        rounded="none"
        className={cn('mt-2 flex items-center gap-3 transition-opacity', dimmed(lit.product) && CONCEPT_DIMMED_CLASSNAME, CONCEPT_FOCUS_RING_CLASSNAME)}
        {...pointHandlers('product')}
      >
        <PanaSpotTile size="md">
          <TshirtSpot />
        </PanaSpotTile>
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-1.5">
            <Text size="sm" weight="medium">{t('product')}</Text>
            <Badge variant="primary" size="sm">{t('productBadge')}</Badge>
          </div>
          <Text size="caption">{t('productDescription')}</Text>
          {(visible.size || visible.color) && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {PRODUCT_MODEL_OPTIONS.filter((option) => visible[option]).map((option) => (
                <motion.span
                  key={option}
                  initial={interactive ? false : { opacity: 0, scale: 0.9, y: -4 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  transition={{ duration: 0.35 }}
                >
                  <SelectableChip
                    size="sm"
                    selected={on[option]}
                    onClick={(event) => {
                      event.stopPropagation();
                      toggleOption(option);
                    }}
                  >
                    {on[option] ? t(`options.${option}.on`) : t(`options.${option}.off`)}
                  </SelectableChip>
                </motion.span>
              ))}
            </div>
          )}
        </div>
      </BaseSurface>

      <ConnectorLines
        moving={autoplay}
        trunk={{ lit: lit.boxes !== null, stroke: 'stroke-primary' }}
        branches={Array.from({ length: columns }, (_, column) => ({
          key: `column-${column}`,
          x: single ? 50 : column === 0 ? 25 : 75,
          lit: lit.boxes === 'all' || (typeof lit.boxes === 'number' && columnOf(lit.boxes) === column),
          stroke: 'stroke-primary',
        }))}
      />

      <div className="mb-2 flex items-center gap-2">
        <Text size="eyebrow-sm">{t('shelfTag')}</Text>
        <div className="flex-1 border-t border-dashed border-border" />
        <Badge variant="muted" size="sm">{t('variantCount', { count: variants.length })}</Badge>
      </div>

      <div className={cn('grid gap-2', single ? 'grid-cols-1' : 'grid-cols-2')}>
        {variants.map((variant, index) => (
          <BaseSurface
            key={`${variants.length}-${variant.key}`}
            asChild
            variant="outline"
            padding="sm"
            rounded="none"
            className={cn(
              'min-w-0 transition-opacity',
              dimmed(boxLit(index)) && CONCEPT_DIMMED_CLASSNAME,
              sold && index === lastIndex && 'border-primary',
              CONCEPT_FOCUS_RING_CLASSNAME,
            )}
            {...pointHandlers(index)}
          >
            <motion.div
              initial={reducedMotion ? false : { opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.3, delay: index * 0.08 }}
            >
              <div className="flex min-w-0 items-center gap-1.5">
                {variant.swatch ? (
                  <span aria-hidden="true" className="size-2.5 shrink-0 rounded-full border border-border" style={{ backgroundColor: variant.swatch }} />
                ) : (
                  <PanaSpotTile size="xs">
                    <VariantBoxSpot />
                  </PanaSpotTile>
                )}
                <Text size="sm" weight="medium" truncate>{variant.label}</Text>
                {single && <Badge variant="muted" size="sm">{t('createdByLanzate')}</Badge>}
              </div>
              <div className="mt-1.5 flex flex-wrap items-baseline justify-between gap-x-2">
                <Text size="caption" as="div">
                  <Money amount={variant.price} />
                </Text>
                <Text size="2xs" tone={sold && index === lastIndex ? 'primary' : 'default'}>
                  {t('inStock', { count: stockOf(index) })}
                </Text>
              </div>
            </motion.div>
          </BaseSurface>
        ))}
      </div>

      <ConceptCaption title={caption.title} body={caption.body} live={!autoplay} />
    </div>
  );
}
