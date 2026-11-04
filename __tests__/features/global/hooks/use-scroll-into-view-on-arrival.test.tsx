/**
 * useScrollIntoViewOnArrival tests
 *
 * A link that arrives already pointing at a section (the stock pencil of the products list, which
 * opens the batches tab of the detail) leaves the page at the top. The hook scrolls the element into
 * view on mount, scrolls again while the page changes height, and stops when the person takes
 * over. These tests render a small component with a stubbed `scrollIntoView` and `ResizeObserver`.
 */

import { describe, it, expect, afterEach, beforeEach } from 'bun:test';
import { useRef } from 'react';

import { render, cleanup, fireEvent } from '@/__tests__/helpers/render-with-intl';
import { useScrollIntoViewOnArrival } from '@/features/global/hooks/use-scroll-into-view-on-arrival';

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
  useScrollIntoViewOnArrival(ref, () => shouldScroll);
  return <div ref={ref}>section</div>;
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

  it('stops following the page when it leaves', () => {
    const { unmount } = render(<Section shouldScroll />);

    unmount();

    expect(disconnects).toBe(1);
  });
});
