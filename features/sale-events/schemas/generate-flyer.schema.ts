/**
 * Generate Flyer Validation Schema
 *
 * Yup schema for the flyer generation form.
 * Validates the optional tagline field (max 50 chars, trimmed).
 */

import * as yup from 'yup';

export const generateFlyerSchema = yup.object({
  tagline: yup
    .string()
    .trim()
    .max(50, 'La leyenda no puede superar los 50 caracteres')
    .optional(),
});

export type GenerateFlyerInput = yup.InferType<typeof generateFlyerSchema>;
