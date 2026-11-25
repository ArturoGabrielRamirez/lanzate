/**
 * Source audit: titles and descriptions of dialogs, sheets and menus
 *
 * The rules of the drawer family (agent-os/refactor-log.md): every visible header has a title and a
 * description, no decorative icon in a title, and a menu heading is plain text (a `Typography` or a
 * `flex-col` inside `DropDrawerLabel` is `text-left` and breaks the phone's centering). Reading the
 * sources is the only way to know it for every dialog of the app without opening each one. The
 * public store (`features/storefront`) is out of it, and the few exceptions are listed here with the
 * reason, so a new one has to be argued for.
 */

import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

import { describe, expect, it } from 'bun:test';

const ROOT = join(import.meta.dir, '..', '..', '..', 'features');

function sources(dir: string, out: string[] = []): string[] {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      if (name === 'storefront' || name === '__tests__' || name === 'node_modules') continue;
      sources(path, out);
    } else if (path.endsWith('.tsx') && !path.includes('.stories.') && !path.includes('.test.')) {
      out.push(path);
    }
  }
  return out;
}

const files = sources(ROOT).map((path) => ({ path: relative(ROOT, path).replaceAll('\\', '/'), text: readFileSync(path, 'utf8') }));

/** Opening tag text of every `<name ...>` in a file, up to its closing `>` (braces balanced), with its offset. */
function tagsOf(text: string, name: string): Array<{ index: number; tag: string }> {
  const found: Array<{ index: number; tag: string }> = [];
  const pattern = new RegExp(`<${name}(?![A-Za-z])`, 'g');
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text))) {
    let depth = 0;
    let end = match.index + name.length + 1;
    for (; end < text.length; end += 1) {
      const char = text[end];
      if (char === '{') depth += 1;
      else if (char === '}') depth -= 1;
      else if (char === '>' && depth === 0) break;
    }
    found.push({ index: match.index, tag: text.slice(match.index + name.length + 1, end) });
  }
  return found;
}

const lineOf = (text: string, index: number) => text.slice(0, index).split('\n').length;

// Exceptions, each with its reason
const HEADER_WITHOUT_DESCRIPTION = new Set([
  'sales/components/checkout-form/pos-checkout-form-content.tsx', // its line of store, date and number is the subtitle
  'shadcn/components/ui/dropdrawer.tsx', // the primitive: its submenu header has the back button and a title only
]);
const MENU_WITHOUT_TITLE = new Set([
  'global/components/entity-banner/entity-banner.tsx', // the menu is dead code today (nobody passes actionItems)
]);
const POPOVER_WITHOUT_DESCRIPTION = new Set([
  'sales/components/checkout-form/item-suffixes/address-item.tsx', // hideTitle: it has its own content and no heading
]);

describe('headers of dialogs and sheets', () => {
  it('every visible header has a description', () => {
    const problems: string[] = [];
    for (const { path, text } of files) {
      if (HEADER_WITHOUT_DESCRIPTION.has(path)) continue;
      const pattern = /<(DialogHeader|SheetDrawerHeader|DrawerHeader)\b[\s\S]*?<\/\1>/g;
      let match: RegExpExecArray | null;
      while ((match = pattern.exec(text))) {
        const block = match[0];
        const openingTag = block.slice(0, block.indexOf('>') + 1);
        const titleHidden = /<\w*Title[^>]*sr-only/.test(block);
        if (/sr-only/.test(openingTag) || titleHidden) continue; // only for screen readers (Navi's panel, skeletons)
        if (!/Description/.test(block)) problems.push(`${path}:${lineOf(text, match.index)}`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('no title has a decorative icon', () => {
    const problems: string[] = [];
    for (const { path, text } of files) {
      const pattern = /<(DialogTitle|SheetDrawerTitle|DrawerTitle)\b[^>]*>\s*<[A-Z][A-Za-z0-9]*\s[^>]*\/>/g;
      let match: RegExpExecArray | null;
      while ((match = pattern.exec(text))) problems.push(`${path}:${lineOf(text, match.index)}`);
    }
    expect(problems).toEqual([]);
  });
});

describe('DialogContent layout', () => {
  it('does not repeat what the scroll prop already does', () => {
    // `scroll` (default "content", or "own") gives the max height, the scroll and the flex column: a
    // dialog that writes them by hand drifts from the others (and from its phone version)
    const problems: string[] = [];
    for (const { path, text } of files) {
      for (const { index, tag } of tagsOf(text, 'DialogContent')) {
        const classes = tag.match(/className=("([^"]*)"|\{[^}]*\})/)?.[0] ?? '';
        if (/flex-col|max-h-\[9\ddvh\]|overflow-y-auto/.test(classes)) problems.push(`${path}:${lineOf(text, index)}`);
      }
    }
    expect(problems).toEqual([]);
  });
});

describe('menus and popovers', () => {
  it('a DropDrawerLabel is plain text with an optional description', () => {
    const problems: string[] = [];
    for (const { path, text } of files) {
      if (path === 'shadcn/components/ui/dropdrawer.tsx') continue;
      const pattern = /<DropDrawerLabel\b[\s\S]*?<\/DropDrawerLabel>/g;
      let match: RegExpExecArray | null;
      while ((match = pattern.exec(text))) {
        const block = match[0];
        const open = block.slice(0, block.indexOf('>') + 1);
        const inner = block.slice(open.length);
        // Desktop-only eyebrow label (it is not rendered on a phone, see the POS selectors) is the one use of Typography
        if (/flex-col/.test(open) || (/<Typography|<Text\b/.test(inner) && !/!isMobile/.test(text))) {
          problems.push(`${path}:${lineOf(text, match.index)}`);
        }
      }
    }
    expect(problems).toEqual([]);
  });

  it('a menu without a label has a title and a description for the phone sheet', () => {
    const problems: string[] = [];
    for (const { path, text } of files) {
      if (MENU_WITHOUT_TITLE.has(path) || path === 'shadcn/components/ui/dropdrawer.tsx') continue;
      const hasLabel = /<DropDrawerLabel\b/.test(text);
      for (const { index, tag } of tagsOf(text, 'DropDrawerContent')) {
        const hasTitle = /\btitle=/.test(tag);
        if (!hasLabel && !hasTitle) problems.push(`${path}:${lineOf(text, index)} (no title)`);
        if (hasTitle && !/\bdescription=/.test(tag)) problems.push(`${path}:${lineOf(text, index)} (no description)`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('a PopoverDrawer has a description', () => {
    const problems: string[] = [];
    for (const { path, text } of files) {
      if (POPOVER_WITHOUT_DESCRIPTION.has(path) || path === 'global/components/popover-drawer/popover-drawer.tsx') continue;
      for (const { index, tag } of tagsOf(text, 'PopoverDrawer')) {
        if (!/\bdescription=/.test(tag)) problems.push(`${path}:${lineOf(text, index)}`);
      }
    }
    expect(problems).toEqual([]);
  });
});
