/**
 * AppearancePageContent (settings reorganization, stage 8)
 *
 * "New theme", "Desktop" and "Mobile" come from `store.settings.appearance` messages, in es and en. The theme
 * actions are replaced by stubs only so the module graph does not reach the database layer.
 */
import { afterEach, describe, expect, it, mock } from 'bun:test';
import { NextIntlClientProvider } from 'next-intl';

const stub = async () => ({ hasError: false, message: 'ok', payload: null });
mock.module('@/features/stores/actions/activate-store-theme.action', () => ({ activateStoreThemeAction: stub }));
mock.module('@/features/stores/actions/create-store-theme.action', () => ({ createStoreThemeAction: stub }));
mock.module('@/features/stores/actions/delete-store-theme.action', () => ({ deleteStoreThemeAction: stub }));

import { cleanup, fireEvent, render } from '@/__tests__/helpers/render-with-intl';
import { AppearancePageContent } from '@/features/stores/components/settings/appearance/appearance-page-content';
import { DEFAULT_STORE_THEME } from '@/features/stores/constants/store.constants';
import en from '@/messages/en.json';
import es from '@/messages/es.json';

const MESSAGES = { es, en };

afterEach(() => cleanup());

function renderContent(locale: 'es' | 'en') {
  return render(
    <NextIntlClientProvider locale={locale} messages={MESSAGES[locale]} timeZone="UTC">
      <AppearancePageContent
        subdomain="lo-de-mauri"
        storeName="Lo de Mauri"
        logoUrl={null}
        storeDescription={null}
        initialThemes={[]}
        initialActiveTheme={DEFAULT_STORE_THEME}
      />
    </NextIntlClientProvider>,
  );
}

describe.each(['es', 'en'] as const)('AppearancePageContent (%s)', (locale) => {
  const page = MESSAGES[locale].store.settings.appearance;

  it('shows the title, the description and the three buttons from messages', () => {
    const { getByText, getAllByText } = renderContent(locale);
    expect(getAllByText(page.title).length).toBeGreaterThan(0);
    expect(getByText(page.description)).toBeTruthy();
    expect(getByText(page.newTheme)).toBeTruthy();
    expect(getByText(page.viewportDesktop)).toBeTruthy();
    expect(getByText(page.viewportMobile)).toBeTruthy();
  });

  it('the viewport buttons keep working (mobile wraps the preview in a narrow container)', () => {
    const { getByText, container } = renderContent(locale);
    expect(container.querySelector('.max-w-xs')).toBeNull();
    fireEvent.click(getByText(page.viewportMobile));
    expect(container.querySelector('.max-w-xs')).not.toBeNull();
    fireEvent.click(getByText(page.viewportDesktop));
    expect(container.querySelector('.max-w-xs')).toBeNull();
  });

  it('"New theme" opens the editor (the create dialog)', async () => {
    const { getByText, findByRole } = renderContent(locale);
    fireEvent.click(getByText(page.newTheme));
    expect(await findByRole('dialog')).toBeTruthy();
  });
});

describe('AppearancePageContent: textos', () => {
  it('es: literales de antes', () => {
    const { getByText } = renderContent('es');
    for (const literal of ['Nuevo tema', 'Escritorio', 'Móvil']) expect(getByText(literal)).toBeTruthy();
  });

  it('en: English literals and no Spanish ones', () => {
    const { getByText, queryByText } = renderContent('en');
    for (const literal of ['New theme', 'Desktop', 'Mobile']) expect(getByText(literal)).toBeTruthy();
    for (const literal of ['Nuevo tema', 'Escritorio', 'Móvil']) expect(queryByText(literal)).toBeNull();
  });
});
