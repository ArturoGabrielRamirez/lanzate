'use client';

import { Activity, GitBranch, Package, Truck } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { ProductAdminDetailHeader } from '@/features/products/components/admin-detail/product-admin-detail-header';
import { ProductAdminVariantsList } from '@/features/products/components/admin-detail/product-admin-variants-list';
import { PRODUCT_DETAIL_MESSAGES } from '@/features/products/constants';
import type { ProductAdminDetailContentProps } from '@/features/products/types/components';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/features/shadcn/components/ui/tabs';

const TRIGGER_CLASS =
  'flex items-center gap-1.5 rounded-none border-b-2 border-transparent px-3 py-2.5 text-sm font-medium data-[state=active]:border-primary data-[state=active]:bg-transparent data-[state=active]:text-foreground data-[state=active]:shadow-none';

/**
 * ProductAdminDetailContent
 *
 * Main layout for the admin product detail page:
 * 1. Header section — image gallery (left) + product info (right)
 * 2. Tabbed section — Variantes, Envío/Digital, Sucursales, Actividad
 */
export function ProductAdminDetailContent({ product }: ProductAdminDetailContentProps) {
  const t = useTranslations();

  return (
    <div className="flex flex-col gap-8">
      {/* Header: images + info */}
      <ProductAdminDetailHeader product={product} />

      {/* Tabbed sections */}
      <Tabs defaultValue="variants">
        <TabsList className="w-full justify-start rounded-none border-b bg-transparent p-0 h-auto">
          <TabsTrigger value="variants" className={TRIGGER_CLASS}>
            <Package className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">{t(PRODUCT_DETAIL_MESSAGES.TAB_VARIANTS)}</span>
            {product._count.variants > 0 && (
              <span className="rounded-full bg-muted px-1.5 py-0.5 text-[10px] font-semibold tabular-nums">
                {product._count.variants}
              </span>
            )}
          </TabsTrigger>

          <TabsTrigger value="shipping" className={TRIGGER_CLASS}>
            <Truck className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">{t(PRODUCT_DETAIL_MESSAGES.TAB_SHIPPING)}</span>
          </TabsTrigger>

          <TabsTrigger value="branches" className={TRIGGER_CLASS}>
            <GitBranch className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">{t(PRODUCT_DETAIL_MESSAGES.TAB_BRANCHES)}</span>
          </TabsTrigger>

          <TabsTrigger value="activity" className={TRIGGER_CLASS}>
            <Activity className="h-4 w-4 shrink-0" />
            <span className="hidden sm:inline">{t(PRODUCT_DETAIL_MESSAGES.TAB_ACTIVITY)}</span>
          </TabsTrigger>
        </TabsList>

        {/* Variants tab */}
        <TabsContent value="variants" className="mt-6">
          <ProductAdminVariantsList
            variants={product.variants}
            storeId={product.storeId}
            productId={product.id}
          />
        </TabsContent>

        {/* Placeholder tabs */}
        <TabsContent value="shipping" className="mt-6">
          <div className="flex items-center justify-center rounded-xl border border-dashed border-border bg-muted/5 py-16">
            <p className="text-sm text-muted-foreground">{t(PRODUCT_DETAIL_MESSAGES.COMING_SOON)}</p>
          </div>
        </TabsContent>

        <TabsContent value="branches" className="mt-6">
          <div className="flex items-center justify-center rounded-xl border border-dashed border-border bg-muted/5 py-16">
            <p className="text-sm text-muted-foreground">{t(PRODUCT_DETAIL_MESSAGES.COMING_SOON)}</p>
          </div>
        </TabsContent>

        <TabsContent value="activity" className="mt-6">
          <div className="flex items-center justify-center rounded-xl border border-dashed border-border bg-muted/5 py-16">
            <p className="text-sm text-muted-foreground">{t(PRODUCT_DETAIL_MESSAGES.COMING_SOON)}</p>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
