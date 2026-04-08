import { render, cleanup, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it } from 'bun:test';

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

  it('applies background/blur once scrolled past 64px', async () => {
    const { container } = render(
      <PrivateHeaderNavScrollContainer>
        <div>Child</div>
      </PrivateHeaderNavScrollContainer>
    );

    setScrollY(100);
    window.dispatchEvent(new Event('scroll'));

    const nav = container.querySelector('nav');
    const inner = nav?.firstElementChild as HTMLElement | null;

    await waitFor(() => {
      expect(inner?.className.includes('bg-background/20')).toBe(true);
      expect(inner?.className.includes('backdrop-blur-sm')).toBe(true);
    });
  });
});

