/**
 * AI Create Product Data Layer
 *
 * Makes the AI SDK call to generate structured product data from a text description.
 * Uses the Vercel AI Gateway (global provider) with a text model.
 */

import { google } from '@ai-sdk/google';
import { generateText, Output } from 'ai';

import { scanProductSchema } from '@/features/products/schemas/scan-product.schema';
import type { ScanProductResult } from '@/features/products/types/scan-product.types';

/**
 * Calls the AI model with a text description and returns structured product data.
 *
 * @param description - Free-text product description provided by the seller
 */
export async function aiCreateProductData(description: string): Promise<ScanProductResult> {
  const result = await generateText({
    model: google('gemini-2.0-flash'),
    output: Output.object({ schema: scanProductSchema }),
    messages: [
      {
        role: 'user',
        content: `Generá los datos de un producto para una tienda online en Argentina basándote en la siguiente descripción del vendedor:

"${description}"

Instrucciones:
- El nombre debe ser claro y comercial (sin precios ni cantidades en el nombre)
- La descripción debe ser atractiva para el comprador, en 2-3 oraciones
- Si podés inferir variantes del producto (sabores, tamaños, colores, talles) por la descripción, incluilas
- Para el precio, estimá un valor razonable en pesos argentinos (ARS) basado en el tipo de producto descrito
- El campo identifiedAs debe ser un resumen breve de lo que entendiste del producto, e.g. "una remera de algodón talle M"
- Si la descripción es vaga o insuficiente, generá los mejores datos posibles y usá confidence: "low"
- Respondé siempre en español`,
      },
    ],
  });

  return result.output as ScanProductResult;
}
