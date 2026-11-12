'use client';

import { useTranslations } from 'next-intl';
import { useCallback, useState } from 'react';
import { toast } from 'sonner';

import { getImportedDraftIdsAction } from '@/features/product-import/actions/get-imported-draft-ids.action';
import { clearImportedDraftIds } from '@/features/product-import/utils/imported-drafts-storage';
import { bulkUpdateProductsAction } from '@/features/products/actions/bulk-update-products.action';
import { useRouter } from '@/i18n/navigation';

/**
 * "Activar todos": activates the products of the last import that are still drafts. The ids come from the
 * browser; the server says which are still drafts first, so a product archived or deleted since stays as it is.
 */
export function useActivateImportedDrafts(storeId: string) {
  const t = useTranslations('productImport.ui');
  const router = useRouter();
  const [isActivating, setIsActivating] = useState(false);
  /** How many products the last activation turned on; null until one succeeds. */
  const [activatedCount, setActivatedCount] = useState<number | null>(null);

  const activate = useCallback(
    async (productIds: string[]): Promise<boolean> => {
      setIsActivating(true);
      try {
        const drafts = await getImportedDraftIdsAction(storeId, productIds);
        if (drafts.hasError || !drafts.payload) {
          toast.error(t('activateError'));
          return false;
        }

        const { draftIds } = drafts.payload;
        if (draftIds.length > 0) {
          const result = await bulkUpdateProductsAction(draftIds, storeId, { type: 'activate' });
          if (result.hasError) {
            toast.error(t('activateError'));
            return false;
          }
        }

        clearImportedDraftIds(storeId);
        setActivatedCount(draftIds.length);
        toast.success(t('activated', { count: draftIds.length }));
        router.refresh();
        return true;
      } finally {
        setIsActivating(false);
      }
    },
    [router, storeId, t]
  );

  return { activate, isActivating, activatedCount };
}
