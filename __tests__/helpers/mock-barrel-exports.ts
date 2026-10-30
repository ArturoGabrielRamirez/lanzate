/**
 * Builds the object for `mock.module(...)` of a barrel (an `index.ts` that re-exports other files).
 *
 * `mock.module` replaces the whole module, so a mock that lists only the exports the test uses
 * breaks every other file that imports something else from the same barrel ("Export named 'x'
 * not found"). This reads the barrel's `export { ... }` lists and gives each name a default
 * `mock(async () => null)`, so a test only writes the ones it cares about as `overrides`.
 */

import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { mock } from 'bun:test';

export function mockBarrelExports(barrelPath: string, overrides: Record<string, unknown> = {}) {
  const source = readFileSync(join(process.cwd(), barrelPath), 'utf8');
  const names = [...source.matchAll(/export\s*\{([^}]*)\}/g)].flatMap((match) =>
    match[1]
      .split(',')
      .map((name) => name.trim().split(/\s+as\s+/).pop() ?? '')
      .filter(Boolean),
  );

  const defaults = Object.fromEntries(names.map((name) => [name, mock(async () => null)]));
  return { ...defaults, ...overrides };
}
