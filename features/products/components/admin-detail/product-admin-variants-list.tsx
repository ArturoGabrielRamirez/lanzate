'use client';

import { AnimatePresence, motion, type Variants } from 'framer-motion';
import { Package, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Badge } from '@/features/global/components/badge/badge';
import { Button } from '@/features/global/components/button/button';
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
export function ProductAdminVariantsList({ variants, storeId, productId, subdomain }: ProductAdminVariantsListProps) {
  const t = useTranslations();

  const handleNewVariant = () => {
    console.log('New variant for product:', productId);
  };

  return (
    <div className="flex flex-col gap-4">
      {/* Section header */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h2 className="text-base font-semibold">{t(PRODUCT_CARD_ROW_MESSAGES.VARIANTS_TITLE)}</h2>
          <Badge variant="secondary" size="sm">
            {variants.length}
          </Badge>
        </div>
        <Button size="sm" onClick={handleNewVariant} disabled>
          <Plus className="h-3.5 w-3.5 mr-1.5" />
          {t(PRODUCT_LIST_MESSAGES.NEW_VARIANT)}
        </Button>
      </div>

      {/* Column header row — desktop only, mirrors ProductListContainer header */}
      {variants.length > 0 && (
        <div className="hidden md:flex items-center rounded-lg border bg-muted/40 px-4 py-1 text-[10px] font-bold uppercase tracking-widest text-muted-foreground/80 ring-1 ring-border/50">
          <div className="flex flex-1 items-center pl-1">{t(PRODUCT_LIST_MESSAGES.COLUMN_VARIANT)}</div>
          <div className="flex flex-1 items-center justify-center">{t(PRODUCT_LIST_MESSAGES.COLUMN_SKU)}</div>
          <div className="flex flex-1 items-center justify-center">{t(PRODUCT_LIST_MESSAGES.COLUMN_PRICE)}</div>
          <div className="flex flex-1 items-center justify-center">{t(PRODUCT_LIST_MESSAGES.COLUMN_STOCK)}</div>
          <div className="flex w-25 items-center justify-end pr-2 text-right">
            {t(PRODUCT_LIST_MESSAGES.COLUMN_ACTIONS)}
          </div>
        </div>
      )}

      {/* Variants list */}
      {variants.length === 0 ? (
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
            {variants.map((variant) => (
              <motion.div
                key={variant.id}
                variants={itemVariants}
                initial="hidden"
                animate="visible"
                exit="exit"
                layout
              >
                <VariantCardRow variant={variant} storeId={storeId} productId={productId} subdomain={subdomain} isLastVariant={variants.length === 1} />
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      )}
    </div>
  );
}
