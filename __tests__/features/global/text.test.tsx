/**
 * Text — the classes each option produces
 *
 * - Text keeps the weight and alignment of its parent: it adds no `font-normal` / `text-left` unless asked
 * - Typography (used directly in a dozen places) keeps its own `font-normal text-left` defaults
 * - `tone`, `leading`, `mono`, `truncate`, `clamp` and `flush` beat what the size sets
 * - the sizes map to the token scale (`caption` is a real 12 px, `xs` is 14 px)
 */

import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'bun:test';

import { Text } from '@/features/global/components/typography/text/text';
import { Typography } from '@/features/global/components/typography/typography/typography';

afterEach(() => cleanup());

function classesOf(ui: React.ReactElement) {
  const { container } = render(ui);
  return (container.firstElementChild as HTMLElement).className.split(/\s+/);
}

describe('Text defaults', () => {
  it('adds no weight and no alignment class', () => {
    const classes = classesOf(<Text size="xs">a</Text>);
    expect(classes).not.toContain('font-normal');
    expect(classes).not.toContain('text-left');
  });

  it('keeps the weight the size sets (sm is medium)', () => {
    expect(classesOf(<Text size="sm">a</Text>)).toContain('font-medium');
    expect(classesOf(<Text size="lg">a</Text>)).toContain('font-semibold');
  });

  it('weight and align still work when passed', () => {
    const classes = classesOf(
      <Text size="sm" weight="normal" align="center">
        a
      </Text>,
    );
    expect(classes).toContain('font-normal');
    expect(classes).not.toContain('font-medium');
    expect(classes).toContain('text-center');
  });

  it('Typography keeps its own defaults', () => {
    const classes = classesOf(<Typography variant="muted">a</Typography>);
    expect(classes).toContain('font-normal');
    expect(classes).toContain('text-left');
  });
});

describe('Text sizes', () => {
  it('maps each size to its classes', () => {
    expect(classesOf(<Text size="xs">a</Text>)).toEqual(expect.arrayContaining(['text-sm', 'text-muted-foreground']));
    expect(classesOf(<Text size="caption">a</Text>)).toEqual(expect.arrayContaining(['text-xs', 'text-muted-foreground']));
    expect(classesOf(<Text size="2xs">a</Text>)).toEqual(expect.arrayContaining(['text-2xs', 'text-muted-foreground']));
    expect(classesOf(<Text size="eyebrow">a</Text>)).toEqual(expect.arrayContaining(['font-mono', 'uppercase', 'text-2xs']));
    expect(classesOf(<Text size="eyebrow-sm">a</Text>)).toEqual(expect.arrayContaining(['font-mono', 'uppercase', 'text-3xs']));
  });

  it('the paragraph size keeps its line height and top margin', () => {
    const classes = classesOf(<Text>a</Text>);
    expect(classes).toContain('leading-7');
    expect(classes).toContain('[&:not(:first-child)]:mt-6');
  });
});

describe('Text options', () => {
  it('tone replaces the color of the size', () => {
    const classes = classesOf(
      <Text size="xs" tone="destructive">
        a
      </Text>,
    );
    expect(classes).toContain('text-destructive');
    expect(classes).not.toContain('text-muted-foreground');
  });

  it('every tone maps to its color class', () => {
    const colors = {
      muted: 'text-muted-foreground',
      primary: 'text-primary',
      destructive: 'text-destructive',
      success: 'text-success-text',
      warning: 'text-warning-text',
      info: 'text-info-text',
    } as const;
    for (const [tone, cls] of Object.entries(colors)) {
      const classes = classesOf(<Text tone={tone as keyof typeof colors}>a</Text>);
      expect(classes).toContain(cls);
      expect(classes).not.toContain('text-foreground');
    }
  });

  it('tone inherit takes the color of the parent, tone foreground forces the text color', () => {
    const inherit = classesOf(
      <Text size="xs" tone="inherit">
        a
      </Text>,
    );
    expect(inherit).toContain('text-inherit');
    expect(inherit).not.toContain('text-muted-foreground');
    expect(inherit).not.toContain('text-foreground');

    const foreground = classesOf(
      <Text size="xs" tone="foreground">
        a
      </Text>,
    );
    expect(foreground).toContain('text-foreground');
    expect(foreground).not.toContain('text-muted-foreground');
  });

  it('size inherit adds no size, line height or margin: a bare paragraph', () => {
    const classes = classesOf(
      <Text size="inherit" tone="inherit">
        a
      </Text>,
    );
    expect(classes).toEqual(['text-inherit']);
    expect(classes).not.toContain('leading-7');
    expect(classes.some((c) => c.includes('mt-6'))).toBe(false);
  });

  it('tone default keeps the color of the size', () => {
    const classes = classesOf(
      <Text size="xs" tone="default">
        a
      </Text>,
    );
    expect(classes).toContain('text-muted-foreground');
  });

  it('leading replaces the line height of the size', () => {
    const classes = classesOf(<Text leading="relaxed">a</Text>);
    expect(classes).toContain('leading-relaxed');
    expect(classes).not.toContain('leading-7');
  });

  it('mono, tabular, truncate and clamp add their classes', () => {
    expect(classesOf(<Text mono>a</Text>)).toContain('font-mono');
    expect(classesOf(<Text tabular>a</Text>)).toContain('tabular-nums');
    expect(classesOf(<Text truncate>a</Text>)).toContain('truncate');
    expect(classesOf(<Text clamp={3}>a</Text>)).toContain('line-clamp-3');
  });

  it('flush replaces the top margin of the paragraph size, a margin class does not', () => {
    const flush = classesOf(<Text flush>a</Text>);
    expect(flush).toContain('[&:not(:first-child)]:mt-0');
    expect(flush).not.toContain('[&:not(:first-child)]:mt-6');

    const margin = classesOf(<Text className="mt-3">a</Text>);
    expect(margin).toContain('[&:not(:first-child)]:mt-6');
  });

  it('does not leak the options to the DOM', () => {
    const { container } = render(
      <Text tone="muted" leading="snug" mono tabular truncate clamp={2} flush>
        a
      </Text>,
    );
    const el = container.firstElementChild as HTMLElement;
    for (const attr of ['tone', 'leading', 'mono', 'tabular', 'truncate', 'clamp', 'flush']) {
      expect(el.hasAttribute(attr)).toBe(false);
    }
  });
});
