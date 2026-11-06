/**
 * EditProductLoadingSkeleton Tests
 *
 * The skeleton shown while the product loads has the shape of the 4-step form that replaces it
 * (it once drew the steps of an older form), and of the single-section form when one pencil opens it.
 */

import { afterEach, describe, it, expect } from 'bun:test';

import { cleanup, render, screen } from '@/__tests__/helpers/render-with-intl';
import { Dialog, DialogContent } from '@/features/global/components/dialog/dialog';
import { EditProductLoadingSkeleton } from '@/features/products/components/edit-form/edit-product-loading-skeleton';
import { CREATE_PRODUCT_TOTAL_STEPS, PRODUCT_FORM_STEPS } from '@/features/products/constants';
import { EDIT_PRODUCT_SKELETON_GENERIC_FIELDS } from '@/features/products/constants/create-product-form';
import messages from '@/messages/es.json';

function renderSkeleton(section?: number) {
  return render(
    <Dialog open>
      <DialogContent size="xl">
        <EditProductLoadingSkeleton section={section} />
      </DialogContent>
    </Dialog>,
  );
}

const stepCircles = () => document.querySelectorAll('[role="dialog"] [data-slot="step-circle"]');

afterEach(() => {
  cleanup();
});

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

  it('draws the photo grid with its dashed upload zone for the images section', () => {
    renderSkeleton(PRODUCT_FORM_STEPS.MEDIA);
    expect(document.querySelectorAll('[role="dialog"] .aspect-square').length).toBe(2);
    expect(document.querySelector('[role="dialog"] .border-dashed')).toBeTruthy();
  });

  it('draws a short set of fields for the other sections', () => {
    renderSkeleton(PRODUCT_FORM_STEPS.OPTIONS_VARIANTS);
    expect(document.querySelectorAll('[role="dialog"] .space-y-2').length).toBe(EDIT_PRODUCT_SKELETON_GENERIC_FIELDS);
    expect(document.querySelector('[role="dialog"] .aspect-square')).toBeNull();
  });
});
