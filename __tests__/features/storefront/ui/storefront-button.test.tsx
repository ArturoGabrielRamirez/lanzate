/**
 * StorefrontButton Tests
 *
 * Verifies the variants paint with the store's theme, `link` and `bare` default to no size, the
 * loading state disables the button, `asChild` gives its look to another element, the icons
 * render around the label, and the caller's style still wins.
 */

import { describe, expect, it } from 'bun:test';
import { renderToStaticMarkup } from 'react-dom/server';

import { fireEvent, render, screen } from '@/__tests__/helpers/render-with-intl';
import { StorefrontButton } from '@/features/storefront/components/ui/storefront-button';
import {
  STOREFRONT_FIELD_BORDER_COLOR,
  STOREFRONT_MUTED_TEXT_COLOR,
  STOREFRONT_PRIMARY_COLOR,
  STOREFRONT_TEXT_COLOR,
} from '@/features/storefront/constants/storefront-ui.constants';

// happy-dom drops `color-mix(...)` when it is assigned to an element's style, browsers do not:
// the colors that use it are checked in the server-rendered markup instead.

describe('StorefrontButton', () => {
  it('is a button painted with the store primary color by default', () => {
    render(<StorefrontButton>Pay</StorefrontButton>);

    const button = screen.getByRole('button', { name: 'Pay' });
    expect(button.style.backgroundColor).toBe(STOREFRONT_PRIMARY_COLOR);
    expect(button.getAttribute('data-variant')).toBe('default');
    expect(button.getAttribute('data-size')).toBe('default');
    expect(button.className).toContain('h-8');
  });

  it('paints the outline variant with the store text color and a stronger border', () => {
    render(<StorefrontButton variant="outline">Back</StorefrontButton>);
    const html = renderToStaticMarkup(<StorefrontButton variant="outline">Back</StorefrontButton>);

    expect(screen.getByRole('button', { name: 'Back' }).style.color).toBe(STOREFRONT_TEXT_COLOR);
    expect(html).toContain(`border-color:${STOREFRONT_FIELD_BORDER_COLOR}`);
  });

  it('paints the link variant with the muted color', () => {
    const html = renderToStaticMarkup(<StorefrontButton variant="link">Terms</StorefrontButton>);

    expect(html).toContain(`color:${STOREFRONT_MUTED_TEXT_COLOR}`);
    expect(html).toContain('underline');
  });

  it.each(['link', 'bare'] as const)('has no size by default for %s', (variant) => {
    render(<StorefrontButton variant={variant}>Option</StorefrontButton>);

    const button = screen.getByRole('button', { name: 'Option' });
    expect(button.getAttribute('data-size')).toBe('none');
    expect(button.className).not.toContain('h-8');
  });

  it('paints nothing in the bare variant', () => {
    render(<StorefrontButton variant="bare">Swatch</StorefrontButton>);

    const button = screen.getByRole('button', { name: 'Swatch' });
    expect(button.style.backgroundColor).toBe('');
    expect(button.style.color).toBe('');
  });

  it('applies the sizes', () => {
    render(
      <>
        <StorefrontButton size="sm">Small</StorefrontButton>
        <StorefrontButton size="lg">Large</StorefrontButton>
        <StorefrontButton size="icon" aria-label="Icon" />
      </>,
    );

    expect(screen.getByRole('button', { name: 'Small' }).className).toContain('h-7');
    expect(screen.getByRole('button', { name: 'Large' }).className).toContain('h-9');
    expect(screen.getByRole('button', { name: 'Icon' }).className).toContain('size-8');
  });

  it('calls onClick and respects disabled', () => {
    let clicks = 0;
    render(
      <>
        <StorefrontButton onClick={() => (clicks += 1)}>On</StorefrontButton>
        <StorefrontButton disabled onClick={() => (clicks += 10)}>
          Off
        </StorefrontButton>
      </>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'On' }));
    expect(clicks).toBe(1);
    expect((screen.getByRole('button', { name: 'Off' }) as HTMLButtonElement).disabled).toBe(true);
  });

  it('disables itself and shows a spinner while loading', () => {
    render(
      <StorefrontButton isLoading startIcon={<span data-testid="start" />}>
        Saving
      </StorefrontButton>,
    );

    const button = screen.getByRole('button', { name: 'Saving' }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
    expect(button.getAttribute('aria-busy')).toBe('true');
    expect(button.querySelector('svg')).toBeTruthy();
    expect(screen.queryByTestId('start')).toBeNull();
  });

  it('renders the icons around the label', () => {
    render(
      <StorefrontButton startIcon={<span data-testid="start" />} endIcon={<span data-testid="end" />}>
        Next
      </StorefrontButton>,
    );

    const children = Array.from(screen.getByRole('button', { name: 'Next' }).childNodes);
    expect((children[0] as HTMLElement).getAttribute('data-testid')).toBe('start');
    expect(children[1].textContent).toBe('Next');
    expect((children[2] as HTMLElement).getAttribute('data-testid')).toBe('end');
  });

  it('gives its look to the child with asChild', () => {
    render(
      <StorefrontButton asChild variant="outline">
        <a href="https://example.com/products">Products</a>
      </StorefrontButton>,
    );

    const link = screen.getByRole('link', { name: 'Products' });
    expect(link.getAttribute('href')).toBe('https://example.com/products');
    expect(link.getAttribute('data-slot')).toBe('storefront-button');
    expect(link.style.color).toBe(STOREFRONT_TEXT_COLOR);
  });

  it('lets style override the theme and merges className', () => {
    render(
      <StorefrontButton className="w-full" style={{ backgroundColor: 'black' }}>
        Wide
      </StorefrontButton>,
    );

    const button = screen.getByRole('button', { name: 'Wide' });
    expect(button.style.backgroundColor).toBe('black');
    expect(button.className).toContain('w-full');
  });
});
