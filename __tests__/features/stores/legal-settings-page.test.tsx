/**
 * StoreLegalEditForm Tests (Task Group 5.1)
 *
 * Tests:
 *   1. StoreLegalEditForm renders a markdown textarea and a "Publicar" button
 *   2. Clicking "Publicar" calls updateStoreLegalContentAction and shows a success toast
 *
 * Note: useTranslations is mocked to return the i18n key as the value, so
 * the "Publicar" button renders as "publish" in the test environment.
 * The regex /publish/i covers both environments (key in test, translated in prod).
 */
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, mock } from 'bun:test';

// ── Action mock — captured reference for per-test inspection ─────────────────
const mockUpdateAction = mock(async () => ({
    hasError: false,
    message: 'success.storeLegalContent.published',
    payload: null,
}));

// ── All external mocks must come BEFORE the component import ─────────────────

mock.module('next-intl', () => ({
    useTranslations: () => (key: string) => key,
}));

mock.module('sonner', () => ({
    toast: {
        success: mock(() => {}),
        error: mock(() => {}),
    },
}));

mock.module(
    '@/features/stores/actions/update-store-legal-content.action',
    () => ({ updateStoreLegalContentAction: mockUpdateAction }),
);

// ── Import after mocks ────────────────────────────────────────────────────────
import { toast } from 'sonner';

import { render, waitFor, cleanup } from '@/__tests__/helpers/render-with-intl';
import { StoreLegalEditForm } from '@/features/stores/components/settings/legal/store-legal-edit-form';

// ── Teardown ──────────────────────────────────────────────────────────────────
afterEach(() => {
    cleanup();
});

// ─────────────────────────────────────────────────────────────────────────────

describe('StoreLegalEditForm', () => {
    // ── Test 1: renders markdown textarea and "Publicar" button ───────────────
    it('renders a markdown textarea and a Publicar button', () => {
        const { getByRole, getByPlaceholderText } = render(
            <StoreLegalEditForm storeId="store-1" initialContent={null} />,
        );

        // Textarea is identified by its placeholder: the translations mock returns the i18n key
        const textarea = getByPlaceholderText(/textareaPlaceholder/);
        expect(textarea).toBeDefined();

        // The publish button: translations mock returns the i18n key "publish",
        // so the regex /publish/i matches in both test and production contexts.
        const publishButton = getByRole('button', { name: /publish/i });
        expect(publishButton).toBeDefined();
    });

    // ── Test 2: clicking Publicar calls action and shows success toast ─────────
    it('calls updateStoreLegalContentAction and shows success toast on click', async () => {
        const user = userEvent.setup();

        const { getByRole } = render(
            <StoreLegalEditForm storeId="store-1" initialContent="Términos de prueba" />,
        );

        // Get the publish button (translations mock returns key "publish")
        const publishButton = getByRole('button', { name: /publish/i });
        await user.click(publishButton);

        await waitFor(() => {
            expect(mockUpdateAction).toHaveBeenCalledTimes(1);
        });

        await waitFor(() => {
            expect(toast.success).toHaveBeenCalledTimes(1);
        });
    });
});
