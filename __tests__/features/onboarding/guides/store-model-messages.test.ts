/**
 * Messages of the stage 3b (welcome, store model dialog, storeBranch diagram): es / en parity.
 * Same keys, same {placeholders} and <tags>, no Markdown, and the two texts that must (or must not) change.
 */

import { describe, expect, it } from 'bun:test';

import en from '@/messages/en.json';
import es from '@/messages/es.json';

type Tree = { [key: string]: string | Tree };

function leaves(tree: Tree, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [key, value] of Object.entries(tree)) {
    const path = prefix ? `${prefix}.${key}` : key;
    if (typeof value === 'string') out[path] = value;
    else Object.assign(out, leaves(value, path));
  }
  return out;
}

const SCOPES = {
  welcome: (m: typeof es) => m.onboarding.guides.welcome,
  storeModel: (m: typeof es) => m.onboarding.guides.storeModel,
  'concept.storeBranch': (m: typeof es) => m.onboarding.guides.concept.storeBranch,
  storeBranch: (m: typeof es) => m.onboarding.guides.storeBranch,
} as const;

const EXPECTED_KEYS: Record<keyof typeof SCOPES, string[]> = {
  welcome: ['title', 'body', 'point1Title', 'point1', 'point2Title', 'point2', 'point3Title', 'point3', 'cta'],
  storeModel: ['title', 'intro', 'cta'],
  'concept.storeBranch': [
    'customersTag', 'store', 'storeUrl', 'storeHint',
    'branch', 'mainBadge', 'branchSubtitle', 'branchHint',
    'register', 'optionalBadge', 'registerSubtitle', 'registerHint', 'registerOffTitle', 'registerOffHint', 'registerToggle',
    'exploreHint',
    'ledger.opening', 'ledger.sales', 'ledger.supplier', 'ledger.expected',
    ...['address', 'hours', 'stock', 'delivery', 'pickup', 'counter'].flatMap((item) => [`items.${item}.name`, `items.${item}.hint`]),
    'items.counter.always',
  ],
  storeBranch: ['note', 'helpLabel'],
};

const placeholders = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const tags = (text: string) => [...text.matchAll(/<\/?(\w+)>/g)].map((m) => m[0]).sort();

describe.each(Object.keys(SCOPES) as Array<keyof typeof SCOPES>)('%s', (scope) => {
  const esScope = leaves(SCOPES[scope](es) as unknown as Tree);
  const enScope = leaves(SCOPES[scope](en as unknown as typeof es) as unknown as Tree);

  it('has the same keys in es and en, and they are the expected ones', () => {
    expect(Object.keys(esScope).sort()).toEqual([...EXPECTED_KEYS[scope]].sort());
    expect(Object.keys(enScope).sort()).toEqual(Object.keys(esScope).sort());
  });

  it('every text is non-empty in es and en', () => {
    for (const key of Object.keys(esScope)) {
      expect(esScope[key]?.trim().length).toBeGreaterThan(0);
      expect(enScope[key]?.trim().length).toBeGreaterThan(0);
    }
  });

  it('same {placeholders} and <tags> in both languages, and no Markdown', () => {
    for (const key of Object.keys(esScope)) {
      expect(placeholders(enScope[key] as string)).toEqual(placeholders(esScope[key] as string));
      expect(tags(enScope[key] as string)).toEqual(tags(esScope[key] as string));
      expect(esScope[key]).not.toMatch(/\*\*|__|`/);
      expect(enScope[key]).not.toMatch(/\*\*|__|`/);
    }
  });
});

describe('texts the stage 3b must set', () => {
  it('the three welcome titles are the ones Horacio chose (es)', () => {
    expect(es.onboarding.guides.welcome.point1Title).toBe('Una tienda online para tus clientes');
    expect(es.onboarding.guides.welcome.point2Title).toBe('Un lugar para vender en el mostrador');
    expect(es.onboarding.guides.welcome.point3Title).toBe('Todo tu negocio ordenado en un solo panel');
  });

  it('the storeBranch note says the main cash register is optional, in es and en', () => {
    expect(es.onboarding.guides.storeBranch.note).toContain('caja principal (opcional)');
    expect(en.onboarding.guides.storeBranch.note).toContain('main cash register (optional)');
    expect(es.onboarding.guides.storeBranch.note).toContain('<b>sucursal principal</b>');
    expect(en.onboarding.guides.storeBranch.note).toContain('<b>main branch</b>');
  });

  it('the badges are "Principal"/"Opcional" and "Main"/"Optional"', () => {
    expect(es.onboarding.guides.concept.storeBranch.mainBadge).toBe('Principal');
    expect(es.onboarding.guides.concept.storeBranch.optionalBadge).toBe('Opcional');
    expect(en.onboarding.guides.concept.storeBranch.mainBadge).toBe('Main');
    expect(en.onboarding.guides.concept.storeBranch.optionalBadge).toBe('Optional');
  });

  it('without a register you still sell at the counter (the register only keeps track of the money), es and en', () => {
    expect(es.onboarding.guides.concept.storeBranch.registerOffHint).toContain('mostrador');
    expect(en.onboarding.guides.concept.storeBranch.registerOffHint).toContain('counter');
    expect(es.onboarding.guides.concept.storeBranch.items.counter.hint).toContain('Siempre está activo');
    expect(en.onboarding.guides.concept.storeBranch.items.counter.hint).toContain('always on');
  });

  it('the register hint says it is optional', () => {
    expect(es.onboarding.guides.concept.storeBranch.registerHint.toLowerCase()).toContain('opcional');
    expect(en.onboarding.guides.concept.storeBranch.registerHint.toLowerCase()).toContain('optional');
  });

  it('storeCreated.created did not change (the real service still creates the "Caja principal")', () => {
    expect(es.onboarding.guides.storeCreated.created).toBe('Creamos su sucursal principal {name} y su caja principal.');
    expect(en.onboarding.guides.storeCreated.created).toBe('We created its main branch {name} and its main cash register.');
  });
});

describe('stage 5 round 2: removed and new keys (es / en)', () => {
  const get = (tree: unknown, path: string): unknown =>
    path.split('.').reduce<unknown>((node, key) => (node && typeof node === 'object' ? (node as Record<string, unknown>)[key] : undefined), tree);

  it.each([
    ['store.create.form.fields.branchSetupHint'],
    ['store.create.form.steps.basicInfo.description'],
  ])('%s is gone from es and en', (path) => {
    expect(get(es, path)).toBeUndefined();
    expect(get(en, path)).toBeUndefined();
  });

  it('the basicInfo step keeps its title in both languages', () => {
    expect(get(es, 'store.create.form.steps.basicInfo.title')).toBe('Información Básica');
    expect(get(en, 'store.create.form.steps.basicInfo.title')).toBe('Basic Information');
  });

  it('onboarding.guides.dialog.close exists: "Entendido" / "Got it", next to "later"', () => {
    expect(es.onboarding.guides.dialog.close).toBe('Entendido');
    expect(en.onboarding.guides.dialog.close).toBe('Got it');
    expect(Object.keys(es.onboarding.guides.dialog).sort()).toEqual(['close', 'later']);
    expect(Object.keys(en.onboarding.guides.dialog).sort()).toEqual(['close', 'later']);
  });

  it('the fused note starts with the "only the name is required" idea and keeps the <b> tag, es and en', () => {
    expect(es.onboarding.guides.storeBranch.note.startsWith('Solo el nombre es obligatorio')).toBe(true);
    expect(en.onboarding.guides.storeBranch.note.startsWith('Only the name is required')).toBe(true);
  });
});
