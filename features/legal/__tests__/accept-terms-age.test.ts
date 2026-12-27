/**
 * Age check of the terms gate: the date decides, not a box.
 * Covers the birthday boundary, impossible dates, the future, and the form schema.
 */
import { describe, expect, it } from 'bun:test';

import { acceptTermsSchema } from '@/features/legal/schemas/accept-terms.schema';
import { calculateAge, isAdult, parseBirthDate } from '@/features/legal/utils/age';

const TODAY = new Date(2026, 10, 23); // 23 Nov 2026

describe('parseBirthDate', () => {
    it('accepts a real date and rejects impossible ones', () => {
        expect(parseBirthDate('1990-02-28')).toEqual({ year: 1990, month: 2, day: 28 });
        expect(parseBirthDate('2023-02-30')).toBeNull();
        expect(parseBirthDate('1990-13-01')).toBeNull();
        expect(parseBirthDate('23/11/1990')).toBeNull();
        expect(parseBirthDate('')).toBeNull();
    });
});

describe('calculateAge / isAdult', () => {
    it('is 17 the day before the 18th birthday and 18 on it', () => {
        expect(calculateAge('2008-11-24', TODAY)).toBe(17);
        expect(calculateAge('2008-11-23', TODAY)).toBe(18);
        expect(isAdult('2008-11-24', TODAY)).toBe(false);
        expect(isAdult('2008-11-23', TODAY)).toBe(true);
    });

    it('rejects invalid, future and absurd dates', () => {
        expect(isAdult('2030-01-01', TODAY)).toBe(false);
        expect(isAdult('1800-01-01', TODAY)).toBe(false);
        expect(isAdult('nope', TODAY)).toBe(false);
    });
});

describe('acceptTermsSchema', () => {
    it('passes an adult who confirmed', async () => {
        await expect(acceptTermsSchema.validate({ birthDate: '1990-05-10', confirmed: true })).resolves.toBeTruthy();
    });

    it('rejects a minor with the underage message', async () => {
        const year = new Date().getFullYear() - 10;
        await expect(acceptTermsSchema.validate({ birthDate: `${year}-01-01`, confirmed: true })).rejects.toThrow(
            'legal.acceptTerms.errors.underage',
        );
    });

    it('rejects an unconfirmed box and an impossible date', async () => {
        await expect(acceptTermsSchema.validate({ birthDate: '1990-05-10', confirmed: false })).rejects.toThrow(
            'legal.acceptTerms.errors.mustConfirm',
        );
        await expect(acceptTermsSchema.validate({ birthDate: '2023-02-30', confirmed: true })).rejects.toThrow(
            'legal.acceptTerms.errors.invalidDate',
        );
    });

    it('lets an empty date through for users who already have one saved', async () => {
        await expect(acceptTermsSchema.validate({ birthDate: '', confirmed: true })).resolves.toBeTruthy();
    });
});
