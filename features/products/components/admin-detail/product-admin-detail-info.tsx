'use client';

import { Building2, CheckCircle2, MoreHorizontal, Package, Percent, Warehouse, XCircle } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useOptimistic, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { Badge } from '@/features/global/components/badge/badge';
import { BaseCard, BaseCardContent, BaseCardFooter, BaseCardHeader } from '@/features/global/components/base-card';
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
import { useIsMobile } from '@/features/global/hooks/use-mobile';
import { deleteProductBySubdomainAction } from '@/features/products/actions/delete-product-by-subdomain.action';
import { EditProductForm } from '@/features/products/components/edit-form/edit-product-form';
import {
  PRODUCT_CARD_ROW_MESSAGES,
  PRODUCT_DETAIL_MESSAGES,
  PRODUCT_ERROR_MESSAGES,
  PRODUCT_UI_MESSAGES,
} from '@/features/products/constants';
import { ProductAdminDetailInfoProps } from '@/features/products/types/components';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from '@/features/shadcn/components/ui/drawer';
import { cn } from '@/features/shadcn/utils/cn';

/**
 * ProductAdminDetailInfo
 *
 * Right-column content for the admin product detail header section.
 * Shows SKU (with copy), edit link, product name, status badge, description, and flags.
 */
export function ProductAdminDetailInfo({ product, productId, subdomain }: ProductAdminDetailInfoProps) {
  const t = useTranslations();
  const router = useRouter();
  const isMobile = useIsMobile();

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
    onEdit: () => { },
    onDelete: () => setIsDeleteOpen(true),
  });

  const editMenuItem = menuItems[0];
  const EditMenuIcon = editMenuItem?.icon;

  return (
    <BaseCard grainy rounded={"md"} size={isMobile ? "sm" : "lg"} padding={"none"}>
      <BaseCardHeader
        title={(
          <Title>
            {product.name}
          </Title>
        )}
        action={`${product.variants.length} variants`}
      />
      <BaseCardContent className='py-0 flex flex-col gap-4'>
        {/* Description */}
        <Text size="base" as="p" className='text-muted-foreground'>
          {product.description || "No description set"}
        </Text>

        {product.attributes.length > 0 ? (
          <div className="flex flex-col gap-3">
            {product.attributes.map((attr) => (
              <div key={attr.id} className="flex flex-col gap-1.5">
                <Text size="2xs" className="text-muted-foreground">
                  {attr.name}
                </Text>
                <div className="flex flex-wrap gap-1.5">
                  {attr.values.map((val) => (
                    <Badge key={val.id} variant="outline" size="sm">
                      {val.value}
                    </Badge>
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <Text size="xs" className="text-muted-foreground">—</Text>
        )}

        <div className='flex flex-col gap-2'>
          <div className="grid grid-cols-2 gap-2">
            <Item
              layout="horizontal"
              hover={"primary"}
              size="sm"
              padding="sm"
              rounded="md"
              variant={"outline"}
              icon={<Package className="h-4 w-4" />}
              iconVariant='primary'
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
                hover={"primary"}
                variant={"outline"}
                size="sm"
                padding="sm"
                rounded="md"
                icon={<Building2 className="h-4 w-4" />}
                iconVariant='primary'
                label={t(PRODUCT_CARD_ROW_MESSAGES.BRAND)}
                suffix={<Text size="xs" className="font-semibold">{product.brand}</Text>}
              />
            )}
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Item
              layout="horizontal"
              hover={"primary"}
              variant="outline"
              size="sm"
              padding="sm"
              rounded="md"
              icon={<Warehouse className="h-4 w-4" />}
              iconVariant='primary'
              label={t(PRODUCT_DETAIL_MESSAGES.TRACK_INVENTORY)}
              suffix={product.trackInventory
                ? <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                : <XCircle className="h-4 w-4 text-muted-foreground/40 shrink-0" />}
            />
            <Item
              layout="horizontal"
              hover={"primary"}
              size="sm"
              padding="sm"
              rounded="md"
              variant={"outline"}
              icon={<Percent className="h-4 w-4" />}
              iconVariant='primary'
              label={t(PRODUCT_DETAIL_MESSAGES.ALLOW_PROMOTIONS)}
              suffix={product.allowPromotions
                ? <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                : <XCircle className="h-4 w-4 text-muted-foreground/40 shrink-0" />}
            />
          </div>
        </div>
      </BaseCardContent>
      <BaseCardFooter align='end'>
        {/* Desktop: two full buttons */}
        <div className="hidden md:flex gap-2">
          <EditProductForm
            productId={productId}
            storeId={product.storeId}
            trigger={
              <Button>
                {EditMenuIcon && <EditMenuIcon className="h-3.5 w-3.5" />}
                {editMenuItem?.label}
              </Button>
            }
          />
          {menuItems.slice(1).map((item, index) => (
            <Button
              key={`${item.label}-${index}`}
              variant={item.variant === 'destructive' ? 'destructive' : 'outline'}
              onClick={item.onSelect}
              disabled={item.disabled || (item.variant === 'destructive' && isOptimisticallyDeleting)}
              className={cn(item.variant === "destructive" && "border border-destructive")}
            >
              <item.icon className="h-3.5 w-3.5" />
              {item.label}
            </Button>
          ))}
        </div>

        {/* Mobile: three-dot button → drawer */}
        <div className="md:hidden">
          <Drawer>
            <DrawerTrigger asChild>
              <Button variant="outline" size="icon">
                <MoreHorizontal className="h-4 w-4" />
              </Button>
            </DrawerTrigger>
            <DrawerContent>
              <DrawerHeader>
                <DrawerTitle>{product.name}</DrawerTitle>
              </DrawerHeader>
              <div className="flex flex-col gap-2 p-4">
                <EditProductForm
                  productId={productId}
                  storeId={product.storeId}
                  trigger={
                    <Button variant="outline" className="w-full justify-start">
                      {EditMenuIcon && <EditMenuIcon className="h-4 w-4" />}
                      {editMenuItem?.label}
                    </Button>
                  }
                />
                {menuItems.slice(1).map((item, index) => (
                  <DrawerClose asChild key={`${item.label}-${index}`}>
                    <Button
                      variant={item.variant === 'destructive' ? 'destructive' : 'outline'}
                      className={cn("w-full justify-start", item.variant === "destructive" && "border border-destructive")}
                      onClick={item.onSelect}
                      disabled={item.disabled || (item.variant === 'destructive' && isOptimisticallyDeleting)}
                    >
                      <item.icon className="h-4 w-4" />
                      {item.label}
                    </Button>
                  </DrawerClose>
                ))}
              </div>
            </DrawerContent>
          </Drawer>
        </div>
      </BaseCardFooter>
      <Dialog open={isDeleteOpen} onOpenChange={setIsDeleteOpen} responsive='drawer-mobile'>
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
    </BaseCard>
  );
}
