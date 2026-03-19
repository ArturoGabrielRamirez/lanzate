'use client';

import { ArrowRight, MoreHorizontal, Trash2 } from 'lucide-react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';

import { Badge } from '@/features/global/components/badge/badge';
import {
  BaseCard,
  BaseCardContent,
  BaseCardFooter,
  BaseCardHeader,
} from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { INVENTORY_STATUS_MESSAGES, PRODUCT_CARD_ROW_MESSAGES } from '@/features/products/constants';
import type { VariantCardRowProps } from '@/features/products/types/components';
import {
  DropDrawer,
  DropDrawerContent,
  DropDrawerGroup,
  DropDrawerItem,
  DropDrawerSeparator,
  DropDrawerTrigger,
} from '@/features/shadcn/components/ui/dropdrawer';
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/features/shadcn/components/ui/tooltip';
import { cn } from '@/features/shadcn/utils/cn';

function getInventoryStatus(stock: number) {
  if (stock === 0) return 'OUT_OF_STOCK';
  if (stock < 10) return 'LOW_STOCK';
  return 'IN_STOCK';
}

/**
 * VariantCardRow
 *
 * Single variant displayed as a BaseCard row, mirroring the ProductCardRow pattern.
 * Columns: Variant name | SKU | Price | Stock | Actions
 */
export function VariantCardRow({ variant, storeId: _storeId, productId, subdomain }: VariantCardRowProps) {
  const t = useTranslations();

  const inventoryStatus = getInventoryStatus(variant.totalStock);

  const variantLabel =
    variant.attributeValues.length > 0
      ? variant.attributeValues.map((av) => `${av.attribute.name}: ${av.value}`).join(' / ')
      : variant.sku;

  const href = `/stores/${subdomain}/products/${productId}/variants/${variant.id}`;

  const handleDelete = () => {
    console.log('Delete variant:', variant.id);
  };

  return (
    <BaseCard
      layout="row"
      divided
      size="sm"
      variant="default"
      hover="primary"
      columnGap="none"
      className={cn(
        'rounded-lg',
        '[&>[data-slot=base-card-content]]:border-l-0',
        '[&>[data-slot=base-card-footer]]:border-l-0',
        'md:[&>[data-slot=base-card-content]]:border-l',
        'md:[&>[data-slot=base-card-footer]]:border-l',
      )}
    >
      {/* Column 1: Variant name (attr combination) */}
      <BaseCardHeader
        title={
          <Link href={href} className="hover:underline">
            {variantLabel}
          </Link>
        }
        description={variant.barcode ? `${t(PRODUCT_CARD_ROW_MESSAGES.BARCODE_LABEL)}: ${variant.barcode}` : undefined}
      />

      {/* Column 2: SKU */}
      <BaseCardContent className="hidden items-center md:flex">
        <span className="font-mono text-xs text-muted-foreground">{variant.sku}</span>
      </BaseCardContent>

      {/* Column 3: Price */}
      <BaseCardContent className="hidden items-center md:flex">
        {variant.promotionalPrice ? (
          <div className="flex flex-col">
            <span className="text-xs text-muted-foreground line-through">
              ${variant.price.toFixed(2)}
            </span>
            <span className="text-sm font-semibold text-destructive">
              ${variant.promotionalPrice.toFixed(2)}
            </span>
          </div>
        ) : (
          <span className="text-sm font-semibold">${variant.price.toFixed(2)}</span>
        )}
      </BaseCardContent>

      {/* Column 4: Stock */}
      <BaseCardContent className="hidden items-center md:flex">
        {inventoryStatus === 'OUT_OF_STOCK' ? (
          <Badge variant="destructive" size="sm">
            {t(INVENTORY_STATUS_MESSAGES.OUT_OF_STOCK)}
          </Badge>
        ) : (
          <TooltipProvider>
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="cursor-default text-sm text-foreground underline decoration-dotted">
                  {t(PRODUCT_CARD_ROW_MESSAGES.UNITS_ABBR, { count: variant.totalStock })}
                  {inventoryStatus === 'LOW_STOCK' && (
                    <Badge variant="secondary" size="sm" className="ml-2">
                      {t(INVENTORY_STATUS_MESSAGES.LOW_STOCK)}
                    </Badge>
                  )}
                </span>
              </TooltipTrigger>
              {variant.inventory.length > 0 && (
                <TooltipContent side="left">
                  <div className="flex flex-col gap-1">
                    {variant.inventory.map((inv) => (
                      <div key={inv.branchName} className="flex justify-between gap-4">
                        <span className="text-muted-foreground">{inv.branchName}</span>
                        <span className="font-medium">{t(PRODUCT_CARD_ROW_MESSAGES.UNITS_ABBR, { count: inv.quantity })}</span>
                      </div>
                    ))}
                  </div>
                </TooltipContent>
              )}
            </Tooltip>
          </TooltipProvider>
        )}
      </BaseCardContent>

      {/* Column 5 (Footer): Actions */}
      <BaseCardFooter align="end" className="hidden w-auto flex-none gap-2 md:flex">
        <Button
          size="icon"
          variant="outline"
          asChild
          aria-label={t(PRODUCT_CARD_ROW_MESSAGES.EDIT_ARIA)}
        >
          <Link href={href}>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </Button>

        <DropDrawer>
          <DropDrawerTrigger asChild>
            <Button
              size="icon"
              variant="outline"
              aria-label={t(PRODUCT_CARD_ROW_MESSAGES.MORE_ACTIONS_ARIA)}
            >
              <MoreHorizontal className="h-3.5 w-3.5" />
            </Button>
          </DropDrawerTrigger>
          <DropDrawerContent>
            <DropDrawerGroup>
              <DropDrawerItem asChild>
                <Link href={href} className="flex items-center gap-1">
                  <ArrowRight className="h-3.5 w-3.5" />
                  {t(PRODUCT_CARD_ROW_MESSAGES.EDIT_ARIA)}
                </Link>
              </DropDrawerItem>
            </DropDrawerGroup>
            <DropDrawerSeparator />
            <DropDrawerGroup>
              <DropDrawerItem variant="destructive" onClick={handleDelete}>
                <div className="flex items-center gap-1">
                  <Trash2 className="h-3.5 w-3.5 text-destructive" />
                  {t(PRODUCT_CARD_ROW_MESSAGES.DELETE)}
                </div>
              </DropDrawerItem>
            </DropDrawerGroup>
          </DropDrawerContent>
        </DropDrawer>
      </BaseCardFooter>

      {/* Mobile compact row */}
      <BaseCardContent className="flex w-full flex-none basis-full items-center justify-between gap-3 md:hidden">
        <div className="min-w-0 flex-1">
          <Link href={href} className="truncate text-sm font-semibold hover:underline block">
            {variantLabel}
          </Link>
          <div className="font-mono text-xs text-muted-foreground">{variant.sku}</div>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <span className="text-sm font-semibold">
            ${(variant.promotionalPrice ?? variant.price).toFixed(2)}
          </span>
          {inventoryStatus === 'OUT_OF_STOCK' ? (
            <Badge variant="destructive" size="sm">
              {t(INVENTORY_STATUS_MESSAGES.OUT_OF_STOCK)}
            </Badge>
          ) : (
            <span className="text-xs text-muted-foreground">{t(PRODUCT_CARD_ROW_MESSAGES.UNITS_ABBR, { count: variant.totalStock })}</span>
          )}
          <Button size="icon" variant="ghost" asChild className="h-7 w-7">
            <Link href={href}>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </Button>
        </div>
      </BaseCardContent>
    </BaseCard>
  );
}
