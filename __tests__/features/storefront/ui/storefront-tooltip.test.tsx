/**
 * StorefrontTooltip Tests
 *
 * Verifies the store's tooltip shows its text, is the inverse of the store (its text color as
 * background) and does not use the app's primary color, arrow included.
 */

import { afterEach, describe, expect, it } from 'bun:test';

import { cleanup, render, screen } from '@/__tests__/helpers/render-with-intl';
import {
  StorefrontTooltip,
  StorefrontTooltipContent,
  StorefrontTooltipProvider,
  StorefrontTooltipTrigger,
} from '@/features/storefront/components/ui/storefront-tooltip';

afterEach(cleanup);

function Sample({ open }: { open: boolean }) {
  return (
    <StorefrontTooltipProvider>
      <StorefrontTooltip open={open}>
        <StorefrontTooltipTrigger asChild>
          <button>Branch</button>
        </StorefrontTooltipTrigger>
        <StorefrontTooltipContent>Not enough stock here</StorefrontTooltipContent>
      </StorefrontTooltip>
    </StorefrontTooltipProvider>
  );
}

function content() {
  return document.querySelector('[data-slot="storefront-tooltip-content"]') as HTMLElement;
}

describe('StorefrontTooltip', () => {
  it('shows nothing while closed', () => {
    render(<Sample open={false} />);

    expect(content()).toBeNull();
    expect(screen.getByRole('button', { name: 'Branch' })).toBeTruthy();
  });

  it('shows its text when open', () => {
    render(<Sample open />);

    expect(screen.getByRole('tooltip').textContent).toContain('Not enough stock here');
    expect(content()).toBeTruthy();
  });

  it('is the inverse of the store and not the app primary color', () => {
    render(<Sample open />);

    const className = content().className;
    expect(className).toContain('bg-[var(--sf-text)]');
    expect(className).toContain('text-[var(--sf-bg)]');
    expect(className).not.toContain('bg-primary');
  });

  it('colors its arrow with the store too', () => {
    render(<Sample open />);

    const arrow = content().querySelector('svg') as SVGElement;
    const className = arrow.getAttribute('class') ?? '';
    expect(className).toContain('fill-[var(--sf-text)]');
    expect(className).not.toContain('fill-primary');
  });
});
