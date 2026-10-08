import { z } from 'zod';

export const scanProductSchema = z.object({
  identifiedAs: z.string().describe('Breve descripción del producto identificado, e.g. "una lata de Coca-Cola 350ml"'),
  confidence: z.enum(['high', 'medium', 'low']).describe('Nivel de confianza en la identificación'),
  name: z.string().describe('Nombre comercial del producto, listo para mostrar en una tienda'),
  description: z.string().describe('Descripción del producto en 2-3 oraciones, en tono de vendedor'),
  brand: z.string().describe('Marca del producto, o cadena vacía si no se identifica'),
  estimatedPrice: z.number().nullable().describe('Precio estimado en pesos argentinos (ARS), o null si no se puede estimar'),
  suggestedVariants: z
    .array(
      z.object({
        optionName: z.string().describe('Nombre del atributo variable, e.g. "Sabor", "Tamaño", "Color"'),
        values: z.array(z.string()).describe('Valores posibles para este atributo'),
      })
    )
    .describe('Variantes posibles del producto. Array vacío si el producto no tiene variantes obvias.'),
});
