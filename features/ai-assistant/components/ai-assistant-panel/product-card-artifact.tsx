"use client";

/**
 * ProductCardArtifact Component
 *
 * Renders an animated product confirmation card inside the chat thread after
 * a successful `create_product` or `edit_product` AI tool call.
 *
 * Design decision: The existing `ProductCard` component from
 * `features/products/components/product-card.tsx` expects a fully-populated
 * Product object with images array, variants array, and a storeSubdomain — none
 * of which are available from the AI tool result alone. Creating a simplified
 * inline confirmation card here keeps the implementation self-contained and
 * avoids an extra database round-trip inside the chat stream.
 *
 * The card displays: product name, price, stock count, and optional category.
 * Entry animation uses Framer Motion for a smooth slide-up appearance.
 */

import { Package } from 'lucide-react';
import { motion } from 'framer-motion';

import { formatCurrency } from '@/features/global/utils/format-currency';
import type { AiProductData } from '@/features/ai-assistant/types/ai-assistant.types';

interface ProductCardArtifactProps {
  product: AiProductData;
}

export function ProductCardArtifact({ product }: ProductCardArtifactProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3, ease: 'easeOut' }}
      className="mt-2 rounded-xl border border-border bg-card p-3 shadow-sm"
    >
      {/* Header row */}
      <div className="flex items-start gap-2">
        {/* Product icon placeholder */}
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-primary/10">
          <Package className="h-5 w-5 text-primary" />
        </div>

        {/* Name and category */}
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
    </motion.div>
  );
}
