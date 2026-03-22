'use client';

import { Copy } from 'lucide-react';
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
import { Title } from '@/features/global/components/typography/title/title';
import { useContextualMenu } from '@/features/global/hooks/use-contextual-menu';
import { deleteProductBySubdomainAction } from '@/features/products/actions/delete-product-by-subdomain.action';
import {
  PRODUCT_CARD_ROW_MESSAGES,
  PRODUCT_ERROR_MESSAGES,
  PRODUCT_STATUS_BADGE_VARIANTS,
  PRODUCT_STATUS_MESSAGES,
  PRODUCT_UI_MESSAGES,
} from '@/features/products/constants';
import { ProductAdminDetailInfoProps } from '@/features/products/types/components';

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

  // Get contextual menu items using the hook
  const menuItems = useContextualMenu('product-detail', {
    onEdit: () => {
      // Edit functionality not implemented yet
    },
    onDelete: () => setIsDeleteOpen(true),
  });

  return (
    <>
      <div className="flex flex-col gap-4">
        <div className='flex flex-col gap-2'>
          {/* Description */}
          <Text size="xs" as="p" className="ld:hidden leading-relaxed text-muted-foreground">
            {product.description || "No description set"}
          </Text>
          {/* Top bar: SKU + action buttons */}
          <Title className='hidden lg:inline-block'>{product.name}</Title>
          <div className="flex items-center justify-between gap-2">
            {primarySku ? (
              <div className="flex items-center gap-1.5">
                <Text size="2xs" as="span" className="font-mono text-muted-foreground">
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
              <Text size="2xs" as="span" className="text-muted-foreground">—</Text>
            )}

            {/* Desktop: individual buttons (mobile actions now in EntityBanner) */}
            <div className="hidden md:flex items-center gap-2">
              {menuItems.map((item, index) => (
                <Button
                  key={`${item.label}-${index}`}
                  size="sm"
                  variant={item.variant === 'destructive' ? 'destructive' : 'outline'}
                  onClick={item.onSelect}
                  disabled={item.disabled || (item.variant === 'destructive' && isOptimisticallyDeleting)}
                >
                  <item.icon className="h-3.5 w-3.5" />
                  {item.label}
                </Button>
              ))}
            </div>
          </div>

          {/* Status badge */}
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={PRODUCT_STATUS_BADGE_VARIANTS[product.status]} size="md" showDot>
              {t(PRODUCT_STATUS_MESSAGES[product.status])}
            </Badge>

            {product.isNew && (
              <Badge variant="secondary" size="md" showDot>
                {t(PRODUCT_UI_MESSAGES.NEW)}
              </Badge>
            )}
            {product.isFeatured && (
              <Badge variant="secondary" size="md" showDot>
                {t(PRODUCT_UI_MESSAGES.FEATURED)}
              </Badge>
            )}
            {product.isOnSale && (
              <Badge variant="secondary" size="md" showDot>
                {t(PRODUCT_UI_MESSAGES.ON_SALE)}
              </Badge>
            )}
          </div>
        </div>
        {/* Description */}
        <Text size="xs" as="p" className="hidden lg:inline-block leading-relaxed text-muted-foreground">
          {product.description || "No description set"}
        </Text>

        {/* Brand */}
        {product.brand && (
          <Text size="sm" as="p" className="font-medium text-primary">
            {t(PRODUCT_CARD_ROW_MESSAGES.BRAND)}: {product.brand}
          </Text>
        )}

        {/* Variant count */}
        {/* <Text size="2xs" as="p">
          {t(PRODUCT_CARD_ROW_MESSAGES.VARIANTS_COUNT, { count: product._count.variants })}
        </Text> */}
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
