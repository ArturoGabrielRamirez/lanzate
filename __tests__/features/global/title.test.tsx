/**
 * Title — the classes of each size
 *
 * The heading sizes carry no divider and no margin of their own: a title that needs a line under
 * it draws it with a Separator. (`lg` used to bring `border-b pb-2 mb-1`, and every use cancelled it.)
 */

import { cleanup, render } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'bun:test';

import { Title } from '@/features/global/components/typography/title/title';

afterEach(() => cleanup());

function classesOf(ui: React.ReactElement) {
  const { container } = render(ui);
  return (container.firstElementChild as HTMLElement).className.split(/\s+/);
}

describe('Title', () => {
  it.each(['lg', 'md', 'sm', 'xs'] as const)('size %s has no bottom border, padding or margin', (size) => {
    const classes = classesOf(<Title size={size}>a</Title>);
    expect(classes).not.toContain('border-b');
    expect(classes).not.toContain('pb-2');
    expect(classes).not.toContain('mb-1');
  });

  it('size lg is still an h2 at 30 px', () => {
    const { container } = render(<Title size="lg">a</Title>);
    const heading = container.firstElementChild as HTMLElement;
    expect(heading.tagName).toBe('H2');
    expect(heading.className).toContain('text-3xl');
  });
});
