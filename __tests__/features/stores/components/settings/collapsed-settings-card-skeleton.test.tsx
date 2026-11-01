/**
 * CollapsedSettingsCardSkeleton Tests
 *
 * The loading state of a settings card that starts collapsed: only its header, because drawing
 * the content of a card the page shows closed made the skeleton much taller than the page.
 */

import { describe, it, expect, afterEach } from 'bun:test';

import { render, screen, cleanup } from '@/__tests__/helpers/render-with-intl';
import { CollapsedSettingsCardSkeleton } from '@/features/stores/components/settings/collapsed-settings-card-skeleton';

afterEach(() => {
  cleanup();
});

describe('CollapsedSettingsCardSkeleton', () => {
  it('shows the title and description of the card', () => {
    render(<CollapsedSettingsCardSkeleton title="Permisos" description="Quién puede qué" icon={<span />} />);

    expect(screen.getByText('Permisos')).toBeDefined();
    expect(screen.getByText('Quién puede qué')).toBeDefined();
  });

  it('draws no content below the header', () => {
    const { container } = render(<CollapsedSettingsCardSkeleton title="Permisos" description="Quién puede qué" icon={<span />} />);

    expect(container.querySelector('[data-slot="base-card-content"]')).toBeNull();
  });
});
