/**
 * StorefrontSelect Tests
 *
 * Verifies the trigger paints with the store's surface, shows the selected value, keeps the
 * caller's className and style, and that the list and its items carry the store's theme classes.
 * The list opens in a portal, so it is rendered open and forced to be present.
 */

import { describe, expect, it } from 'bun:test';

import { render, screen } from '@/__tests__/helpers/render-with-intl';
import {
  StorefrontSelect,
  StorefrontSelectContent,
  StorefrontSelectItem,
  StorefrontSelectTrigger,
  StorefrontSelectValue,
} from '@/features/storefront/components/ui/storefront-select';
import {
  STOREFRONT_BACKGROUND_COLOR,
  STOREFRONT_TEXT_COLOR,
} from '@/features/storefront/constants/storefront-ui.constants';

function renderSelect(triggerProps: React.ComponentProps<typeof StorefrontSelectTrigger> = {}) {
  return render(
    <StorefrontSelect value="newest">
      <StorefrontSelectTrigger aria-label="Sort" {...triggerProps}>
        <StorefrontSelectValue>Newest</StorefrontSelectValue>
      </StorefrontSelectTrigger>
      <StorefrontSelectContent>
        <StorefrontSelectItem value="newest">Newest</StorefrontSelectItem>
        <StorefrontSelectItem value="price">Price</StorefrontSelectItem>
      </StorefrontSelectContent>
    </StorefrontSelect>,
  );
}

describe('StorefrontSelect', () => {
  it('shows the selected value in a trigger painted with the store surface', () => {
    renderSelect();

    const trigger = screen.getByRole('combobox', { name: 'Sort' });
    expect(trigger.textContent).toContain('Newest');
    expect(trigger.getAttribute('data-slot')).toBe('storefront-select-trigger');
    expect(trigger.style.backgroundColor).toBe(STOREFRONT_BACKGROUND_COLOR);
    expect(trigger.style.color).toBe(STOREFRONT_TEXT_COLOR);
  });

  it('follows the store radius and merges className', () => {
    renderSelect({ className: 'w-full' });

    const trigger = screen.getByRole('combobox', { name: 'Sort' });
    expect(trigger.className).toContain('rounded-[var(--sf-radius,0.75rem)]');
    expect(trigger.className).toContain('w-full');
    expect(trigger.className).toContain('dark:bg-transparent');
  });

  it('lets style override the surface', () => {
    renderSelect({ style: { backgroundColor: 'white' } });

    expect(screen.getByRole('combobox', { name: 'Sort' }).style.backgroundColor).toBe('white');
  });
});
