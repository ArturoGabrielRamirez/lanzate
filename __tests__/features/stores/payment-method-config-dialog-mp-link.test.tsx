/**
 * PaymentMethodConfigDialog: "Conectar" link (settings reorganization, stage 5)
 *
 * With Mercado Pago selected and the store without a connection (`isMpConnected === false`) the dialog
 * shows a warning with a "Conectar" link. It must go to `settings/payments` (where the connection card
 * lives now), not to `settings/payments/mp-account` (which only shows balance and payments).
 * The link needs the `subdomain` route param: it is given through the app router's params context
 * (no mock of next/navigation). Without the param (creating a store) there is no link.
 */

import { OrderPaymentMethod, SurchargeType } from '@prisma/client';
import { cleanup } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'bun:test';
import { PathParamsContext } from 'next/dist/shared/lib/hooks-client-context.shared-runtime';

import { render, screen } from '@/__tests__/helpers/render-with-intl';
import { PaymentMethodConfigDialog } from '@/features/stores/components/create-branch-form/payment-method-config-dialog';
import type { BranchPaymentMethodConfig } from '@/features/stores/types/branch-payment-methods.types';
import messages from '@/messages/es.json';

// Radix pieces (the collapsible of the advanced section) ask for requestAnimationFrame / cancelAnimationFrame, which happy-dom doesn't provide
globalThis.requestAnimationFrame ??= ((callback: FrameRequestCallback) => setTimeout(() => callback(0), 0) as unknown as number);
globalThis.cancelAnimationFrame ??= ((handle: number) => clearTimeout(handle));

const warnings = messages.store.create.branch.steps.paymentMethods.warnings;

const baseConfig: BranchPaymentMethodConfig = {
  method: OrderPaymentMethod.MERCADOPAGO,
  customKey: null,
  isEnabled: false,
  surchargeType: SurchargeType.PERCENTAGE,
  surchargeValue: 0,
  posShowCollectionCard: true,
  posShowShareButtons: true,
  posShowQr: true,
  posShowBrands: true,
};

function renderDialog({
  config = baseConfig,
  isMpConnected,
  params = { subdomain: 'lo-de-mauri' },
}: { config?: BranchPaymentMethodConfig; isMpConnected?: boolean; params?: Record<string, string> | null } = {}) {
  return render(
    <PathParamsContext.Provider value={params}>
      <PaymentMethodConfigDialog open config={config} isMpConnected={isMpConnected} onSave={() => {}} onClose={() => {}} />
    </PathParamsContext.Provider>,
  );
}

afterEach(cleanup);

describe('PaymentMethodConfigDialog: aviso de Mercado Pago sin conexión', () => {
  it('"Conectar" lleva a settings/payments (no a mp-account)', () => {
    renderDialog({ isMpConnected: false });
    const link = screen.getByRole('link', { name: warnings.connectMp });
    expect(link.getAttribute('href')).toBe('/es/stores/lo-de-mauri/settings/payments');
    expect(link.getAttribute('href')).not.toContain('mp-account');
  });

  it('con la conexión hecha no hay aviso ni enlace', () => {
    renderDialog({ isMpConnected: true });
    expect(screen.queryByTestId('mp-not-connected-notice')).toBeNull();
    expect(screen.queryByRole('link', { name: warnings.connectMp })).toBeNull();
  });

  it('con la conexión desconocida (undefined) no hay aviso', () => {
    renderDialog({ isMpConnected: undefined });
    expect(screen.queryByTestId('mp-not-connected-notice')).toBeNull();
  });

  it('sin subdominio en la ruta (alta de tienda): el aviso sale sin enlace', () => {
    renderDialog({ isMpConnected: false, params: {} });
    expect(screen.getByTestId('mp-not-connected-notice')).toBeTruthy();
    expect(screen.queryByRole('link', { name: warnings.connectMp })).toBeNull();
  });

  it('otro medio de pago (transferencia): no hay aviso de MP', () => {
    renderDialog({ config: { ...baseConfig, method: OrderPaymentMethod.TRANSFER }, isMpConnected: false });
    expect(screen.queryByTestId('mp-not-connected-notice')).toBeNull();
  });
});
