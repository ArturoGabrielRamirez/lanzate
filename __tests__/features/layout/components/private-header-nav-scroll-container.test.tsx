import { afterEach, beforeEach, describe, expect, it } from 'bun:test';

import { render, cleanup, waitFor } from '@/__tests__/helpers/render-with-intl';
import { PrivateHeaderNavScrollContainer } from '@/features/layout/components/private-header-nav-scroll-container';

afterEach(() => {
  cleanup();
});

function setScrollY(value: number) {
  Object.defineProperty(window, 'scrollY', {
    value,
    writable: true,
    configurable: true,
  });
}

describe('PrivateHeaderNavScrollContainer', () => {
  beforeEach(() => {
    setScrollY(0);

    window.requestAnimationFrame = (callback: FrameRequestCallback) => {
      callback(0);
      return 1;
    };

    window.cancelAnimationFrame = () => {};
  });

  it('does not apply background/blur at the top', () => {
    const { container } = render(
      <PrivateHeaderNavScrollContainer>
        <div>Child</div>
      </PrivateHeaderNavScrollContainer>
    );

    const nav = container.querySelector('nav');
    expect(nav).toBeTruthy();

    const inner = nav?.firstElementChild as HTMLElement | null;
    expect(inner).toBeTruthy();

    expect(inner?.className.includes('bg-background/20')).toBe(false);
    expect(inner?.className.includes('backdrop-blur-sm')).toBe(false);
  });

  it('keeps no background or blur once scrolled: the solid fill lives on PrivateHeaderShell', async () => {
    const { container } = render(
      <PrivateHeaderNavScrollContainer>
        <div>Child</div>
      </PrivateHeaderNavScrollContainer>
    );

    setScrollY(100);
    window.dispatchEvent(new Event('scroll'));

    // Give a scroll listener, if there were one, time to run
    await waitFor(() => {
      const inner = container.querySelector('nav')?.firstElementChild as HTMLElement | null;
      expect(inner).toBeTruthy();
      expect(inner?.className.includes('bg-background/20')).toBe(false);
      expect(inner?.className.includes('backdrop-blur-sm')).toBe(false);
    });
  });
});

