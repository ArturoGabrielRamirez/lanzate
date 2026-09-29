/**
 * WhatsApp Tools Zod Schemas
 *
 * Parameter schemas for the WhatsApp read-only AI tools.
 * Uses Zod because the AI SDK mandates it for tool parameter validation.
 * All other validation in this project uses Yup.
 */

import { z } from 'zod';

export const listProductsWhatsappSchema = z.object({
  name_filter: z
    .string()
    .optional()
    .describe('Optional partial product name to filter results (e.g. "remera").'),
});

export const listBranchesWhatsappSchema = z.object({});
