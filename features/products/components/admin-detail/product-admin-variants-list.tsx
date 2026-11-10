'use client';

import { AnimatePresence, motion, type Variants } from 'framer-motion';
import { Package, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Badge } from '@/features/global/components/badge/badge';
import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { Button } from '@/features/global/components/button/button';
import { EmptyState } from '@/features/global/components/empty-state/empty-state';
import { Title } from '@/features/global/components/typography/title/title';
import { Typography } from '@/features/global/components/typography/typography/typography';
import { VariantCardRow } from '@/features/products/components/admin-detail/variant-card-row';
import { EditProductForm } from '@/features/products/components/edit-form/edit-product-form';
import { PRODUCT_CARD_ROW_MESSAGES, PRODUCT_FORM_STEPS, PRODUCT_LIST_MESSAGES } from '@/features/products/constants';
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
export function ProductAdminVariantsList({ variants, storeId, productId, subdomain, excludeVariantId, canDelete, canEdit, canManageStock }: ProductAdminVariantsListProps) {
  const t = useTranslations();

  const displayedVariants = excludeVariantId
    ? variants.filter((v) => v.id !== excludeVariantId)
    : variants;
  const totalCount = variants.length;

  // "Agregar variante" is only for a product that already has options (a simple product has no
  // variants to add to) and for who can edit it; the variant detail page lists the others, no button there
  const canAddVariant = !!canEdit && !excludeVariantId && variants.some((v) => v.attributeValues.length > 0);

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-2">
        <Package className="size-4 text-muted-foreground" />
        <Title size="sm">{t(PRODUCT_CARD_ROW_MESSAGES.VARIANTS_TITLE)}</Title>
        <Badge variant="outline" shape="circle" className="size-5 text-xs">{displayedVariants.length}</Badge>
        {canAddVariant && (
          <div className="ml-auto">
            {/* Opens the form on the variants step with the "Nueva variante" panel already open */}
            <EditProductForm
              productId={productId}
              storeId={storeId}
              subdomain={subdomain}
              canManageStock={!!canManageStock}
              section={PRODUCT_FORM_STEPS.OPTIONS_VARIANTS}
              openAddVariant
              trigger={
                <Button type="button" variant="outline" size="sm" startIcon={<Plus className="size-4" />}>
                  {t('products.create.steps.optionsVariants.addVariant')}
                </Button>
              }
            />
          </div>
        )}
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
        <EmptyState
          size="compact"
          icon={<Package className="h-4 w-4" />}
          title={t(PRODUCT_CARD_ROW_MESSAGES.NO_VARIANTS)}
        />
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
                <VariantCardRow variant={variant} storeId={storeId} productId={productId} subdomain={subdomain} isLastVariant={totalCount === 1} canDelete={canDelete} canEdit={canEdit} canManageStock={canManageStock} />
              </motion.div>
            ))}
          </AnimatePresence>
        </motion.div>
      )}
    </div>
  );
}
