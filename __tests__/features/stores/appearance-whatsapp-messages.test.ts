/**
 * Message keys of stage 8 (settings reorganization), es and en.
 *
 * `store.settings.appearance.*` (incl. `toasts.*`) and `store.settings.general.whatsapp.*`: same keys in both
 * locales, non-empty strings, the same ICU placeholders, a plural in `remaining`, and the Spanish texts identical to
 * the literals the components had before the stage (22 literals).
 */
import { describe, expect, it } from 'bun:test';
import { createTranslator } from 'next-intl';

import en from '@/messages/en.json';
import es from '@/messages/es.json';

type Tree = { [key: string]: Tree | string };

function get(tree: unknown, path: string): unknown {
  return path.split('.').reduce<unknown>((node, part) => (node && typeof node === 'object' ? (node as Tree)[part] : undefined), tree);
}

function leaves(tree: Tree, prefix = ''): string[] {
  return Object.entries(tree).flatMap(([key, value]) =>
    typeof value === 'string' ? [`${prefix}${key}`] : leaves(value, `${prefix}${key}.`),
  );
}

const APPEARANCE_KEYS = [
  'metaTitle', 'metaDescription', 'newTheme', 'viewportDesktop', 'viewportMobile', 'savedThemes',
  'toasts.activateError', 'toasts.activateSuccess', 'toasts.duplicateError', 'toasts.duplicateSuccess',
  'toasts.deleteError', 'toasts.deleteSuccess',
];
const WHATSAPP_KEYS = ['title', 'description', 'qrAriaLabel', 'directLink', 'copyLink', 'copyLinkAriaLabel', 'copied', 'remaining'];

const placeholders = (text: string) => [...text.matchAll(/\{(\w+)/g)].map((m) => m[1]).sort();

describe.each([
  ['store.settings.appearance', APPEARANCE_KEYS],
  ['store.settings.general.whatsapp', WHATSAPP_KEYS],
] as const)('%s', (namespace, keys) => {
  it('has exactly the same keys in es and en', () => {
    expect(leaves(get(es, namespace) as Tree).sort()).toEqual(leaves(get(en, namespace) as Tree).sort());
  });

  it.each(keys)('%s is a non-empty string in es and en', (key) => {
    for (const messages of [es, en]) {
      const value = get(messages, `${namespace}.${key}`);
      expect(typeof value).toBe('string');
      expect((value as string).trim().length).toBeGreaterThan(0);
    }
  });

  it.each(keys)('%s uses the same placeholders in es and en', (key) => {
    expect(placeholders(get(es, `${namespace}.${key}`) as string)).toEqual(placeholders(get(en, `${namespace}.${key}`) as string));
  });
});

describe('sibling keys survive', () => {
  it('appearance title/description and general siblings are untouched', () => {
    expect(get(es, 'store.settings.appearance.title')).toBe('Apariencia');
    expect(get(es, 'store.settings.appearance.description')).toBe('Personalizá el tema visual de tu storefront');
    expect(get(en, 'store.settings.appearance.title')).toBe('Appearance');
    expect(typeof get(es, 'store.settings.general.access.title')).toBe('string');
    expect(typeof get(es, 'store.settings.general.storefrontEnabled.label')).toBe('string');
  });
});

describe('Spanish texts identical to the old literals', () => {
  const SPANISH: Array<[string, string]> = [
    ['store.settings.appearance.metaTitle', 'Apariencia'],
    ['store.settings.appearance.metaDescription', 'Personalizá el aspecto visual de tu storefront'],
    ['store.settings.appearance.newTheme', 'Nuevo tema'],
    ['store.settings.appearance.viewportDesktop', 'Escritorio'],
    ['store.settings.appearance.viewportMobile', 'Móvil'],
    ['store.settings.appearance.savedThemes', 'Temas guardados'],
    ['store.settings.appearance.toasts.activateError', 'Error al activar el tema'],
    ['store.settings.appearance.toasts.activateSuccess', 'Tema activado en el storefront'],
    ['store.settings.appearance.toasts.duplicateError', 'Error al duplicar el tema'],
    ['store.settings.appearance.toasts.duplicateSuccess', 'Tema duplicado'],
    ['store.settings.appearance.toasts.deleteError', 'Error al eliminar el tema'],
    ['store.settings.appearance.toasts.deleteSuccess', 'Tema eliminado'],
    ['store.settings.general.whatsapp.title', 'Navi en WhatsApp'],
    [
      'store.settings.general.whatsapp.description',
      'Compartí este QR o link para que tus clientes puedan consultarte por WhatsApp. Cada mensaje usa tu cuota mensual de Navi.',
    ],
    ['store.settings.general.whatsapp.directLink', 'Link directo'],
    ['store.settings.general.whatsapp.copyLink', 'Copiar link'],
    ['store.settings.general.whatsapp.copied', '¡Copiado!'],
    ['store.settings.general.whatsapp.copyLinkAriaLabel', 'Copiar link de WhatsApp'],
  ];

  it.each(SPANISH)('%s', (key, expected) => {
    expect(get(es, key)).toBe(expected);
  });

  it('qrAriaLabel with the subdomain', () => {
    const t = createTranslator({ locale: 'es', messages: es, namespace: 'store.settings.general.whatsapp' as never });
    expect(t('qrAriaLabel' as never, { subdomain: 'lo-de-mauri' } as never)).toBe('Código QR para consultar la tienda lo-de-mauri por WhatsApp');
  });

  it('remaining plural renders the old "!== 1" behaviour in es', () => {
    const t = createTranslator({ locale: 'es', messages: es, namespace: 'store.settings.general.whatsapp' as never });
    const text = (count: number) => t('remaining' as never, { count } as never);
    expect(text(0)).toBe('0 mensajes restantes este mes');
    expect(text(1)).toBe('1 mensaje restante este mes');
    expect(text(2)).toBe('2 mensajes restantes este mes');
  });
});

describe('English is real English', () => {
  it('no English value equals its Spanish counterpart except proper names', () => {
    const allowed = new Set(['metaTitle', 'title']);
    for (const [namespace, keys] of [['store.settings.appearance', APPEARANCE_KEYS], ['store.settings.general.whatsapp', WHATSAPP_KEYS]] as const) {
      for (const key of keys) {
        if (allowed.has(key)) continue;
        expect(get(en, `${namespace}.${key}`)).not.toBe(get(es, `${namespace}.${key}`));
      }
    }
  });
});
