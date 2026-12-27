/**
 * InstallAppButton Tests (iOS) and the instructions dialog
 *
 * iPhone Safari has no install event: the menu item always shows (unless installed) and asks the
 * parent to open the instructions dialog. The platform is set before the hook loads; `appinstalled`
 * is permanent in the module store, so that case goes last. The dialog is tested on its own: three
 * steps, the "starts without session" note and the close button.
 */

import { afterEach, describe, expect, it, mock } from 'bun:test';

import { act, cleanup, render, screen } from '@/__tests__/helpers/render-with-intl';

const IPHONE_UA =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';

Object.defineProperty(window.navigator, 'userAgent', { value: IPHONE_UA, configurable: true });
Object.defineProperty(window.navigator, 'platform', { value: 'iPhone', configurable: true });
Object.defineProperty(window.navigator, 'maxTouchPoints', { value: 5, configurable: true });

const { InstallAppButton } = await import('@/features/offline/components/install-app-button');
const { IosInstallInstructionsDialog } = await import(
  '@/features/offline/components/ios-install-instructions-dialog'
);
const { DropDrawer, DropDrawerContent } = await import('@/features/shadcn/components/ui/dropdrawer');

afterEach(cleanup);

function renderButton(onShowIosInstructions = mock(() => {})) {
  render(
    <DropDrawer open>
      <DropDrawerContent>
        <InstallAppButton onShowIosInstructions={onShowIosInstructions} />
      </DropDrawerContent>
    </DropDrawer>,
  );
  return onShowIosInstructions;
}

describe('InstallAppButton on iOS', () => {
  it('shows the item without any install event and asks the parent to open the instructions', async () => {
    const onShowIosInstructions = renderButton();

    const item = await screen.findByText('Instalar la app');
    await act(async () => {
      item.click();
    });

    expect(onShowIosInstructions).toHaveBeenCalledTimes(1);
  });

  it('is hidden once the app is installed', async () => {
    renderButton();
    await screen.findByText('Instalar la app');

    act(() => {
      window.dispatchEvent(new window.Event('appinstalled'));
    });

    expect(screen.queryByText('Instalar la app')).toBeNull();
  });
});

describe('IosInstallInstructionsDialog', () => {
  it('shows the title, the three steps and the note about starting without a session', () => {
    render(<IosInstallInstructionsDialog open onOpenChange={() => {}} />);

    expect(screen.getByText('Instalá Lanzate en tu iPhone')).toBeTruthy();
    expect(screen.getByText('1. Tocá Compartir')).toBeTruthy();
    expect(screen.getByText('2. Elegí «Agregar a inicio»')).toBeTruthy();
    expect(screen.getByText('3. Tocá Agregar')).toBeTruthy();
    expect(screen.getByText('La app instalada empieza sin sesión: tenés que entrar de nuevo.')).toBeTruthy();
    expect(screen.getByText('Si no ves «Agregar a inicio», abrí esta página en Safari.')).toBeTruthy();
  });

  it('the close button asks to close', async () => {
    const onOpenChange = mock((_open: boolean) => {});
    render(<IosInstallInstructionsDialog open onOpenChange={onOpenChange} />);

    await act(async () => {
      screen.getByRole('button', { name: 'Entendido' }).click();
    });

    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('renders nothing while closed', () => {
    render(<IosInstallInstructionsDialog open={false} onOpenChange={() => {}} />);

    expect(screen.queryByText('Instalá Lanzate en tu iPhone')).toBeNull();
  });
});
