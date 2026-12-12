/**
 * CreateProductMethodSelectionContent (first-time guidance, stage 4: G3)
 *
 * The product vs variant explanation is no longer a card in this dialog (it is the first dialog,
 * ProductModelDialog, which opens before it), so this screen stays as it was: five options, "Continuar"
 * and "Cancelar", and no first-time flag of its own.
 *
 * Real: intl, the dialog shell and the five options. Replaced: the AI quota action (nothing to fetch) and
 * AccessGate (it needs an access provider and only enables or disables the AI options).
 */

import { cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import { cloneElement } from 'react';

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports';
import { render } from '@/__tests__/helpers/render-with-intl';
import { Dialog } from '@/features/global/components/dialog/dialog';
import { GUIDE_IDS, guideStorageId } from '@/features/onboarding/guides/constants/guide-ids.constants';
import { clearOnboardingCompleted, isOnboardingCompleted } from '@/features/onboarding/utils/onboarding-storage';
import messages from '@/messages/es.json';

import type { ReactElement } from 'react';

mock.module('@/features/subscriptions/actions/get-ai-quota-status.action', () => ({
  getAiQuotaStatusAction: async () => ({ hasError: false, payload: { allowed: true } }),
}));
mock.module('@/features/access/components', () =>
  mockBarrelExports('features/access/components/index.ts', {
    AccessGate: ({ children, asChild: _a, permissions: _p, when: _w, mode: _m, tooltip: _t, ...rest }: Record<string, unknown> & { children: ReactElement }) => cloneElement(children, rest),
  }),
);

const { CreateProductMethodSelectionContent } = await import(
  '@/features/products/components/create-form/create-product-method-selection-content'
);

const USER = 'user-method-options';
const FLAG = guideStorageId(GUIDE_IDS.productModelDialog);
const guide = messages.onboarding.guides.productModel;
const m = messages.products.create.methodSelection;

const onContinue = mock((_method: string) => {});
const onCancel = mock(() => {});

function setup() {
  return render(
    <Dialog open>
      <CreateProductMethodSelectionContent onContinue={onContinue} onCancel={onCancel} />
    </Dialog>,
  );
}

beforeEach(() => {
  window.localStorage.clear();
  clearOnboardingCompleted(FLAG, USER);
  onContinue.mockClear();
  onCancel.mockClear();
});
afterEach(() => {
  cleanup();
  window.localStorage.clear();
  clearOnboardingCompleted(FLAG, USER);
});

describe('the five options', () => {
  it('all five labels are there (barcode, scan, AI, import, manual)', () => {
    setup();
    for (const label of [m.barcodeLabel, m.scanLabel, m.aiLabel, m.importLabel, m.manualLabel]) {
      expect(screen.getByText(label)).toBeTruthy();
    }
    expect(screen.getAllByRole('radio')).toHaveLength(5);
  });

  it('"Continuar" continues with the manual option by default', () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: m.continue }));
    expect(onContinue).toHaveBeenCalledTimes(1);
    expect(onContinue.mock.calls[0][0]).toBe('manual');
  });

  it('"Continuar" continues with the option picked', () => {
    setup();
    fireEvent.click(screen.getByText(m.importLabel));
    fireEvent.click(screen.getByRole('button', { name: m.continue }));
    expect(onContinue.mock.calls[0][0]).toBe('import');
  });

  it('"Cancelar" cancels without continuing', () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: m.cancel }));
    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onContinue).not.toHaveBeenCalled();
  });
});

describe('no product vs variant card here any more', () => {
  it('the screen has no guide card or title, and no "Crear mi primer producto" button', () => {
    setup();
    expect(screen.queryByText(guide.title)).toBeNull();
    expect(screen.queryByRole('button', { name: guide.title })).toBeNull();
    expect(screen.queryByRole('button', { name: guide.cta })).toBeNull();
    expect(screen.queryByText(messages.onboarding.guides.concept.productVariants.variantsBadge)).toBeNull();
  });

  it('"Continuar" does not write the guide flag (the dialog guide owns it)', () => {
    setup();
    fireEvent.click(screen.getByRole('button', { name: m.continue }));
    expect(isOnboardingCompleted(FLAG, USER)).toBe(false);
  });
});
