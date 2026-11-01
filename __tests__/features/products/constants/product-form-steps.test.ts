/**
 * PRODUCT_FORM_STEPS tests
 *
 * Three pencils of the product detail asked for step 5 of a form that has 4 steps, and the form
 * silently opened on step 1. The steps now have names, and these tests keep them inside the form.
 */

import { describe, it, expect } from 'bun:test';

import { CREATE_PRODUCT_TOTAL_STEPS, PRODUCT_FORM_STEPS } from '@/features/products/constants';

describe('PRODUCT_FORM_STEPS', () => {
  const steps: number[] = Object.values(PRODUCT_FORM_STEPS);

  it('has one number per step of the form, from 1 to the total', () => {
    expect([...steps].sort((a, b) => a - b)).toEqual(Array.from({ length: CREATE_PRODUCT_TOTAL_STEPS }, (_, index) => index + 1));
  });

  it('never points past the last step, which the form would ignore', () => {
    for (const step of steps) {
      expect(step).toBeGreaterThanOrEqual(1);
      expect(step).toBeLessThanOrEqual(CREATE_PRODUCT_TOTAL_STEPS);
    }
  });
});
