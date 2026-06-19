/**
 * Re-acceptance gate tests for the legal feature.
 *
 * Tests the logic that determines whether an authenticated user should be
 * redirected to the /accept-terms interstitial page before accessing any
 * private route.
 *
 * All logic is inlined to avoid import chain issues with next/headers,
 * next/navigation, and next-intl in the unit test environment.
 */
import { describe, expect, it } from 'vitest';

// ── Inline re-acceptance gate logic ───────────────────────────────────────────

interface DbUser {
    id: string;
    email: string;
    termsAcceptedVersion: number;
}

interface PublishedTerms {
    version: number;
    content: string;
}

/**
 * Mirrors the gate logic in `app/[locale]/(private)/layout.tsx`.
 *
 * Returns true when the user's accepted version is older than the published
 * version and they are NOT already on the /accept-terms path.
 */
function shouldRedirectToAcceptTerms(
    dbUser: DbUser,
    termsContent: PublishedTerms | null,
    pathname: string,
): boolean {
    // Skip redirect check if user is already on the accept-terms page
    const isOnAcceptTerms = pathname.includes('/accept-terms');
    if (isOnAcceptTerms) return false;

    if (!termsContent || termsContent.version <= 0) return false;

    return dbUser.termsAcceptedVersion < termsContent.version;
}

// ── Tests ──────────────────────────────────────────────────────────────────────

describe('Private layout — re-acceptance gate', () => {
    it('redirects user to /accept-terms when their accepted version is older than published version', () => {
        const user: DbUser = { id: 'u1', email: 'user@test.com', termsAcceptedVersion: 1 };
        const terms: PublishedTerms = { version: 2, content: 'New terms content' };

        const result = shouldRedirectToAcceptTerms(user, terms, '/es/dashboard');
        expect(result).toBe(true);
    });

    it('does NOT redirect when user accepted version matches published version', () => {
        const user: DbUser = { id: 'u1', email: 'user@test.com', termsAcceptedVersion: 2 };
        const terms: PublishedTerms = { version: 2, content: 'Terms content' };

        const result = shouldRedirectToAcceptTerms(user, terms, '/es/dashboard');
        expect(result).toBe(false);
    });

    it('does NOT redirect when user is already on the /accept-terms route', () => {
        const user: DbUser = { id: 'u1', email: 'user@test.com', termsAcceptedVersion: 0 };
        const terms: PublishedTerms = { version: 3, content: 'Latest terms' };

        const result = shouldRedirectToAcceptTerms(user, terms, '/es/accept-terms');
        expect(result).toBe(false);
    });

    it('does NOT redirect when no terms have been published yet (null content)', () => {
        const user: DbUser = { id: 'u1', email: 'user@test.com', termsAcceptedVersion: 0 };

        const result = shouldRedirectToAcceptTerms(user, null, '/es/dashboard');
        expect(result).toBe(false);
    });

    it('redirects a brand-new user (termsAcceptedVersion=0) once terms are published', () => {
        const user: DbUser = { id: 'u2', email: 'new@test.com', termsAcceptedVersion: 0 };
        const terms: PublishedTerms = { version: 1, content: 'First terms' };

        const result = shouldRedirectToAcceptTerms(user, terms, '/es/profile');
        expect(result).toBe(true);
    });

    it('does NOT redirect if already on /accept-terms even with version mismatch', () => {
        const user: DbUser = { id: 'u2', email: 'new@test.com', termsAcceptedVersion: 0 };
        const terms: PublishedTerms = { version: 5, content: 'Very new terms' };

        // Already on accept-terms — should NOT redirect again (loop prevention)
        const result = shouldRedirectToAcceptTerms(user, terms, '/es/accept-terms');
        expect(result).toBe(false);
    });
});
