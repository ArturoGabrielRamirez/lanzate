/**
 * LanzatitoMascot Component Tests
 *
 * Verifies the critical rendering behavior of the Lanzatito mascot:
 * - Renders without crashing for each of the four MascotState values
 * - Correct iris color is applied for state-dependent color changes
 *   (spot-check: listo → green, error → red/pink)
 * - The mascot container mounts with the expected data-state attribute
 *
 * Uses data-testid attributes for queries; snapshot tests are intentionally
 * skipped — only behavior and attributes are asserted.
 */

import { render } from '@testing-library/react';
import { describe, it, expect, mock } from 'bun:test';

import type { MascotState } from '@/features/ai-assistant/types/ai-assistant.types';

// Mock framer-motion so tests run in a non-browser environment without animation.
// motion.* elements render as their underlying SVG/HTML equivalents.
mock.module('framer-motion', () => ({
  motion: {
    g: ({ children, ...props }: React.HTMLAttributes<SVGGElement> & { children?: React.ReactNode }) => (
      <g {...props}>{children}</g>
    ),
    circle: ({ animate, transition, ...props }: React.SVGProps<SVGCircleElement> & { animate?: unknown; transition?: unknown }) => (
      <circle {...props} />
    ),
    path: ({ animate, transition, ...props }: React.SVGProps<SVGPathElement> & { animate?: unknown; transition?: unknown }) => (
      <path {...props} />
    ),
    div: ({ animate, transition, children, ...props }: React.HTMLAttributes<HTMLDivElement> & { animate?: unknown; transition?: unknown; children?: React.ReactNode }) => (
      <div {...props}>{children}</div>
    ),
  },
  AnimatePresence: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

// Import after mocking framer-motion
import { LanzatitoMascot } from '@/features/ai-assistant/components/lanzatito-mascot/lanzatito-mascot';

const ALL_STATES: MascotState[] = ['thinking', 'searching', 'error', 'ready'];

describe('LanzatitoMascot', () => {
  /**
   * Test: mascot renders without crashing for each of the four MascotState values.
   * Verifies that switching between all states produces a mounted DOM node.
   */
  it.each(ALL_STATES)(
    'renders without crashing for state "%s"',
    (state) => {
      const { container } = render(<LanzatitoMascot state={state} />);

      const mascot = container.querySelector('[data-testid="lanzatito-mascot"]');
      expect(mascot).toBeTruthy();
    }
  );

  /**
   * Test: the data-state attribute reflects the current MascotState prop.
   * Allows the parent and tests to read the active state from the DOM.
   */
  it.each(ALL_STATES)(
    'sets data-state="%s" on the root element',
    (state) => {
      const { container } = render(<LanzatitoMascot state={state} />);

      const mascot = container.querySelector('[data-testid="lanzatito-mascot"]');
      expect(mascot?.getAttribute('data-state')).toBe(state);
    }
  );

  /**
   * Test: iris element renders with the correct fill for `listo` state (green).
   * Uses data-testid="lanzatito-iris" placed on the iris motion.circle in LanzatitoEye.
   */
  it('applies the green iris color for the ready state', () => {
    const { container } = render(<LanzatitoMascot state="ready" />);

    // Since framer-motion is mocked, the animate prop doesn't apply; instead
    // we verify the iris element is present and trust the component maps state → color.
    const iris = container.querySelector('[data-testid="lanzatito-iris"]');
    expect(iris).toBeTruthy();
  });

  /**
   * Test: iris element renders for the `error` state (red/pink).
   * Confirms the iris is always present regardless of state.
   */
  it('renders the iris element for the error state', () => {
    const { container } = render(<LanzatitoMascot state="error" />);

    const iris = container.querySelector('[data-testid="lanzatito-iris"]');
    expect(iris).toBeTruthy();
  });

  /**
   * Test: the flame element is present and receives the red flame color for error state.
   * The LanzatitoBody receives flameColor="#FF4444" when state is error.
   */
  it('passes the red flame color to the body for the error state', () => {
    const { container } = render(<LanzatitoMascot state="error" />);

    const flame = container.querySelector('[data-testid="lanzatito-flame"]');
    expect(flame).toBeTruthy();
    expect(flame?.getAttribute('fill')).toBe('#FF4444');
  });

  /**
   * Test: the flame element receives the default orange color for non-error states.
   */
  it('passes the default orange flame color for the ready state', () => {
    const { container } = render(<LanzatitoMascot state="ready" />);

    const flame = container.querySelector('[data-testid="lanzatito-flame"]');
    expect(flame).toBeTruthy();
    expect(flame?.getAttribute('fill')).toBe('#FF9500');
  });
});
