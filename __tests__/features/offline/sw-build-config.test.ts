/**
 * Service worker build and delivery Tests
 *
 * - `scripts/build-service-worker.ts`: its source keeps the safety net and the `Bun.build` defines; the worker entry
 *   (`service-worker.ts`) is bundled in memory with the same options and carries the build id and the manifest.
 *   The script itself is not run (it writes `public/sw.js`).
 * - `package.json` (`build` runs the script after `next build`) and `.gitignore` (`/public/sw.js`).
 * - `next.config.ts`: `/sw.js` is served as JavaScript and always revalidated.
 */

import { readFileSync } from 'node:fs';
import path from 'node:path';

import { describe, expect, it } from 'bun:test';

import nextConfig from '@/next.config';

const root = path.resolve(import.meta.dir, '..', '..', '..');
const read = (relative: string) => readFileSync(path.join(root, relative), 'utf8');

describe('scripts/build-service-worker.ts (source checks)', () => {
  const source = read('scripts/build-service-worker.ts');

  it('reads the build id and the static directory of .next', () => {
    expect(source).toContain("'.next', 'BUILD_ID'");
    expect(source).toContain("'.next', 'static'");
  });

  it('injects both values with define', () => {
    expect(source).toContain('__BUILD_ID__: JSON.stringify(buildId)');
    expect(source).toContain('__PRECACHE_MANIFEST__: JSON.stringify(manifest)');
  });

  it('writes public/sw.js and fails the build when the file is missing or has no build id', () => {
    expect(source).toContain("'public', 'sw.js'");
    expect(source).toContain('includes(buildId)');
    expect(source).toContain('process.exit(1)');
  });

  it('bundles the worker entry for the browser', () => {
    expect(source).toContain("'offline', 'sw', 'service-worker.ts'");
    expect(source).toContain("target: 'browser'");
  });
});

describe('the worker bundle (same Bun.build options, in memory)', () => {
  it('carries the build id and the manifest, and has no left-over placeholders', async () => {
    const manifest = ['/_next/static/chunks/a.js', '/_next/static/css/b.css'];
    const result = await Bun.build({
      entrypoints: [path.join(root, 'features', 'offline', 'sw', 'service-worker.ts')],
      target: 'browser',
      minify: true,
      define: {
        __BUILD_ID__: JSON.stringify('test-build-id-123'),
        __PRECACHE_MANIFEST__: JSON.stringify(manifest),
      },
    });

    expect(result.success).toBe(true);
    expect(result.outputs).toHaveLength(1);

    const code = await result.outputs[0].text();

    expect(code).toContain('test-build-id-123');
    expect(code).toContain('/_next/static/chunks/a.js');
    expect(code).toContain('/_next/static/css/b.css');
    expect(code).not.toContain('__BUILD_ID__');
    expect(code).not.toContain('__PRECACHE_MANIFEST__');
  });

  it('registers the four listeners and leaves no import for the browser to resolve', async () => {
    const result = await Bun.build({
      entrypoints: [path.join(root, 'features', 'offline', 'sw', 'service-worker.ts')],
      target: 'browser',
      minify: false,
      define: { __BUILD_ID__: '"x"', __PRECACHE_MANIFEST__: '[]' },
    });
    const code = await result.outputs[0].text();

    for (const type of ['install', 'activate', 'fetch', 'message']) {
      expect(code).toContain(`addEventListener("${type}"`);
    }

    expect(/^\s*import\s/m.test(code)).toBe(false);
  });
});

describe('package.json and .gitignore', () => {
  it('build runs next build and then the worker script; build:sw runs it alone', () => {
    const scripts = (JSON.parse(read('package.json')) as { scripts: Record<string, string> }).scripts;

    expect(scripts.build).toBe('next build && bun scripts/build-service-worker.ts');
    expect(scripts['build:sw']).toBe('bun scripts/build-service-worker.ts');
  });

  it('public/sw.js is not committed', () => {
    expect(read('.gitignore').split(/\r?\n/)).toContain('/public/sw.js');
  });
});

describe('next.config.ts headers for /sw.js', () => {
  it('serves /sw.js as JavaScript, revalidated every time, with nosniff', async () => {
    const rules = await (nextConfig as { headers: () => Promise<Array<{ source: string; headers: Array<{ key: string; value: string }> }>> }).headers();
    const rule = rules.find((item) => item.source === '/sw.js');

    expect(rule).toBeDefined();

    const byKey = Object.fromEntries((rule?.headers ?? []).map((header) => [header.key.toLowerCase(), header.value]));

    expect(byKey['content-type']).toBe('application/javascript; charset=utf-8');
    expect(byKey['cache-control']).toBe('no-cache');
    expect(byKey['x-content-type-options']).toBe('nosniff');
  });

  it('only /sw.js gets the no-cache header (no other rule caches nothing by mistake)', async () => {
    const rules = await (nextConfig as { headers: () => Promise<Array<{ source: string; headers: Array<{ key: string; value: string }> }>> }).headers();
    const withNoCache = rules.filter((rule) => rule.headers.some((header) => header.key.toLowerCase() === 'cache-control' && header.value === 'no-cache'));

    expect(withNoCache.map((rule) => rule.source)).toEqual(['/sw.js']);
  });
});
