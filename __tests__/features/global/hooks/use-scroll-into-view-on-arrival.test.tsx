/**
 * useScrollIntoViewOnArrival tests
 *
 * A link that arrives already pointing at a section (the stock pencil of the products list, which
 * opens the batches tab of the detail) leaves the page at the top. The hook scrolls the element into
 * view on mount, scrolls again while the page changes height, and stops when the person takes
 * over. These tests render a small component with a stubbed `scrollIntoView` and `ResizeObserver`.
 */

import { describe, it, expect, afterEach, beforeEach, mock } from 'bun:test';
import { useRef } from 'react';

import { render, cleanup, fireEvent, waitFor } from '@/__tests__/helpers/render-with-intl';

// Short times, so the highlight and the settling can be seen ending without waiting seconds
mock.module('@/features/global/constants/scroll-on-arrival.constants', () => ({
  SCROLL_ON_ARRIVAL_QUIET_MS: 200,
  SCROLL_ON_ARRIVAL_MAX_MS: 1500,
  SCROLL_ON_ARRIVAL_HIGHLIGHT_MS: 60,
}));

const { useScrollIntoViewOnArrival } = await import('@/features/global/hooks/use-scroll-into-view-on-arrival');

let scrolls = 0;
let disconnects = 0;
let resizeCallbacks: (() => void)[] = [];
const originalScrollIntoView = Element.prototype.scrollIntoView;
const originalResizeObserver = globalThis.ResizeObserver;

beforeEach(() => {
  scrolls = 0;
  disconnects = 0;
  resizeCallbacks = [];
  Element.prototype.scrollIntoView = () => {
    scrolls += 1;
  };
  globalThis.ResizeObserver = class {
    constructor(callback: () => void) {
      resizeCallbacks.push(callback);
    }
    observe() {}
    disconnect() {
      disconnects += 1;
    }
    unobserve() {}
  } as unknown as typeof ResizeObserver;
});

afterEach(() => {
  cleanup();
  Element.prototype.scrollIntoView = originalScrollIntoView;
  globalThis.ResizeObserver = originalResizeObserver;
});

function Section({ shouldScroll }: { shouldScroll: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const highlighted = useScrollIntoViewOnArrival(ref, () => shouldScroll);
  return (
    <div ref={ref} data-highlighted={highlighted}>
      section
    </div>
  );
}

describe('useScrollIntoViewOnArrival', () => {
  it('scrolls to the element when the page mounts pointing at it', () => {
    render(<Section shouldScroll />);

    expect(scrolls).toBe(1);
  });

  it('does nothing when the page does not point at it', () => {
    render(<Section shouldScroll={false} />);

    expect(scrolls).toBe(0);
    expect(resizeCallbacks.length).toBe(0);
  });

  it('scrolls without animation, so the next change of height does not cut it short', () => {
    const behaviors: unknown[] = [];
    Element.prototype.scrollIntoView = ((options?: ScrollIntoViewOptions) => {
      behaviors.push(options?.behavior);
    }) as typeof Element.prototype.scrollIntoView;

    render(<Section shouldScroll />);

    expect(behaviors).toEqual(['instant']);
  });

  it('scrolls again when the page changes height while it settles', () => {
    render(<Section shouldScroll />);

    resizeCallbacks.forEach((callback) => callback());

    expect(scrolls).toBe(2);
  });

  it.each(['wheel', 'touchstart', 'keydown', 'pointerdown'])('stops following the page once the person does a %s', (eventName) => {
    render(<Section shouldScroll />);
    expect(disconnects).toBe(0);

    fireEvent(window, new Event(eventName));

    expect(disconnects).toBe(1);
  });

  it('marks the element for a moment after arriving, and stops marking it', async () => {
    const { container } = render(<Section shouldScroll />);
    const section = container.firstElementChild as HTMLElement;

    expect(section.dataset.highlighted).toBe('true');
    await waitFor(() => expect(section.dataset.highlighted).toBe('false'));
  });

  it('does not mark an element the page did not point at', () => {
    const { container } = render(<Section shouldScroll={false} />);

    expect((container.firstElementChild as HTMLElement).dataset.highlighted).toBe('false');
  });

  it('keeps following the page while it changes, and stops once it is quiet', async () => {
    render(<Section shouldScroll />);

    // A change of height pushes back the moment the page is taken as settled
    await new Promise((resolve) => setTimeout(resolve, 60));
    resizeCallbacks.forEach((callback) => callback());
    await new Promise((resolve) => setTimeout(resolve, 60));
    expect(disconnects).toBe(0);

    await waitFor(() => expect(disconnects).toBe(1));
  });

  it('stops following the page when it leaves', () => {
    const { unmount } = render(<Section shouldScroll />);

    unmount();

    expect(disconnects).toBe(1);
  });
});
