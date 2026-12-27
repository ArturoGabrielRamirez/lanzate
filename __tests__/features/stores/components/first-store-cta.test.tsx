/**
 * FirstStoreCTA (first-time guidance, stage 2A)
 * The card no longer dims itself (opacity-50 until hover): neither the item nor the button.
 */

import { cleanup, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'bun:test';

import { render } from '@/__tests__/helpers/render-with-intl';
import { ONBOARDING_IDS } from '@/features/onboarding/constants/onboarding-ids';
import { FirstStoreCTA } from '@/features/stores/components/first-store-cta';
import es from '@/messages/es.json';

afterEach(cleanup);

describe('FirstStoreCTA', () => {
  it('renders the heading and the create button (enabled)', () => {
    render(<FirstStoreCTA currentStoreCount={0} accountType="FREE" />);
    expect(screen.getAllByText(es.store.firstStore.heading).length).toBeGreaterThan(0);
    const button = document.getElementById(ONBOARDING_IDS.firstStoreButton) as HTMLButtonElement;
    expect(button).toBeTruthy();
    expect(button.disabled).toBe(false);
  });

  it('no element of the card has the opacity-50 class (item, wrapper or button wrapper)', () => {
    const { container } = render(<FirstStoreCTA currentStoreCount={0} accountType="FREE" />);
    const dimmed = Array.from(container.querySelectorAll('*')).filter((el) => el.classList.contains('opacity-50'));
    expect(dimmed).toHaveLength(0);
    expect(container.innerHTML).not.toContain('group-hover:opacity-100');
  });
});
