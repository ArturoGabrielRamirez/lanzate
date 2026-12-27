/**
 * StoreThemesManager (settings reorganization, stage 8)
 *
 * The toasts of activate / duplicate / delete (success and error) and the "Saved themes" title come from
 * `store.settings.appearance` messages (es and en). The duplicated theme name stays `${name} (copia)` whatever
 * the language (it is saved in the database, so it must not depend on the locale of whoever duplicates).
 * Only the three theme actions and sonner are mocked.
 */
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test';
import { NextIntlClientProvider } from 'next-intl';

type ActionResult = { hasError: boolean; message: string; payload: unknown };

const ok = (payload: unknown = null): ActionResult => ({ hasError: false, message: 'ok', payload });
const fail = (): ActionResult => ({ hasError: true, message: 'boom', payload: null });

const activateAction = mock(async (..._args: unknown[]): Promise<ActionResult> => ok());
const createAction = mock(async (..._args: unknown[]): Promise<ActionResult> => ok());
const deleteAction = mock(async (..._args: unknown[]): Promise<ActionResult> => ok());
const toastSuccess = mock((_m: string) => {});
const toastError = mock((_m: string) => {});

mock.module('@/features/stores/actions/activate-store-theme.action', () => ({ activateStoreThemeAction: activateAction }));
mock.module('@/features/stores/actions/create-store-theme.action', () => ({ createStoreThemeAction: createAction }));
mock.module('@/features/stores/actions/delete-store-theme.action', () => ({ deleteStoreThemeAction: deleteAction }));
mock.module('sonner', () => ({ toast: { success: toastSuccess, error: toastError } }));

import { cleanup, fireEvent, render, waitFor, within } from '@/__tests__/helpers/render-with-intl';
import { StoreThemesManager } from '@/features/stores/components/settings/appearance/store-themes-manager';
import en from '@/messages/en.json';
import es from '@/messages/es.json';

import type { StoreTheme } from '@prisma/client';

const MESSAGES = { es, en };
type Locale = 'es' | 'en';

function themeOf(id: string, name: string, isActive: boolean): StoreTheme {
  return {
    id,
    storeId: 'store-1',
    name,
    isActive,
    primaryColor: '#111111',
    backgroundColor: '#ffffff',
    textColor: '#000000',
    borderRadius: 'lg',
    fontFamily: 'serif',
    headerLayout: 'center',
    showHeaderLogo: false,
    showFooter: false,
    homeSections: null,
    createdAt: new Date(0),
    updatedAt: new Date(0),
  };
}

beforeEach(() => {
  for (const m of [activateAction, createAction, deleteAction, toastSuccess, toastError]) m.mockClear();
  activateAction.mockImplementation(async () => ok());
  createAction.mockImplementation(async () => ok(themeOf('copy-1', 'Oscuro (copia)', false)));
  deleteAction.mockImplementation(async () => ok());
});

afterEach(() => cleanup());

function renderManager(locale: Locale) {
  const themes = [themeOf('t1', 'Oscuro', true), themeOf('t2', 'Claro', false)];
  return render(
    <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]} timeZone="UTC">
      <StoreThemesManager subdomain="lo-de-mauri" initialThemes={themes} />
    </NextIntlClientProvider>,
  );
}

const card = MESSAGES;

