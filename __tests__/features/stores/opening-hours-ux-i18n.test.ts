/**
 * Opening Hours UX Redesign — i18n Key Presence Tests
 *
 * Verifies that the translation files contain the new keys required by the
 * compact-card + dialog redesign and have dropped the copy-schedule keys.
 *
 * Both locales must keep identical key sets under
 * `store.create.branch.steps.openingHours`.
 */

import { describe, it, expect } from 'bun:test';

import enMessages from '@/messages/en.json';
import esMessages from '@/messages/es.json';

// Type-relaxing helper so we can walk nested locale JSON without enumerating
// every key in TS — the test asserts shape via runtime keys.
function openingHours(messages: unknown): Record<string, unknown> {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    return (messages as any).store.create.branch.steps.openingHours;
}

const DAY_KEYS_SHORT = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;

describe('es.json — openingHours key presence', () => {
    const oh = openingHours(esMessages);

    it('contains the new keys editSchedule, overlapBadge, and daysFull (all 7 days)', () => {
        expect(oh.editSchedule).toBeTypeOf('string');
        expect(oh.overlapBadge).toBeTypeOf('string');

        const daysFull = oh.daysFull as Record<string, string>;
        expect(daysFull).toBeTypeOf('object');
        for (const key of DAY_KEYS_SHORT) {
            expect(daysFull[key]).toBeTypeOf('string');
        }
    });

    it('does not contain the removed copySchedule and copyTo keys', () => {
        const keys = Object.keys(oh);
        expect(keys).not.toContain('copySchedule');
        expect(keys).not.toContain('copyTo');
    });

    // ScheduleCard shows it for a group with no days
    it('contains noDays, which ScheduleCard shows for a group with no days', () => {
        expect(oh.noDays).toBeTypeOf('string');
    });
});

describe('en.json — openingHours key parity with es.json', () => {
    it('exposes the exact same top-level keys under openingHours as es.json', () => {
        const esKeys = Object.keys(openingHours(esMessages)).sort();
        const enKeys = Object.keys(openingHours(enMessages)).sort();
        expect(enKeys).toEqual(esKeys);
    });

    it('exposes daysFull with the same day keys in both locales', () => {
        const esDaysFull = (openingHours(esMessages).daysFull ?? {}) as Record<string, string>;
        const enDaysFull = (openingHours(enMessages).daysFull ?? {}) as Record<string, string>;
        const esDayKeys = Object.keys(esDaysFull).sort();
        const enDayKeys = Object.keys(enDaysFull).sort();
        expect(enDayKeys).toEqual(esDayKeys);
        for (const key of DAY_KEYS_SHORT) {
            expect(esDaysFull[key]).toBeTypeOf('string');
            expect(enDaysFull[key]).toBeTypeOf('string');
        }
    });
});
