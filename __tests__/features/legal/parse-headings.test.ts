/**
 * parse-headings Tests
 *
 * Verify that headings get unique slugs (repeated titles are numbered), that the
 * slug is tied to the heading's source line, and that fenced code is ignored —
 * the editor index, the preview and the renderer's DOM ids all rely on this.
 */

import { describe, expect, it } from 'bun:test';

import { headingSlugsByLine, parseHeadings, slugify } from '@/features/legal/utils/parse-headings';

describe('parseHeadings', () => {
  it('returns h2/h3 with slug, level and 1-based source line', () => {
    const md = '# Title\n\n## Intro\n\ntext\n\n### Detail\n';
    expect(parseHeadings(md)).toEqual([
      { text: 'Intro', slug: 'intro', level: 2, line: 3 },
      { text: 'Detail', slug: 'detail', level: 3, line: 7 },
    ]);
  });

  it('numbers repeated titles so every slug is unique', () => {
    const md = '## Título\n\n## Título\n\n### Título\n';
    const slugs = parseHeadings(md).map((h) => h.slug);
    expect(slugs).toEqual(['ttulo', 'ttulo-2', 'ttulo-3']);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it('does not collide with a literal slug that already has a numeric suffix', () => {
    const md = '## Foo\n\n## Foo 2\n\n## Foo\n';
    const slugs = parseHeadings(md).map((h) => h.slug);
    expect(new Set(slugs).size).toBe(3);
  });

  it('counts h1 for uniqueness but does not return it', () => {
    const md = '# Terms\n\n## Terms\n';
    const result = parseHeadings(md);
    expect(result).toEqual([{ text: 'Terms', slug: 'terms-2', level: 2, line: 3 }]);
  });

  it('ignores headings inside fenced code blocks and level 4+', () => {
    const md = '```\n## not a heading\n```\n\n#### deep\n\n## Real\n';
    expect(parseHeadings(md).map((h) => h.text)).toEqual(['Real']);
  });

  it('handles CRLF line endings', () => {
    const md = '## One\r\n\r\n## One\r\n';
    expect(parseHeadings(md).map((h) => h.slug)).toEqual(['one', 'one-2']);
  });
});

describe('headingSlugsByLine', () => {
  it('maps every h1/h2/h3 source line to its unique slug (same ids the renderer uses)', () => {
    const md = '# A\n\n## A\n\n### A\n';
    const map = headingSlugsByLine(md);
    expect(map.get(1)).toBe('a');
    expect(map.get(3)).toBe('a-2');
    expect(map.get(5)).toBe('a-3');
  });
});

describe('slugify', () => {
  it('lowercases, strips punctuation and joins words with dashes', () => {
    expect(slugify('Hello,  World!')).toBe('hello-world');
  });
});