describe.each(['es', 'en'] as const)('StoreThemesManager (%s)', (locale) => {
  const page = card[locale].store.settings.appearance;
  const themeCard = card[locale].store.appearance.themeCard;

  it('shows the saved-themes title from messages', () => {
    const { getByText } = renderManager(locale);
    expect(getByText(page.savedThemes)).toBeTruthy();
  });

  it('activate ok: calls the action and shows the success toast', async () => {
    const { getByText } = renderManager(locale);
    fireEvent.click(getByText(themeCard.activate));
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith(page.toasts.activateSuccess));
    expect(activateAction).toHaveBeenCalledWith('lo-de-mauri', 't2');
    expect(toastError).not.toHaveBeenCalled();
  });

  it('activate error: shows the error toast', async () => {
    activateAction.mockImplementation(async () => fail());
    const { getByText } = renderManager(locale);
    fireEvent.click(getByText(themeCard.activate));
    await waitFor(() => expect(toastError).toHaveBeenCalledWith(page.toasts.activateError));
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it('duplicate ok: success toast and the copy is appended to the list', async () => {
    const { getAllByText, findByText } = renderManager(locale);
    fireEvent.click(getAllByText(themeCard.duplicate)[0]);
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith(page.toasts.duplicateSuccess));
    expect(await findByText('Oscuro (copia)')).toBeTruthy();
  });

  it('duplicate error: shows the error toast', async () => {
    createAction.mockImplementation(async () => fail());
    const { getAllByText } = renderManager(locale);
    fireEvent.click(getAllByText(themeCard.duplicate)[0]);
    await waitFor(() => expect(toastError).toHaveBeenCalledWith(page.toasts.duplicateError));
    expect(toastSuccess).not.toHaveBeenCalled();
  });

  it('duplicate sends the name as `<name> (copia)` regardless of the language, copying the theme fields', async () => {
    const { getAllByText } = renderManager(locale);
    fireEvent.click(getAllByText(themeCard.duplicate)[1]);
    await waitFor(() => expect(createAction).toHaveBeenCalledTimes(1));
    const [subdomain, input] = createAction.mock.calls[0] as [string, Record<string, unknown>];
    expect(subdomain).toBe('lo-de-mauri');
    expect(input.name).toBe('Claro (copia)');
    expect(input).toMatchObject({
      primaryColor: '#111111',
      backgroundColor: '#ffffff',
      textColor: '#000000',
      borderRadius: 'lg',
      fontFamily: 'serif',
      headerLayout: 'center',
      showHeaderLogo: false,
      showFooter: false,
    });
  });

  it('delete ok: confirm dialog (localized), the action runs and the success toast shows', async () => {
    const { getAllByText, findByRole } = renderManager(locale);
    fireEvent.click(getAllByText(themeCard.delete)[1]);
    const dialog = await findByRole('dialog');
    expect(dialog.textContent).toContain(themeCard.deleteConfirmTitle.replace('{name}', 'Claro'));
    expect(dialog.textContent).toContain(themeCard.deleteConfirmDescription);
    fireEvent.click(within(dialog).getByText(themeCard.deleteConfirmAction));
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith(page.toasts.deleteSuccess));
    expect(deleteAction).toHaveBeenCalledWith('lo-de-mauri', 't2');
  });

  it('delete error: shows the error toast', async () => {
    deleteAction.mockImplementation(async () => fail());
    const { getAllByText, findByRole } = renderManager(locale);
    fireEvent.click(getAllByText(themeCard.delete)[1]);
    const dialog = await findByRole('dialog');
    fireEvent.click(within(dialog).getByText(themeCard.deleteConfirmAction));
    await waitFor(() => expect(toastError).toHaveBeenCalledWith(page.toasts.deleteError));
    expect(toastSuccess).not.toHaveBeenCalled();
  });
});

describe('StoreThemesManager: textos en español idénticos a los de antes', () => {
  it('toasts and title', async () => {
    const { getByText, getAllByText } = renderManager('es');
    expect(getByText('Temas guardados')).toBeTruthy();
    fireEvent.click(getByText('Activar'));
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('Tema activado en el storefront'));
    fireEvent.click(getAllByText('Duplicar')[0]);
    await waitFor(() => expect(toastSuccess).toHaveBeenCalledWith('Tema duplicado'));
  });

  it('error literals', () => {
    const t = es.store.settings.appearance.toasts;
    expect([t.activateError, t.duplicateError, t.deleteError, t.deleteSuccess]).toEqual([
      'Error al activar el tema',
      'Error al duplicar el tema',
      'Error al eliminar el tema',
      'Tema eliminado',
    ]);
  });
});

describe('StoreThemesManager: english shows English texts', () => {
  it('title is English and not the Spanish one', () => {
    const { queryByText, getByText } = renderManager('en');
    expect(getByText('Saved themes')).toBeTruthy();
    expect(queryByText('Temas guardados')).toBeNull();
  });
});
