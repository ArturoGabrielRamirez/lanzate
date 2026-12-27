/**
 * DetailActionsCard Tests
 *
 * The actions card shows its title and buttons; the dialogs go outside the card.
 */

import { describe, it, expect, afterEach } from 'bun:test';

import { render, screen, cleanup } from '@/__tests__/helpers/render-with-intl';
import { DetailActionsCard } from '@/features/global/components/detail-actions-card';

afterEach(() => {
  cleanup();
});

describe('DetailActionsCard', () => {
  it('renders the title and the buttons', () => {
    render(
      <DetailActionsCard title="Actions">
        <button type="button">Edit</button>
        <button type="button">Delete</button>
      </DetailActionsCard>,
    );
    expect(screen.getByText('Actions')).toBeTruthy();
    expect(screen.getAllByRole('button').length).toBe(2);
  });

  it('renders the dialogs outside the card frame', () => {
    render(
      <DetailActionsCard title="Actions" dialogs={<div data-testid="dlg" />}>
        <button type="button">Edit</button>
      </DetailActionsCard>,
    );
    const card = screen.getByText('Actions').closest('div.border')!;
    expect(card.contains(screen.getByRole('button', { name: 'Edit' }))).toBe(true);
    expect(card.contains(screen.getByTestId('dlg'))).toBe(false);
  });
});
