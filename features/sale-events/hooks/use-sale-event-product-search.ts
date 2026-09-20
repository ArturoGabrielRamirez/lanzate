'use client';

/**
 * useSaleEventProductSearch
 *
 * Lazy debounced product search hook for the sale event campaign form.
 * Fires only when query.trim().length >= 2; debounce delay: 300 ms.
 *
 * Ported from the POS product search pattern (usePosProductSearch) with
 * these differences:
 *  - No branchId parameter — searches store-wide
 *  - Threshold: 2+ characters (vs POS which fires on any non-empty query)
 *  - pageSize: 25
 *
 * Returns `{ query, setQuery, results, isPending }`.
 * `results` reflects only the current search page; the form must maintain
 * selectedProductIds state independently so already-selected products
 * remain checked when they scroll out of results.
 */

import { useEffect, useRef, useState, useTransition } from 'react';

import { getProductsAction } from '@/features/products/actions/get-products.action';
import type { ProductListItem } from '@/features/products/types/product.types';

export function useSaleEventProductSearch(storeId: string) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<ProductListItem[]>([]);
  const [isPending, startTransition] = useTransition();
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);

    if (query.trim().length < 2) {
      setResults([]);
      return;
    }

    debounceRef.current = setTimeout(() => {
      startTransition(async () => {
        const result = await getProductsAction({
          storeId,
          search: query.trim(),
          status: 'ACTIVE',
          page: 1,
          pageSize: 25,
        });

        if (!result.hasError && result.payload) {
          setResults(result.payload.data);
        } else {
          setResults([]);
        }
      });
    }, 300);

    return () => {
      if (debounceRef.current) clearTimeout(debounceRef.current);
    };
  }, [query, storeId]);

  return { query, setQuery, results, isPending };
}
