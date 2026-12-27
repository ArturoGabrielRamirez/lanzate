/**
 * GeneralSettingsSkeleton (settings reorganization, stage 7)
 *
 * The skeleton mirrors the real screen: the new "Store details" card first, then the access card
 * (with the "Pause team operations" and storefront items intact), then the WhatsApp skeleton.
 */
import { afterEach, describe, expect, it } from 'bun:test';

import { cleanup, render } from '@/__tests__/helpers/render-with-intl';
import { GeneralSettingsSkeleton } from '@/features/stores/components/settings/general/general-settings-skeleton';
import es from '@/messages/es.json';

afterEach(() => cleanup());

describe('GeneralSettingsSkeleton', () => {
  it('shows the Store details card title and description', () => {
    const { container } = render(<GeneralSettingsSkeleton />);
    expect(container.textContent).toContain(es.store.settings.general.basicInfo.title);
    expect(container.textContent).toContain(es.store.settings.general.basicInfo.description);
  });

  it('puts the Store details card before the access card', () => {
    const { container } = render(<GeneralSettingsSkeleton />);
    const text = container.textContent ?? '';
    expect(text.indexOf(es.store.settings.general.basicInfo.title)).toBeLessThan(
      text.indexOf(es.store.settings.general.access.title),
    );
  });

  it('keeps the pauseTeam label and the storefront label', () => {
    const { container } = render(<GeneralSettingsSkeleton />);
    expect(container.textContent).toContain(es.store.settings.general.pauseTeam.label);
    expect(container.textContent).toContain(es.store.settings.general.storefrontEnabled.label);
    expect(container.textContent).not.toContain('Tienda habilitada');
  });

  it('has no save button and no inputs (it is only a placeholder)', () => {
    const { container } = render(<GeneralSettingsSkeleton />);
    expect(container.querySelector('[data-settings-save]')).toBeNull();
    expect(container.querySelector('input, textarea')).toBeNull();
  });
});
