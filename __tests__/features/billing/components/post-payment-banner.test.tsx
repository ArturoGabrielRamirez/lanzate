/**
 * PostPaymentBanner Component Tests
 *
 * Tests the PostPaymentBanner component for:
 * - Renders a success alert when collection_status=approved
 * - Renders a processing/info alert when collection_status=pending
 * - Renders nothing when collection_status param is absent
 *
 * Priority: HIGH — Post-payment UX feedback for subscription upgrade flow
 */

import { render, cleanup } from '@testing-library/react';
import { describe, it, expect, afterEach, mock } from 'bun:test';

// Mock next-intl translations to return the key as the value
mock.module('next-intl', () => ({
  useTranslations: () => (key: string) => key,
}));

// Mock useSearchParams so we can control the URL params in tests
const mockGet = mock((_key: string): string | null => null);

mock.module('next/navigation', () => ({
  useSearchParams: () => ({ get: mockGet }),
  useRouter: () => ({ push: mock(() => {}) }),
}));

// Import after mocking
import { PostPaymentBanner } from '@/features/billing/components/post-payment-banner';

afterEach(() => {
  cleanup();
  mockGet.mockReset();
});

describe('PostPaymentBanner Component', () => {
  describe('approved collection_status', () => {
    it('should render a success alert when collection_status is "approved"', () => {
      // Arrange: simulate MercadoPago redirect with approved status
      mockGet.mockImplementation((key: string) =>
        key === 'collection_status' ? 'approved' : null
      );

      const { container, getByRole } = render(<PostPaymentBanner />);

      // The Alert component renders with role="alert"
      const alert = getByRole('alert');
      expect(alert).toBeDefined();

      // The component should not render null (container should have content)
      expect(container.firstChild).not.toBeNull();

      // Verify it shows the approved title key (mocked translation returns the key)
      expect(container.textContent).toContain('approved.title');
      expect(container.textContent).toContain('approved.description');
    });
  });

  describe('pending collection_status', () => {
    it('should render a processing/info alert when collection_status is "pending"', () => {
      // Arrange: simulate MercadoPago redirect with pending/in-process status
      mockGet.mockImplementation((key: string) =>
        key === 'collection_status' ? 'pending' : null
      );

      const { container, getByRole } = render(<PostPaymentBanner />);

      // The Alert component renders with role="alert"
      const alert = getByRole('alert');
      expect(alert).toBeDefined();

      // Verify it shows the processing title key (mocked translation returns the key)
      expect(container.textContent).toContain('processing.title');
      expect(container.textContent).toContain('processing.description');
    });
  });

  describe('absent collection_status', () => {
    it('should render nothing when collection_status param is absent', () => {
      // Arrange: no collection_status in URL (normal page load)
      mockGet.mockImplementation((_key: string) => null);

      const { container } = render(<PostPaymentBanner />);

      // Component must return null when no param is present
      expect(container.firstChild).toBeNull();
    });
  });
});
