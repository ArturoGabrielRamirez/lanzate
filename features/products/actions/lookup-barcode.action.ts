'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { lookupBarcodeService } from '@/features/products/services/lookup-barcode.service';
import type { BarcodeLookupResult } from '@/features/products/types/barcode-lookup.types';

export async function lookupBarcodeAction(barcode: string) {
  return actionWrapper<BarcodeLookupResult | null>(async () => {
    await requireAuth();
    const result = await lookupBarcodeService(barcode);
    return formatSuccess('ok', result);
  });
}
