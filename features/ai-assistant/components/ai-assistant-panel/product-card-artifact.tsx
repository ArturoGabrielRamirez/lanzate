"use client";

/**
 * ProductCardArtifact Component
 *
 * Renders an animated product confirmation card inside the chat thread after
 * a successful `create_product` or `edit_product` AI tool call.
 *
 * When `storeSubdomain` is provided the card is clickable and opens the product's
 * edit page in a new tab (to avoid losing chat context in the current window).
 */

import { ExternalLink, Package } from 'lucide-react';
import { motion } from 'framer-motion';
import { useLocale } from 'next-intl';

import { formatCurrency } from '@/features/global/utils/format-currency';
import type { AiProductData } from '@/features/ai-assistant/types/ai-assistant.types';

interface ProductCardArtifactProps {
  product: AiProductData;
  storeSubdomain?: string;
}

export function ProductCardArtifact({ product, storeSubdomain }: ProductCardArtifactProps) {
  const locale = useLocale();
  const productUrl = storeSubdomain
    ? `/${locale}/stores/${storeSubdomain}/products/${product.id}`
    : null;

  const inner = (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      className="mt-2 rounded-xl border border-border bg-card p-3 shadow-sm"
    >
      {/* Header row */}
      <div className="flex items-start gap-2">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
          <Package className="h-5 w-5 text-primary" />
        </div>

        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-foreground">
            {product.name}
          </p>
          {product.category && (
            <p className="truncate text-xs text-muted-foreground">
              {product.category}
            </p>
          )}
        </div>

        {productUrl && (
          <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground mt-0.5" />
        )}
      </div>

      {/* Price and stock row */}
      <div className="mt-2 flex items-center justify-between">
        <span className="text-base font-bold text-primary">
          {formatCurrency(product.price)}
        </span>
        <span className="text-xs text-muted-foreground">
          {`Stock: ${product.stock}`}
        </span>
      </div>

      {productUrl && (
        <p className="mt-1.5 text-[10px] text-muted-foreground">
          Clic para abrir en nueva pestaña
        </p>
      )}
    </motion.div>
  );

  if (!productUrl) return inner;

  return (
    <a
      href={productUrl}
      target="_blank"
      rel="noopener noreferrer"
      className="block hover:opacity-90 transition-opacity"
      aria-label={`Ver producto ${product.name}`}
    >
      {inner}
    </a>
  );
}
