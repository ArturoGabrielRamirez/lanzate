'use client';

import { CheckCircle2, XCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useOptimistic, useState, useTransition } from 'react';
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
import { Item } from '@/features/global/components/item/item';
import { Text } from '@/features/global/components/typography/text/text';
import { Title } from '@/features/global/components/typography/title/title';
import { useContextualMenu } from '@/features/global/hooks/use-contextual-menu';
import { deleteProductBySubdomainAction } from '@/features/products/actions/delete-product-by-subdomain.action';
import { EditProductForm } from '@/features/products/components/edit-form/edit-product-form';
import {
  PRODUCT_CARD_ROW_MESSAGES,
  PRODUCT_DETAIL_MESSAGES,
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

  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [isPendingDelete, startDeleteTransition] = useTransition();
  const [isOptimisticallyDeleting, setOptimisticDeleting] = useOptimistic(false);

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

  // Get contextual menu items using the hook (delete item only — edit handled by EditProductForm)
  const menuItems = useContextualMenu('product-detail', {
    onEdit: () => {},
    onDelete: () => setIsDeleteOpen(true),
  });

  const editMenuItem = menuItems[0];
  const EditMenuIcon = editMenuItem?.icon;

  return (
    <>
      <div className="flex flex-col gap-4">
        <div className='flex flex-col gap-2'>
          {/* Top bar: SKU + action buttons */}
          <Title className='hidden lg:inline-block'>{product.name}</Title>
          <div className="flex items-center justify-between gap-2">
            {/* {primarySku ? (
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
            )} */}

            {/* Desktop: individual buttons (mobile actions now in EntityBanner) */}
            <div className="hidden md:flex items-center gap-2">
              <EditProductForm
                productId={productId}
                storeId={product.storeId}
                trigger={
                  <Button size="sm" variant="outline">
                    {EditMenuIcon && <EditMenuIcon className="h-3.5 w-3.5" />}
                    {editMenuItem?.label}
                  </Button>
                }
              />
              {menuItems.slice(1).map((item, index) => (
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

          {/* Status badges */}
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

          {/* Config pills: Track Inventory + Allow Promotions */}
          <div className="grid grid-cols-2 gap-2">
            <Item
              layout="horizontal"
              size="sm"
              padding="sm"
              rounded="lg"
              label={t(PRODUCT_DETAIL_MESSAGES.TRACK_INVENTORY)}
              suffix={product.trackInventory
                ? <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                : <XCircle className="h-4 w-4 text-muted-foreground/40 shrink-0" />}
            />
            <Item
              layout="horizontal"
              size="sm"
              padding="sm"
              rounded="lg"
              label={t(PRODUCT_DETAIL_MESSAGES.ALLOW_PROMOTIONS)}
              suffix={product.allowPromotions
                ? <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                : <XCircle className="h-4 w-4 text-muted-foreground/40 shrink-0" />}
            />
          </div>

          {/* Type + Brand pills */}
          <div className="grid grid-cols-2 gap-2">
            <Item
              layout="horizontal"
              size="sm"
              padding="sm"
              rounded="lg"
              label={t(PRODUCT_DETAIL_MESSAGES.TYPE)}
              suffix={
                <Text size="xs" className="font-semibold">
                  {product.isDigital ? t(PRODUCT_UI_MESSAGES.DIGITAL) : t(PRODUCT_DETAIL_MESSAGES.PHYSICAL)}
                </Text>
              }
            />
            {product.brand && (
              <Item
                layout="horizontal"
                size="sm"
                padding="sm"
                rounded="lg"
                label={t(PRODUCT_CARD_ROW_MESSAGES.BRAND)}
                suffix={<Text size="xs" className="font-semibold">{product.brand}</Text>}
              />
            )}
          </div>
        </div>

        {/* Description */}
        <Text size="xs" as="p" className="leading-relaxed text-muted-foreground">
          {product.description || "No description set"}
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
