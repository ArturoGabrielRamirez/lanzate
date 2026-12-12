/**
 * EmptyState Tests
 *
 * The default frame and icon box use the global 4px radius ("control"); `rounded` only offers that value.
 */

import { afterEach, describe, expect, it } from 'bun:test';

import { cleanup, render, screen } from '@/__tests__/helpers/render-with-intl';
import { EmptyState } from '@/features/global/components/empty-state/empty-state';

afterEach(() => {
  cleanup();
});

function renderEmptyState(props: Partial<React.ComponentProps<typeof EmptyState>> = {}) {
  render(<EmptyState icon={<span data-testid="ic" />} title="Title" description="Desc" {...props} />);
  return {
    frame: document.querySelector('[data-slot="empty-state"]') as HTMLElement,
    iconBox: screen.getByTestId('ic').parentElement as HTMLElement,
  };
}

describe('EmptyState', () => {
  it('uses the 4px radius by default, in the frame and in the icon box', () => {
    const { frame, iconBox } = renderEmptyState();

    expect(frame.className).toContain('rounded-[4px]');
    expect(iconBox.className).toContain('rounded-[4px]');
    expect(frame.className).not.toContain('rounded-md');
    expect(iconBox.className).not.toContain('rounded-md');
  });

  it('keeps the 4px radius in the compact size too', () => {
    const { frame, iconBox } = renderEmptyState({ size: 'compact' });

    expect(frame.className).toContain('rounded-[4px]');
    expect(iconBox.className).toContain('rounded-[4px]');
  });

  it('shows the title, the description and the action; the description is optional', () => {
    renderEmptyState({ action: <button>Go</button> });
    expect(screen.getByText('Title')).toBeTruthy();
    expect(screen.getByText('Desc')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Go' })).toBeTruthy();

    cleanup();
    renderEmptyState({ description: undefined });
    expect(screen.queryByText('Desc')).toBeNull();
  });
});
