/**
 * StorefrontMarkdown Tests
 *
 * Verifies a store's markdown renders every element with the store's colors (not the app's
 * palette), keeps the content and the links' behavior, and carries no heading ids.
 */

import { describe, expect, it } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';

import { render, screen } from '@/__tests__/helpers/render-with-intl';
import { StorefrontMarkdown } from '@/features/storefront/components/ui/storefront-markdown';
import {
  STOREFRONT_BORDER_COLOR,
  STOREFRONT_MUTED_TEXT_COLOR,
  STOREFRONT_PRIMARY_COLOR,
  STOREFRONT_SOFT_FILL_COLOR,
  STOREFRONT_TEXT_COLOR,
} from '@/features/storefront/constants/storefront-ui.constants';

// happy-dom drops `color-mix(...)` when it is assigned to an element's style, browsers do not:
// the colors that use it are checked in the server-rendered markup instead.

const MARKDOWN = [
  '# Terms',
  '',
  '## Returns',
  '',
  '### Details',
  '',
  'A paragraph with **bold**, _italic_ and `code`.',
  '',
  '- first',
  '- second',
  '',
  '1. one',
  '2. two',
  '',
  '> quoted',
  '',
  '---',
  '',
  '| Name | Days |',
  '| --- | --- |',
  '| Return | 10 |',
  '',
  '[external](https://example.com/policy) and [internal](/s/shop/withdrawal)',
].join('\n');

describe('StorefrontMarkdown', () => {
  it('renders the content', () => {
    render(<StorefrontMarkdown content={MARKDOWN} />);

    expect(screen.getByRole('heading', { level: 1, name: 'Terms' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 2, name: 'Returns' })).toBeTruthy();
    expect(screen.getByRole('heading', { level: 3, name: 'Details' })).toBeTruthy();
    expect(screen.getAllByRole('list')).toHaveLength(2);
    expect(screen.getByRole('table')).toBeTruthy();
    expect(screen.getByText('quoted').tagName).toBe('P');
  });

  it('paints the headings and the bold text with the store text color', () => {
    render(<StorefrontMarkdown content={MARKDOWN} />);

    expect(screen.getByRole('heading', { level: 1 }).style.color).toBe(STOREFRONT_TEXT_COLOR);
    expect(screen.getByRole('heading', { level: 3 }).style.color).toBe(STOREFRONT_TEXT_COLOR);
    expect(screen.getByText('bold').style.color).toBe(STOREFRONT_TEXT_COLOR);
  });

  it('paints the links with the store primary color', () => {
    render(<StorefrontMarkdown content={MARKDOWN} />);

    expect(screen.getByRole('link', { name: 'external' }).style.color).toBe(STOREFRONT_PRIMARY_COLOR);
  });

  it('opens external links in a new tab and keeps internal ones in place', () => {
    render(<StorefrontMarkdown content={MARKDOWN} />);

    const external = screen.getByRole('link', { name: 'external' });
    expect(external.getAttribute('target')).toBe('_blank');
    expect(external.getAttribute('rel')).toBe('noopener noreferrer');
    const internal = screen.getByRole('link', { name: 'internal' });
    expect(internal.getAttribute('target')).toBeNull();
    expect(internal.getAttribute('href')).toBe('/s/shop/withdrawal');
  });

  it('paints the secondary text with the shared muted color', () => {
    const html = renderToStaticMarkup(<StorefrontMarkdown content={MARKDOWN} />);

    expect(html).toContain(`color:${STOREFRONT_MUTED_TEXT_COLOR}`);
  });

  it('paints rules, table and code with the store theme', () => {
    const html = renderToStaticMarkup(<StorefrontMarkdown content={MARKDOWN} />);

    expect(html).toContain(`border-color:${STOREFRONT_BORDER_COLOR}`);
    expect(html).toContain(`background-color:${STOREFRONT_SOFT_FILL_COLOR}`);
  });

  it('does not use the app palette', () => {
    const html = renderToStaticMarkup(<StorefrontMarkdown content={MARKDOWN} />);

    for (const appToken of ['text-foreground', 'text-muted-foreground', 'bg-muted', 'text-primary', 'border-border']) {
      expect(html).not.toContain(appToken);
    }
  });

  it('adds no ids to the headings (the store has no table of contents)', () => {
    render(<StorefrontMarkdown content={MARKDOWN} />);

    expect(screen.getByRole('heading', { level: 2 }).getAttribute('id')).toBeNull();
  });
});
