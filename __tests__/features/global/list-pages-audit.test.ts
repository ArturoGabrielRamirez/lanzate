/**
 * Source audit: the list pages built on the shared list blocks
 *
 * Reads every file of `LIST_PAGE_AUDIT_FILES` (appended by each route task of the list-pages
 * unification) and checks the rules of agent-os/specs/2026-11-28-list-pages-unification:
 *   1. every listed path exists;
 *   2. no hand-made number/currency formatting (use `formatMoney` / `formatDisplayDate` / `formatDisplayDateTime`);
 *   3. no hard-coded status colors (use `StatusBadge` / semantic tokens);
 *   4. every list container imports `ListFooter`, directly or through a `*Footer` of the list that does;
 *   5. every row `ExpandToggleButton` / `ViewDetailsButton` gets the shared row-button constants, and no
 *      element mixes `size="icon-xs"` with `variant="ghost"`;
 *   6. no `.tsx` declares more than one exported component;
 *   7. no listed file declares an exported `interface` / `type` (they live in `types/`).
 * The checks are pure functions (`checkFile`) so they are unit-tested below with synthetic sources.
 * Files that need an exception go in a named allow-list with the reason, never into a weaker rule.
 *
 * Limits (it is a regex audit, not a parser): the tag scan balances `{}` but ignores strings that
 * contain `>`; the component count only sees `export function Upper...` and `export const Upper... =
 * (` / `memo(` / `forwardRef(` / `async (`; a footer is resolved through its `@/` import path only.
 */

import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'bun:test';

import { LIST_PAGE_AUDIT_FILES } from '@/__tests__/features/global/list-pages-audit.files';

const ROOT = join(import.meta.dir, '..', '..', '..');

/** Rule 2 and 3: file -> reason it may keep the pattern. Empty on purpose: a new entry has to be argued. */
const ALLOW_HAND_FORMATTING: Record<string, string> = {};
const ALLOW_STATUS_COLORS: Record<string, string> = {};
/** Rule 6 and 7 legacy exceptions: file -> reason. */
const ALLOW_MULTIPLE_COMPONENTS: Record<string, string> = {};
const ALLOW_EXPORTED_TYPES: Record<string, string> = {};

/** Containers that are not named `*-container.tsx` but fetch/hold a paginated list and own its footer. */
const EXTRA_LIST_CONTAINERS = new Set([
  'features/employees/components/employees-page-content.tsx', // client-side pagination with the shared footer
  'features/cash-registers/components/admin/cash-registers-page-content.tsx',
  'features/cash-registers/components/admin/cash-shifts-history.tsx',
  'features/product-expiry/components/expiry-tracked-section.tsx',
  'features/product-expiry/components/expiry-untracked-list.tsx',
]);

const HAND_FORMATTING = ['toLocaleString(', 'new Intl.NumberFormat(', 'formatCurrency('];
const STATUS_COLORS = ['bg-green-', 'bg-red-', 'bg-amber-', 'bg-yellow-', 'bg-blue-'];

type ReadFile = (path: string) => string | undefined;

/** Opening tag text of every `<Name ...>` (Name starts upper-case), braces balanced. */
function openingTags(text: string): Array<{ name: string; tag: string }> {
  const found: Array<{ name: string; tag: string }> = [];
  const pattern = /<([A-Z][A-Za-z0-9]*)(?![A-Za-z0-9])/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) {
    let depth = 0;
    let end = match.index + match[1].length + 1;
    for (; end < text.length; end += 1) {
      const char = text[end];
      if (char === '{') depth += 1;
      else if (char === '}') depth -= 1;
      else if (char === '>' && depth === 0) break;
    }
    found.push({ name: match[1], tag: text.slice(match.index, end) });
  }
  return found;
}

function importsListFooter(content: string): boolean {
  return /import\s*\{[^}]*\bListFooter\b[^}]*\}\s*from/.test(content);
}

/** `@/` paths of the imported `*Footer` components (only named imports whose name ends in Footer). */
function footerImportPaths(content: string): string[] {
  const paths: string[] = [];
  const pattern = /import\s*\{([^}]*)\}\s*from\s*['"]@\/([^'"]+)['"]/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(content))) {
    if (match[1].split(',').some((name) => /\b[A-Za-z]*Footer\s*$/.test(name.trim()) && name.trim() !== 'ListFooter')) {
      paths.push(`${match[2]}.tsx`);
    }
  }
  return paths;
}

function isListContainer(path: string): boolean {
  return /-container\.tsx$/.test(path) || EXTRA_LIST_CONTAINERS.has(path);
}

