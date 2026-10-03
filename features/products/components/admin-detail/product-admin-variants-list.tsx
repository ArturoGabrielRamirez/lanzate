'use client';

import { AnimatePresence, motion, type Variants } from 'framer-motion';
import { Package } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Badge } from '@/features/global/components/badge/badge';
import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { Title } from '@/features/global/components/typography/title/title';
import { Typography } from '@/features/global/components/typography/typography/typography';
import { VariantCardRow } from '@/features/products/components/admin-detail/variant-card-row';
import { PRODUCT_CARD_ROW_MESSAGES, PRODUCT_LIST_MESSAGES } from '@/features/products/constants';
import type { ProductAdminVariantsListProps } from '@/features/products/types/components';

const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.04 },
  },
};

const itemVariants: Variants = {
  hidden: { opacity: 0, y: 8 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.25, ease: [0.4, 0, 0.2, 1] },
  },
  exit: {
    opacity: 0,
    y: -8,
    transition: { duration: 0.15, ease: 'easeIn' },
  },
};

/**
 * ProductAdminVariantsList
 *
 * Displays all variants of a product using the same BaseCard row pattern
 * as ProductListContainer + ProductCardRow. No DataTable — pure BaseCard.
 */
export function ProductAdminVariantsList({ variants, storeId, productId, subdomain, excludeVariantId, canDelete }: ProductAdminVariantsListProps) {
  const t = useTranslations();

  const displayedVariants = excludeVariantId
    ? variants.filter((v) => v.id !== excludeVariantId)
    : variants;
  const totalCount = variants.length;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <Package className="size-4 text-muted-foreground" />
        <Title size="sm">{t(PRODUCT_CARD_ROW_MESSAGES.VARIANTS_TITLE)}</Title>
        <Badge variant="outline" shape="circle" className="size-5 text-xs">{displayedVariants.length}</Badge>
      </div>
      {/* Column header row — desktop only */}
      {displayedVariants.length > 0 && (
        <BaseSurface
          grainy
          rounded="md"
          variant="muted"
          padding="sm"
          className="hidden md:grid grid-cols-[2fr_1fr_1fr_1fr_120px] items-center"
        >
          <Typography variant="muted" className="text-center">{t(PRODUCT_LIST_MESSAGES.COLUMN_VARIANT)}</Typography>
          <Typography variant="muted" className="text-center border-l border-border">{t(PRODUCT_LIST_MESSAGES.COLUMN_SKU)}</Typography>
          <Typography variant="muted" className="text-center border-l border-border">{t(PRODUCT_LIST_MESSAGES.COLUMN_PRICE)}</Typography>
          <Typography variant="muted" className="text-center border-l border-border">{t(PRODUCT_LIST_MESSAGES.COLUMN_STOCK)}</Typography>
          <Typography variant="muted" className="text-center border-l border-border">{t(PRODUCT_LIST_MESSAGES.COLUMN_ACTIONS)}</Typography>
        </BaseSurface>
      )}

      {/* Variants list */}
      {displayedVariants.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border bg-muted/5 py-16">
          <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-xl bg-muted/50 ring-1 ring-border shadow-sm">
            <Package className="h-6 w-6 text-muted-foreground" />
          </div>
          <p className="text-sm font-medium text-muted-foreground">{t(PRODUCT_CARD_ROW_MESSAGES.NO_VARIANTS)}</p>
        </div>
      ) : (
        <motion.div
          variants={containerVariants}
          initial="hidden"
          animate="visible"
          className="flex flex-col gap-2"
        >
          <AnimatePresence mode="popLayout" initial={false}>
            {displayedVariants.map((variant) => (
              <motion.div
                key={variant.id}
                variants={itemVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
                layout
              >
                <VariantCardRow variant={variant} storeId={storeId} productId={productId} subdomain={subdomain} isLastVariant={totalCount === 1} canDelete={canDelete} />
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      )}
    </div>
  );
}
