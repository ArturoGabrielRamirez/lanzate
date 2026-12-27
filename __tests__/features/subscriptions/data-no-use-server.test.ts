/**
 * Subscriptions data files are not server actions
 *
 * `upsert-ai-usage`, `get-ai-usage` and `getUserSubscription` used to start with "use server", which made
 * every exported function a public endpoint callable from the browser with arbitrary arguments (the
 * caller picked the userId). They are plain server-side data helpers now: only code that already runs on
 * the server imports them. This guards against the directive coming back, on any line of the file.
 */

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'bun:test';

const DATA_DIRECTORY = join(process.cwd(), 'features', 'subscriptions', 'data');
const FILES = ['upsert-ai-usage.data.ts', 'get-ai-usage.data.ts', 'getUserSubscription.data.ts'];
const DIRECTIVE_LINE = /^\s*["'`]use server["'`]\s*;?\s*$/m;
const DIRECTIVE_ANYWHERE = /use server/i;

describe('features/subscriptions/data has no "use server" directive', () => {
  it('still has the three data files in the folder', () => {
    const present = readdirSync(DATA_DIRECTORY);
    for (const file of FILES) expect(present).toContain(file);
  });

  it.each(FILES)('%s has no "use server" directive on any line', (file) => {
    const source = readFileSync(join(DATA_DIRECTORY, file), 'utf8');
    expect(DIRECTIVE_LINE.test(source)).toBe(false);
    expect(DIRECTIVE_ANYWHERE.test(source)).toBe(false);
  });

  it('no .data.ts file in the folder has it either', () => {
    const dataFiles = readdirSync(DATA_DIRECTORY).filter((name) => name.endsWith('.data.ts'));
    expect(dataFiles.length).toBeGreaterThanOrEqual(FILES.length);
    for (const file of dataFiles) {
      const source = readFileSync(join(DATA_DIRECTORY, file), 'utf8');
      expect(DIRECTIVE_LINE.test(source)).toBe(false);
    }
  });
});
