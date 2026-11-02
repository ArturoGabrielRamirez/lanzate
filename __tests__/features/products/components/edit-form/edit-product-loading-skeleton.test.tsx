/**
 * EditProductLoadingSkeleton Tests
 *
 * The skeleton shown while the product loads has the shape of the 4-step form that replaces it
 * (it once drew the steps of an older form), and of the single-section form when one pencil opens it.
 */

import { describe, it, expect } from 'bun:test';

import { render, screen } from '@/__tests__/helpers/render-with-intl';
import { Dialog } from '@/features/global/components/dialog/dialog';
import { EditProductLoadingSkeleton } from '@/features/products/components/edit-form/edit-product-loading-skeleton';
import { CREATE_PRODUCT_TOTAL_STEPS, PRODUCT_FORM_STEPS } from '@/features/products/constants';
import messages from '@/messages/es.json';

function renderSkeleton(section?: number) {
  return render(
    <Dialog open>
      <EditProductLoadingSkeleton section={section} />
    </Dialog>,
  );
}

const stepCircles = () => document.querySelectorAll('[role="dialog"] .size-8.rounded-full');

describe('EditProductLoadingSkeleton', () => {
  it('draws one circle per step of the form', () => {
    renderSkeleton();
    expect(stepCircles().length).toBe(CREATE_PRODUCT_TOTAL_STEPS);
  });

  it('draws no step indicator when one section is edited', () => {
    renderSkeleton(PRODUCT_FORM_STEPS.OPTIONS_VARIANTS);
    expect(stepCircles().length).toBe(0);
  });

  it('names the dialog after the section being edited', () => {
    renderSkeleton(PRODUCT_FORM_STEPS.MEDIA);
    expect(screen.getByText(messages.products.edit.dialogHeader['2'].title)).toBeTruthy();
  });
});