/** Every rule violation of one file, each message naming the file and the rule. */
export function checkFile(path: string, content: string, readFile: ReadFile = () => undefined): string[] {
  const problems: string[] = [];

  if (!(path in ALLOW_HAND_FORMATTING)) {
    for (const pattern of HAND_FORMATTING) {
      if (content.includes(pattern)) problems.push(`${path}: rule 2 (hand formatting) uses ${pattern}`);
    }
  }

  if (!(path in ALLOW_STATUS_COLORS)) {
    for (const pattern of STATUS_COLORS) {
      if (content.includes(pattern)) problems.push(`${path}: rule 3 (hard-coded status color) uses ${pattern}`);
    }
  }

  if (path.endsWith('.tsx') && isListContainer(path)) {
    const viaFooter = footerImportPaths(content).some((footerPath) => {
      const footer = readFile(footerPath);
      return footer !== undefined && importsListFooter(footer);
    });
    if (!importsListFooter(content) && !viaFooter) {
      problems.push(`${path}: rule 4 (list container) imports neither ListFooter nor a *Footer that wraps it`);
    }
  }

  if (path.endsWith('.tsx')) {
    for (const { name, tag } of openingTags(content)) {
      if ((name === 'ExpandToggleButton' || name === 'ViewDetailsButton')
        && !(tag.includes('ROW_ACTION_BUTTON_SIZE') && tag.includes('ROW_ACTION_BUTTON_VARIANT'))) {
        problems.push(`${path}: rule 5 (row button) <${name}> does not pass ROW_ACTION_BUTTON_SIZE and ROW_ACTION_BUTTON_VARIANT`);
      }
      if (/size=["']icon-xs["']/.test(tag) && /variant=["']ghost["']/.test(tag)) {
        problems.push(`${path}: rule 5 (row button) <${name}> mixes size="icon-xs" with variant="ghost"`);
      }
    }

    if (!(path in ALLOW_MULTIPLE_COMPONENTS)) {
      const components = content.match(
        /^export (?:default )?(?:function [A-Z][a-z]\w*|const [A-Z][a-z]\w*\s*=\s*(?:\(|async\s*\(|memo\(|forwardRef\())/gm,
      ) ?? [];
      if (components.length > 1) {
        problems.push(`${path}: rule 6 (one component per file) exports ${components.length} components`);
      }
    }
  }

  if (!(path in ALLOW_EXPORTED_TYPES) && /^export (?:interface|type) \w/m.test(content)) {
    problems.push(`${path}: rule 7 (types in types/) exports an interface or type`);
  }

  return problems;
}

const readRepoFile: ReadFile = (path) => {
  const full = join(ROOT, path);
  return existsSync(full) ? readFileSync(full, 'utf8') : undefined;
};

describe('list pages audit', () => {
  it('every listed file exists', () => {
    const missing = LIST_PAGE_AUDIT_FILES.filter((path) => !existsSync(join(ROOT, path)));
    expect(missing).toEqual([]);
  });

  it('has no duplicated entries', () => {
    const duplicated = LIST_PAGE_AUDIT_FILES.filter((path, index) => LIST_PAGE_AUDIT_FILES.indexOf(path) !== index);
    expect(duplicated).toEqual([]);
  });

  it('no listed file breaks a rule', () => {
    const problems = LIST_PAGE_AUDIT_FILES.flatMap((path) => {
      const content = readRepoFile(path);
      return content === undefined ? [] : checkFile(path, content, readRepoFile);
    });
    expect(problems).toEqual([]);
  });

  it('allow-lists only name listed files', () => {
    const stale = [ALLOW_HAND_FORMATTING, ALLOW_STATUS_COLORS, ALLOW_MULTIPLE_COMPONENTS, ALLOW_EXPORTED_TYPES]
      .flatMap((list) => Object.keys(list))
      .filter((path) => !LIST_PAGE_AUDIT_FILES.includes(path));
    expect(stale).toEqual([]);
  });
});

describe('checkFile', () => {
  it('flags hand formatting and hard-coded status colors', () => {
    const problems = checkFile('features/x/components/row.tsx', 'const a = n.toLocaleString("es-AR"); <div className="bg-green-100" />');
    expect(problems.some((p) => p.includes('rule 2') && p.includes('toLocaleString('))).toBe(true);
    expect(problems.some((p) => p.includes('rule 3') && p.includes('bg-green-'))).toBe(true);
  });

  it('flags a list container without ListFooter, and accepts one that reaches it through a footer', () => {
    const path = 'features/x/components/thing-list-container.tsx';
    const viaFooter = `import { ThingFooter } from '@/features/x/components/thing-footer';`;
    const footers: Record<string, string> = {
      'features/x/components/thing-footer.tsx': `import { ListFooter } from '@/features/global/components/list-footer/list-footer';`,
    };
    expect(checkFile(path, 'export function ThingListContainer() { return null }').some((p) => p.includes('rule 4'))).toBe(true);
    expect(checkFile(path, viaFooter, (p) => footers[p])).toEqual([]);
    expect(checkFile(path, viaFooter, () => 'export function ThingFooter() {}').some((p) => p.includes('rule 4'))).toBe(true);
    expect(checkFile(path, `import { ListFooter } from '@/features/global/components/list-footer/list-footer';`)).toEqual([]);
  });

  it('flags row buttons without the shared constants and ghost icon-xs', () => {
    const path = 'features/x/components/thing-row.tsx';
    const bad = checkFile(path, '<ExpandToggleButton isExpanded={a} onToggle={b} size="icon-sm" />');
    expect(bad.some((p) => p.includes('rule 5') && p.includes('ExpandToggleButton'))).toBe(true);
    const ghost = checkFile(path, '<Button variant="ghost" size="icon-xs" />');
    expect(ghost.some((p) => p.includes('ghost'))).toBe(true);
    const good = '<ViewDetailsButton variant={ROW_ACTION_BUTTON_VARIANT} size={ROW_ACTION_BUTTON_SIZE} onClick={() => go()} />';
    expect(checkFile(path, good)).toEqual([]);
  });

  it('flags a second exported component and exported types', () => {
    const path = 'features/x/components/two.tsx';
    const two = 'export function Alpha() { return null }\nexport const Beta = () => null';
    expect(checkFile(path, two).some((p) => p.includes('rule 6'))).toBe(true);
    expect(checkFile(path, 'export function Alpha() { return null }\nexport const TONE_MAP = {}')).toEqual([]);
    expect(checkFile('features/x/utils/u.ts', 'export interface Foo { a: string }').some((p) => p.includes('rule 7'))).toBe(true);
    expect(checkFile('features/x/utils/u.ts', "export type { Foo } from '@/features/x/types/foo.types'")).toEqual([]);
  });
});
