/**
 * getForeignStoreRedirectPath Tests
 *
 * On a store host, /s/<other store> must go to the own store root.
 * Pure function: no database, no network.
 */

import { describe, it, expect } from 'bun:test';

import { getForeignStoreRedirectPath } from '@/features/subdomain/utils/getForeignStoreRedirectPath';

const OWN = 'mine';

describe('getForeignStoreRedirectPath - another store', () => {
  it('/s/other -> /es (default locale)', () => {
    expect(getForeignStoreRedirectPath('/s/other', OWN)).toBe('/es');
  });

  it('/en/s/other -> /en', () => {
    expect(getForeignStoreRedirectPath('/en/s/other', OWN)).toBe('/en');
  });

  it('/es/s/other/products?x -> /es (the query is not part of the pathname)', () => {
    expect(getForeignStoreRedirectPath('/es/s/other/products', OWN)).toBe('/es');
    expect(getForeignStoreRedirectPath('/es/s/other/products?x', OWN)).toBe('/es');
  });

  it('/s/ with empty segment -> /es', () => {
    expect(getForeignStoreRedirectPath('/s/', OWN)).toBe('/es');
    expect(getForeignStoreRedirectPath('/s//x', OWN)).toBe('/es');
  });

  it('unsupported locale prefix /ab/s/other -> /es', () => {
    expect(getForeignStoreRedirectPath('/ab/s/other', OWN)).toBe('/es');
  });

  it('invalid percent-encoding /s/%ZZ counts as another store', () => {
    expect(getForeignStoreRedirectPath('/s/%ZZ', OWN)).toBe('/es');
  });
});

describe('getForeignStoreRedirectPath - own store or not a store path', () => {
  it('/en/s/mine -> null', () => {
    expect(getForeignStoreRedirectPath('/en/s/mine', OWN)).toBeNull();
  });

  it('/s/mine and its subpaths -> null', () => {
    expect(getForeignStoreRedirectPath('/s/mine', OWN)).toBeNull();
    expect(getForeignStoreRedirectPath('/es/s/mine/products/1', OWN)).toBeNull();
  });

  it('is case-insensitive on the segment: /s/Mine -> null', () => {
    expect(getForeignStoreRedirectPath('/s/Mine', OWN)).toBeNull();
  });

  it('is case-insensitive on the subdomain: subdomain "MINE" with /s/mine -> null', () => {
    expect(getForeignStoreRedirectPath('/s/mine', 'MINE')).toBeNull();
  });

  it('own store percent-encoded /s/m%69ne -> null', () => {
    expect(getForeignStoreRedirectPath('/s/m%69ne', OWN)).toBeNull();
  });

  it('non store paths -> null', () => {
    expect(getForeignStoreRedirectPath('/en/login', OWN)).toBeNull();
    expect(getForeignStoreRedirectPath('/', OWN)).toBeNull();
    expect(getForeignStoreRedirectPath('/es', OWN)).toBeNull();
    expect(getForeignStoreRedirectPath('/en/dashboard', OWN)).toBeNull();
  });

  it('/EN/s/x, /s and /en/s -> null (the regex does not match them)', () => {
    expect(getForeignStoreRedirectPath('/EN/s/x', OWN)).toBeNull();
    expect(getForeignStoreRedirectPath('/s', OWN)).toBeNull();
    expect(getForeignStoreRedirectPath('/en/s', OWN)).toBeNull();
  });

  it('the destination never points to another store (no loop)', () => {
    for (const p of ['/s/other', '/en/s/other', '/ab/s/x', '/s/']) {
      const dest = getForeignStoreRedirectPath(p, OWN) as string;
      expect(getForeignStoreRedirectPath(dest, OWN)).toBeNull();
    }
  });
});
