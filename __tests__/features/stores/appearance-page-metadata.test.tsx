/**
 * appearance page metadata (settings reorganization, stage 8)
 *
 * `settings/appearance/page.tsx` exports `generateMetadata`, which reads `store.settings.appearance.metaTitle` and
 * `metaDescription` for the request locale (es and en). `next-intl/server` is replaced by `createTranslator` over the
 * real messages (same as payments-page.test.tsx); the modules the page imports are stubbed so nothing reaches the database.
 */
import { describe, expect, it, mock } from 'bun:test';
import { createTranslator } from 'next-intl';

import { mockBarrelExports } from '@/__tests__/helpers/mock-barrel-exports';
import en from '@/messages/en.json';
import es from '@/messages/es.json';

let currentLocale: 'es' | 'en' = 'es';
mock.module('next-intl/server', () => ({
  getTranslations: async (namespace?: string) =>
    createTranslator({
      locale: currentLocale,
      messages: currentLocale === 'es' ? es : en,
      namespace: namespace as never,
    }),
}));

mock.module('@/features/auth/utils', () =>
  mockBarrelExports('features/auth/utils/index.ts', { requireAuth: async () => ({ dbUser: { id: 'viewer' } }) }),
);
mock.module('@/features/stores/data/get-store-access-context.data', () => ({
  getStoreAccessContextData: async () => null,
  getStoreAccessContextByIdData: async () => null,
}));
mock.module('@/features/stores/actions/get-store-themes.action', () => ({
  getStoreThemesAction: async () => ({ hasError: false, message: 'ok', payload: [] }),
}));
mock.module('@/features/stores/components/settings/appearance/appearance-page-content', () => ({
  AppearancePageContent: () => null,
}));
mock.module('@/features/stores/components/store-access-denied', () => ({ StoreAccessDenied: () => null }));

async function metadata(locale: 'es' | 'en') {
  currentLocale = locale;
  const { generateMetadata } = await import('@/app/[locale]/(private)/stores/[subdomain]/settings/appearance/page');
  return generateMetadata();
}

describe('appearance page generateMetadata', () => {
  it('es: the same title and description as before', async () => {
    const result = await metadata('es');
    expect(result.title).toBe('Apariencia');
    expect(result.description).toBe('Personalizá el aspecto visual de tu storefront');
  });

  it('en: the English title and description from messages', async () => {
    const result = await metadata('en');
    expect(result.title).toBe(en.store.settings.appearance.metaTitle);
    expect(result.description).toBe(en.store.settings.appearance.metaDescription);
    expect(result.description).not.toBe(es.store.settings.appearance.metaDescription);
  });

  it('the meta description is not the card description (kept distinct on purpose)', async () => {
    const result = await metadata('es');
    expect(result.description).not.toBe(es.store.settings.appearance.description);
  });
});
