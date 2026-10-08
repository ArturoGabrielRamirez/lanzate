/**
 * AI Create Product Data Layer
 *
 * Makes the AI SDK call to generate structured product data from a text description.
 * Uses the Vercel AI Gateway (global provider) with a text model.
 */

import { google } from '@ai-sdk/google';
import { generateText, Output } from 'ai';

import { scanProductSchema } from '@/features/products/schemas/scan-product.schema';
import type { AiDataResult, AiSdkUsage, ScanProductResult } from '@/features/products/types';

/**
 * Calls the AI model with a text description and returns structured product data.
 *
 * @param description - Free-text product description provided by the seller
 */
export async function aiCreateProductData(description: string): Promise<AiDataResult<ScanProductResult>> {
  const result = await generateText({
    model: google('gemini-3.6-flash'),
    output: Output.object({ schema: scanProductSchema }),
    messages: [
      {
        role: 'user',
        content: `Generá los datos de un producto para una tienda online en Argentina basándote en la siguiente descripción del vendedor:

"${description}"

Instrucciones:
- El nombre debe ser claro y comercial (sin precios ni cantidades en el nombre)
- La descripción debe ser atractiva para el comprador, en 2-3 oraciones
- Para el precio, estimá un valor razonable en pesos argentinos (ARS) basado en el tipo de producto descrito
- El campo identifiedAs debe ser un resumen breve de lo que entendiste del producto, e.g. "una remera de algodón talle M"
- Si la descripción es vaga o insuficiente, generá los mejores datos posibles y usá confidence: "low"
- Respondé siempre en español

Reglas para suggestedVariants (MUY IMPORTANTE):
- Si el vendedor menciona múltiples tamaños, presentaciones, sabores, colores o talles, SIEMPRE generá las variantes correspondientes en suggestedVariants
- Ejemplos de cuándo generar variantes:
  * "coca chica, mediana y grande" → optionName: "Tamaño", values: ["Chica", "Mediana", "Grande"]
  * "remera en S, M, L y XL" → optionName: "Talle", values: ["S", "M", "L", "XL"]
  * "disponible en rojo y azul" → optionName: "Color", values: ["Rojo", "Azul"]
  * "sabor frutilla y chocolate" → optionName: "Sabor", values: ["Frutilla", "Chocolate"]
- Si el producto es claramente único sin variantes, dejá suggestedVariants como array vacío`,
      },
    ],
  });

  return {
    output: result.output as ScanProductResult,
    usage: ((result as unknown as { usage?: AiSdkUsage }).usage) ?? null,
  };
}
