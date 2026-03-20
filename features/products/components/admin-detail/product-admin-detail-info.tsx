'use client';

import { Copy, Edit, MoreHorizontal, Trash2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useCallback, useOptimistic, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { Badge } from '@/features/global/components/badge/badge';
import { Button } from '@/features/global/components/button/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog';
import { Text } from '@/features/global/components/typography/text/text';
import { Typography } from '@/features/global/components/typography/typography/typography';
import { deleteProductBySubdomainAction } from '@/features/products/actions/delete-product-by-subdomain.action';
import {
  PRODUCT_CARD_ROW_MESSAGES,
  PRODUCT_ERROR_MESSAGES,
  PRODUCT_STATUS_BADGE_VARIANTS,
  PRODUCT_STATUS_MESSAGES,
  PRODUCT_UI_MESSAGES,
} from '@/features/products/constants';
import type { ProductAdminDetailInfoProps } from '@/features/products/types/components';
import {
  DropDrawer,
  DropDrawerContent,
  DropDrawerGroup,
  DropDrawerItem,
  DropDrawerTrigger,
} from '@/features/shadcn/components/ui/dropdrawer';

/**
 * ProductAdminDetailInfo
 *
 * Right-column content for the admin product detail header section.
 * Shows SKU (with copy), edit link, product name, status badge, description, and flags.
 */
export function ProductAdminDetailInfo({ product, productId, subdomain }: ProductAdminDetailInfoProps) {
  const t = useTranslations();
  const router = useRouter();

  const primarySku = product.variants[0]?.sku ?? null;

  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isPendingDelete, startDeleteTransition] = useTransition();
  const [isOptimisticallyDeleting, setOptimisticDeleting] = useOptimistic(false);

  const handleCopySku = useCallback(async () => {
    if (primarySku) {
      await navigator.clipboard.writeText(primarySku);
    }
  }, [primarySku]);

  function handleDeleteProduct() {
    startDeleteTransition(async () => {
      setOptimisticDeleting(true);
      const result = await deleteProductBySubdomainAction(productId, subdomain);
      if (result.hasError) {
        toast.error(t(result.message ?? PRODUCT_ERROR_MESSAGES.DELETE_FAILED));
        return;
      }
      router.push(`/stores/${subdomain}/products`);
    });
  }

  return (
    <>
      <div className="flex flex-col gap-4">
        <div className='flex flex-col gap-2'>
          {/* Top bar: SKU + action buttons */}
          <div className="flex items-center justify-between gap-2">
            {primarySku ? (
              <div className="flex items-center gap-1.5">
                <Text size="2xs" as="span" className="font-mono">
                  SKU-{primarySku}
                </Text>
                <Button
                  size="icon-sm"
                  variant="ghost"
                  onClick={handleCopySku}
                  aria-label={t(PRODUCT_CARD_ROW_MESSAGES.COPY_SKU_ARIA)}
                >
                  <Copy className="h-3.5 w-3.5" />
                </Button>
              </div>
            ) : (
              <Text size="2xs" as="span">—</Text>
            )}

            {/* Mobile: single three-dots drawer */}
            <DropDrawer>
              <DropDrawerTrigger asChild>
                <Button size="icon-sm" variant="outline" className="md:hidden" aria-label={t(PRODUCT_CARD_ROW_MESSAGES.MORE_ACTIONS_ARIA)}>
                  <MoreHorizontal className="h-4 w-4" />
                </Button>
              </DropDrawerTrigger>
              <DropDrawerContent>
                <DropDrawerGroup>
                  <DropDrawerItem disabled>
                    <Edit className="h-3.5 w-3.5 mr-2" />
                    {t(PRODUCT_CARD_ROW_MESSAGES.EDIT)}
                  </DropDrawerItem>
                  <DropDrawerItem variant="destructive" onSelect={() => setIsDeleteOpen(true)}>
                    <Trash2 className="h-3.5 w-3.5 mr-2" />
                    {t(PRODUCT_CARD_ROW_MESSAGES.DELETE)}
                  </DropDrawerItem>
                </DropDrawerGroup>
              </DropDrawerContent>
            </DropDrawer>

            {/* Desktop: individual buttons */}
            <div className="hidden md:flex items-center gap-2">
              <Button size="sm" variant="outline" disabled>
                <Edit className="h-3.5 w-3.5" />
                {t(PRODUCT_CARD_ROW_MESSAGES.EDIT)}
              </Button>
              <Button
                size="sm"
                variant="destructive"
                onClick={() => setIsDeleteOpen(true)}
                disabled={isOptimisticallyDeleting}
              >
                <Trash2 className="h-3.5 w-3.5" />
                {t(PRODUCT_CARD_ROW_MESSAGES.DELETE)}
              </Button>
            </div>
          </div>

          {/* Product name */}
          <Typography variant="h3" as="p" weight="bold" className="leading-tight">
            {product.name}
          </Typography>

          {/* Status badge */}
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={PRODUCT_STATUS_BADGE_VARIANTS[product.status]} size="sm">
              {t(PRODUCT_STATUS_MESSAGES[product.status])}
            </Badge>

            {product.isNew && (
              <Badge variant="secondary" size="sm">
                {t(PRODUCT_UI_MESSAGES.NEW)}
              </Badge>
            )}
            {product.isFeatured && (
              <Badge variant="secondary" size="sm">
                {t(PRODUCT_UI_MESSAGES.FEATURED)}
              </Badge>
            )}
            {product.isOnSale && (
              <Badge variant="secondary" size="sm">
                {t(PRODUCT_UI_MESSAGES.ON_SALE)}
              </Badge>
            )}
          </div>
        </div>
        {/* Description */}
        {product.description && (
          <Text size="xs" as="p" className="leading-relaxed">
            {product.description}
          </Text>
        )}

        {/* Brand */}
        {product.brand && (
          <Text size="2xs" as="p">
            <span className="font-medium text-foreground">{t(PRODUCT_CARD_ROW_MESSAGES.BRAND)}:</span>{' '}
            {product.brand}
          </Text>
        )}

        {/* Variant count */}
        <Text size="2xs" as="p">
          {t(PRODUCT_CARD_ROW_MESSAGES.VARIANTS_COUNT, { count: product._count.variants })}
        </Text>
      </div>

      <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen}>
        <DialogContent size="sm">
          <DialogHeader>
            <DialogTitle>{t(PRODUCT_CARD_ROW_MESSAGES.DELETE_CONFIRM_TITLE)}</DialogTitle>
            <DialogDescription>{t(PRODUCT_CARD_ROW_MESSAGES.DELETE_CONFIRM_DESCRIPTION)}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setIsDeleteOpen(false)}
              disabled={isPendingDelete || isOptimisticallyDeleting}
            >
              {t(PRODUCT_CARD_ROW_MESSAGES.DELETE_CONFIRM_CANCEL)}
            </Button>
            <Button
              variant="destructive"
              size="sm"
              onClick={handleDeleteProduct}
              isLoading={isPendingDelete || isOptimisticallyDeleting}
            >
              {t(PRODUCT_CARD_ROW_MESSAGES.DELETE_CONFIRM_ACTION)}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
