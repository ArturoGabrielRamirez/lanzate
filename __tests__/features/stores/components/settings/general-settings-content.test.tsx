/**
 * GeneralSettingsContent - "Pause team operations" switch (settings reorganization, stage 2)
 *
 * The switch that used to read "Store enabled" now reads "Pause team operations" and its polarity is
 * inverted: on = paused = `Store.isEnabled === false`. The form state is still `isEnabled`, so the
 * action receives `isEnabled` with the opposite value of the switch. The storefront switch is
 * independent. Texts come from the real messages (es and en); the action and toasts are mocked.
 */
import userEvent from '@testing-library/user-event';
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import { NextIntlClientProvider } from 'next-intl';

type ActionResult = { hasError: boolean; message: string; payload: null };

const mockAction = mock(
  async (_input: { storeId: string; isEnabled: boolean; storefrontEnabled: boolean }): Promise<ActionResult> => ({
    hasError: false,
    message: 'ok',
    payload: null,
  }),
);
const toastSuccess = mock((_m: string) => {});
const toastError = mock((_m: string) => {});

mock.module('@/features/stores/actions/update-store-general-settings.action', () => ({
  updateStoreGeneralSettingsAction: mockAction,
}));
mock.module('sonner', () => ({ toast: { success: toastSuccess, error: toastError } }));

import { cleanup, render, screen, waitFor } from '@/__tests__/helpers/render-with-intl';
import { GeneralSettingsContent } from '@/features/stores/components/settings/general/general-settings-content';
import en from '@/messages/en.json';
import es from '@/messages/es.json';

beforeEach(() => {
  mockAction.mockClear();
  toastSuccess.mockClear();
  toastError.mockClear();
  mockAction.mockImplementation(async () => ({ hasError: false, message: 'ok', payload: null }));
});

afterEach(() => cleanup());

function renderContent(initial: { isEnabled: boolean; storefrontEnabled: boolean }) {
  return render(<GeneralSettingsContent storeId="store-1" initialSettings={initial} />);
}

const pauseSwitch = () => screen.getByRole('switch', { name: es.store.settings.general.pauseTeam.label });
const storefrontSwitch = () => screen.getByRole('switch', { name: es.store.settings.general.storefrontEnabled.label });

describe('GeneralSettingsContent - polarity', () => {
  it('a normal store (isEnabled: true) shows the switch off', () => {
    renderContent({ isEnabled: true, storefrontEnabled: true });

    expect(pauseSwitch().getAttribute('aria-checked')).toBe('false');
  });

  it('a paused store (isEnabled: false) shows the switch on', () => {
    renderContent({ isEnabled: false, storefrontEnabled: true });

    expect(pauseSwitch().getAttribute('aria-checked')).toBe('true');
  });

  it('turning it on sends isEnabled: false and keeps storefrontEnabled', async () => {
    renderContent({ isEnabled: true, storefrontEnabled: true });

    await userEvent.click(pauseSwitch());

    await waitFor(() => expect(mockAction).toHaveBeenCalledTimes(1));
    expect(mockAction.mock.calls[0]![0]).toEqual({ storeId: 'store-1', isEnabled: false, storefrontEnabled: true });
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledTimes(1));
  });

  it('turning it off sends isEnabled: true and keeps storefrontEnabled false', async () => {
    renderContent({ isEnabled: false, storefrontEnabled: false });

    await userEvent.click(pauseSwitch());

    await waitFor(() => expect(mockAction).toHaveBeenCalledTimes(1));
    expect(mockAction.mock.calls[0]![0]).toEqual({ storeId: 'store-1', isEnabled: true, storefrontEnabled: false });
  });

  it('if the action fails the switch goes back and the error toast shows', async () => {
    mockAction.mockImplementation(async () => ({ hasError: true, message: 'boom', payload: null }));
    renderContent({ isEnabled: true, storefrontEnabled: true });

    await userEvent.click(pauseSwitch());

    await waitFor(() => expect(toastError).toHaveBeenCalledWith(es.store.settings.general.saveError));
    await waitFor(() => expect(pauseSwitch().getAttribute('aria-checked')).toBe('false'));
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it('the storefront switch does not change isEnabled', async () => {
    renderContent({ isEnabled: false, storefrontEnabled: true });

    await userEvent.click(storefrontSwitch());

    await waitFor(() => expect(mockAction).toHaveBeenCalledTimes(1));
    expect(mockAction.mock.calls[0]![0]).toEqual({ storeId: 'store-1', isEnabled: false, storefrontEnabled: false });
    // The pause switch stays on (still paused).
    expect(pauseSwitch().getAttribute('aria-checked')).toBe('true');
  });
});

describe('GeneralSettingsContent - texts', () => {
  it('es: label and description come from messages, no "Tienda habilitada"', () => {
    const { container } = renderContent({ isEnabled: true, storefrontEnabled: true });

    expect(container.textContent).toContain(es.store.settings.general.pauseTeam.label);
    expect(container.textContent).toContain(es.store.settings.general.pauseTeam.description);
    expect(container.textContent).toContain('Pausar operaciones del equipo');
    expect(container.textContent).not.toContain('Tienda habilitada');
  });

  it('en: label comes from the English messages', () => {
    const { container } = render(
      <NextIntlClientProvider locale="en" messages={en} timeZone="UTC">
        <GeneralSettingsContent storeId="store-1" initialSettings={{ isEnabled: true, storefrontEnabled: true }} />
      </NextIntlClientProvider>,
    );

    expect(container.textContent).toContain('Pause team operations');
    expect(container.textContent).not.toContain('Store enabled');
    expect(screen.getByRole('switch', { name: 'Pause team operations' })).toBeTruthy();
  });
});
