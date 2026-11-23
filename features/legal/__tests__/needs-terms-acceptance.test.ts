/**
 * Terms gate: a user goes to /accept-terms when the accepted version is old
 * OR when there is no birth date saved yet (18+ check).
 */
import { describe, expect, it } from 'bun:test';

import { needsTermsAcceptance } from '@/features/legal/utils/needs-terms-acceptance';

const BORN = new Date('1990-01-01T00:00:00.000Z');

describe('needsTermsAcceptance', () => {
    it('lets through a user with the current version and a birth date', () => {
        expect(needsTermsAcceptance({ termsAcceptedVersion: 2, birthDate: BORN }, 2)).toBe(false);
    });

    it('sends a user with an old version', () => {
        expect(needsTermsAcceptance({ termsAcceptedVersion: 1, birthDate: BORN }, 2)).toBe(true);
    });

    it('sends a user without a birth date even when the version is current', () => {
        expect(needsTermsAcceptance({ termsAcceptedVersion: 2, birthDate: null }, 2)).toBe(true);
    });

    it('sends a user without a birth date when no terms are published', () => {
        expect(needsTermsAcceptance({ termsAcceptedVersion: 0, birthDate: null }, undefined)).toBe(true);
    });

    it('does not send a user with a birth date when no terms are published', () => {
        expect(needsTermsAcceptance({ termsAcceptedVersion: 0, birthDate: BORN }, undefined)).toBe(false);
    });
});
