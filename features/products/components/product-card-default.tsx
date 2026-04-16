'use client';

import { ArrowUpRight, ChevronDown, Package } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Avatar } from '@/features/global/components/avatar/avatar';
import { Badge } from '@/features/global/components/badge/badge';
import { BaseCard, BaseCardContent, BaseCardExpandable, BaseCardFooter, BaseCardHeader } from '@/features/global/components/base-card';
import { Button } from '@/features/global/components/button/button';
import { PRODUCT_STATUS_MESSAGES } from '@/features/products/constants';
import type { ProductCardDefaultProps } from '@/features/products/types/components';
import { cn } from '@/features/shadcn/utils/cn';
import { Link } from '@/i18n/navigation';

export function ProductCardDefault({ product, subdomain }: ProductCardDefaultProps) {
  const t = useTranslations();
  const [expanded, setExpanded] = useState(false);

  const startingPrice = product.variants.length > 0
    ? Math.min(...product.variants.map((variant) => Number(variant.price)))
    : null;
  const totalStock = product.variants.reduce((sum, variant) => sum + variant.totalStock, 0);

  return (
    <BaseCard
      layout="column"
      size="md"
      rounded="md"
      padding="none"
      grainy
      hover="muted"
      divided
      expandable
      expanded={expanded}
      onExpandedChange={setExpanded}
      className="overflow-hidden h-full"
    >
      <BaseCardHeader
        icon={(
          <Avatar
            shape="square"
            src={product.images?.[0] ? product.images.find((image) => image.isPrimary)?.url || product.images[0].url : ''}
            alt={product.name}
            fallback={<Package className="h-5 w-5 text-muted-foreground" />}
          />
        )}
        title={(
          <Link
            href={`/stores/${subdomain}/products/${product.id}`}
            className="line-clamp-1 text-sm font-semibold hover:underline"
          >
            {product.name}
          </Link>
        )}
        description={product.brand || t('products.cardRow.noBrand')}
        action={(
          <span className="text-sm font-semibold">
            {startingPrice === null ? '—' : `$${startingPrice.toFixed(2)}`}
          </span>
        )}
      />
      <BaseCardContent className="flex items-center gap-2">
        <Badge variant="outline" size="sm">
          {t(PRODUCT_STATUS_MESSAGES[product.status])}
        </Badge>
      </BaseCardContent>
      <BaseCardExpandable>
        <div className="flex items-center justify-between px-4 py-3 border-t border-border/50 text-xs text-muted-foreground">
          <span>{product.variants.length} variants</span>
          <span>{totalStock} units</span>
        </div>
      </BaseCardExpandable>
      <BaseCardFooter align="end">
        <Button variant="outline" size="icon-sm" asChild>
          <Link href={`/stores/${subdomain}/products/${product.id}`}>
            <ArrowUpRight className="h-4 w-4" />
          </Link>
        </Button>
        <Button
          variant="outline"
          size="icon-sm"
          aria-label={expanded ? 'Collapse' : 'Expand'}
          onClick={() => setExpanded((v) => !v)}
        >
          <ChevronDown className={cn('h-4 w-4 transition-transform duration-300', expanded && 'rotate-180')} />
        </Button>
      </BaseCardFooter>
    </BaseCard>
  );
}
