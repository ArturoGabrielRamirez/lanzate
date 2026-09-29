/**
 * Scan Product Data Layer
 *
 * Makes the AI SDK call to analyze a product photo and extract structured data.
 * Uses the Vercel AI Gateway (global provider) with a vision-capable model.
 */

import { google } from '@ai-sdk/google';
import { generateText, Output } from 'ai';

import { scanProductSchema } from '@/features/products/schemas/scan-product.schema';
import { type AiDataResult, type AiSdkUsage } from '@/features/products/types/ai-create-product.types';
import type { ScanProductResult } from '@/features/products/types/scan-product.types';

/**
 * Calls the AI model with the product image and returns structured product data.
 *
 * @param imageBuffer - Raw image data as ArrayBuffer
 * @param mimeType - IANA media type of the image (e.g. 'image/jpeg', 'image/webp')
 */
export async function scanProductData(
  imageBuffer: ArrayBuffer,
  mimeType: string
): Promise<AiDataResult<ScanProductResult>> {
  const result = await generateText({
    model: google('gemini-3.6-flash'),
    output: Output.object({ schema: scanProductSchema }),
    messages: [
      {
        role: 'user',
        content: [
          {
            type: 'image',
            image: imageBuffer,
            mediaType: mimeType,
          },
          {
            type: 'text',
            text: `Analizá esta imagen de un producto para una tienda online en Argentina.
Identificá el producto y generá los datos necesarios para crear una ficha de producto.

Instrucciones:
- El nombre debe ser claro y comercial (sin precios ni cantidades en el nombre)
- La descripción debe ser atractiva para el comprador, en 2-3 oraciones
- Si identificás variantes obvias del producto (sabores, tamaños, colores), incluilas
- Para el precio, estimá un rango razonable en ARS considerando el mercado argentino actual
- Si no podés identificar el producto con certeza, indicalo en identifiedAs y usá confidence: "low"
- Respondé siempre en español`,
          },
        ],
      },
    ],
  });

  return {
    output: result.output as ScanProductResult,
    usage: ((result as unknown as { usage?: AiSdkUsage }).usage) ?? null,
  };
}
