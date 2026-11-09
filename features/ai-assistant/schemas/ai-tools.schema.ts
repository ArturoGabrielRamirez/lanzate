/**
 * AI Tools Zod Schemas
 *
 * Parameter schemas for the AI write tools (create_product, edit_product).
 * Uses Zod because the AI SDK mandates Zod for tool parameter validation.
 * All other validation in this project uses Yup.
 */

import { z } from 'zod';

export const listProductsSchema = z.object({
  name_filter: z
    .string()
    .optional()
    .describe('Optional partial product name to filter results (e.g. "encendedor").'),
});

export const createProductSchema = z.object({
  name: z.string().describe('The product name.'),
  price: z.number().positive().describe('The product price in the store currency.'),
  stock: z.number().int().nonnegative().describe('Initial stock quantity.'),
  category: z.string().optional().describe('Optional product category or brand.'),
  description: z.string().optional().describe('Optional product description.'),
  branchId: z
    .string()
    .optional()
    .describe(
      'ID of the branch that receives the initial stock. Only needed when the store has more than one branch: if the user did not say which one, call the tool without it and the tool answers with the question to ask. Never invent an ID.',
    ),
});

export const editProductSchema = z.object({
  productId: z.string().describe('The ID of the product to edit.'),
  name: z.string().optional().describe('New product name.'),
  price: z.number().positive().optional().describe('New product price.'),
  stock: z.number().int().nonnegative().optional().describe('New stock quantity.'),
  category: z.string().optional().describe('New product category or brand.'),
  description: z.string().optional().describe('New product description.'),
});
