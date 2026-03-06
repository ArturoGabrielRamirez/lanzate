'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatError, formatSuccess } from '@/features/global/utils/format-response';
import { scanProductService } from '@/features/products/services/scan-product.service';
import type { ScanProductResult } from '@/features/products/types/scan-product.types';

/**
 * Scan Product Action
 *
 * Accepts a product photo via FormData, analyzes it with AI vision,
 * and returns structured product data (name, description, brand, price, variants).
 */
export async function scanProductAction(formData: FormData) {
  return actionWrapper<ScanProductResult>(async () => {
    const { dbUser } = await requireAuth('Iniciá sesión para escanear productos');

    const file = formData.get('file') as File | null;

    if (!file) {
      return formatError('No se recibió ninguna imagen. Intentá tomar la foto de nuevo.');
    }

    const result = await scanProductService({ file }, dbUser.id);

    return formatSuccess('Producto identificado exitosamente', result);
  });
}
