'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatError, formatSuccess } from '@/features/global/utils/format-response';
import { aiCreateProductService } from '@/features/products/services/ai-create-product.service';
import type { ScanProductResult } from '@/features/products/types/scan-product.types';

/**
 * AI Create Product Action
 *
 * Accepts a free-text product description via FormData, generates structured
 * product data using AI, and returns it for pre-filling the creation form.
 */
export async function aiCreateProductAction(formData: FormData) {
  return actionWrapper<ScanProductResult>(async () => {
    await requireAuth('Iniciá sesión para usar la creación con IA');

    const description = formData.get('description') as string | null;

    if (!description?.trim()) {
      return formatError('Describí tu producto para continuar.');
    }

    const result = await aiCreateProductService({ description: description.trim() });

    return formatSuccess('Producto generado exitosamente', result);
  });
}
