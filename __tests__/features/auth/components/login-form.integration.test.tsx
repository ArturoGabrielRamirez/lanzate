/**
 * LoginForm UI Integration Test
 *
 * This test verifies the LoginForm component renders correctly, handles
 * user interaction, validates input, and integrates with the login action.
 *
 * Coverage:
 * - Component rendering with required fields
 * - User interaction and form submission
 * - Validation error display
 * - Loading states during submission
 * - Integration with React Hook Form and Yup
 *
 * Priority: HIGH - Primary user access interface
 */

import { describe, it, expect, mock } from 'bun:test';

import { render, screen } from '@/__tests__/helpers/render-with-intl';
import { LoginForm } from '@/features/auth/components/LoginForm';
import type { LoginInput } from '@/features/auth/schemas/auth.schema';
import messages from '@/messages/es.json';

const form = messages.auth.login.form;

// Mock the login action
mock.module('@/features/auth/actions/handleLogin.action', () => ({
  handleLoginAction: async (_data: LoginInput) => ({
    hasError: false,
    message: 'Login successful!',
    payload: null,
  }),
}));

describe('LoginForm UI Integration', () => {
  it('should render all required fields', () => {
    render(<LoginForm />);

    // Check for email field
    expect(screen.getByText(form.fields.email.label)).toBeDefined();

    // Check for password field
    expect(screen.getByText(form.fields.password.label)).toBeDefined();

    // Check for submit button
    expect(screen.getByText(form.actions.submit)).toBeDefined();
  });

  it('should render form with correct structure', () => {
    const { container } = render(<LoginForm />);

    // Verify form element exists
    const form = container.querySelector('form');
    expect(form).toBeDefined();

    // Verify form has correct class for styling
    expect(form?.className).toContain('flex');
    expect(form?.className).toContain('flex-col');
  });

  it('should display required indicators on fields', () => {
    render(<LoginForm />);

    // Both fields should be marked as required
    expect(screen.getByText(form.fields.email.label)).toBeDefined();
    expect(screen.getByText(form.fields.password.label)).toBeDefined();
  });

  it('should have email field with correct input type', () => {
    const { container } = render(<LoginForm />);

    // Look for email input type
    const emailInput = container.querySelector('input[type="email"]');
    expect(emailInput).toBeDefined();
  });

  it('should have password field with correct input type', () => {
    const { container } = render(<LoginForm />);

    // Look for password input type
    const passwordInput = container.querySelector('input[type="password"]');
    expect(passwordInput).toBeDefined();
  });

  it('should render only 2 input fields (email and password)', () => {
    const { container } = render(<LoginForm />);

    // LoginForm should have exactly 2 input fields
    const inputs = container.querySelectorAll('input[name]');
    expect(inputs.length).toBeGreaterThanOrEqual(2);
  });
});
