/**
 * Age check for the terms gate.
 *
 * The user types a birth date and the app decides, so nobody ticks a box by mistake.
 * Dates travel as "YYYY-MM-DD" strings and are compared by their parts, never through
 * a Date in the server's time zone, so the day cannot shift.
 */

import { BIRTH_DATE_PATTERN, MAXIMUM_PLAUSIBLE_AGE, MINIMUM_AGE } from '@/features/legal/constants/age.constants';

/** Splits "YYYY-MM-DD" into numbers, or null when it is not a real calendar date. */
export function parseBirthDate(value: string): { year: number; month: number; day: number } | null {
    const match = BIRTH_DATE_PATTERN.exec(value);
    if (!match) return null;
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const real = new Date(Date.UTC(year, month - 1, day));
    if (real.getUTCFullYear() !== year || real.getUTCMonth() !== month - 1 || real.getUTCDate() !== day) {
        return null;
    }
    return { year, month, day };
}

/** Full years completed on `today`, or null when the value is not a valid date. */
export function calculateAge(birthDate: string, today: Date = new Date()): number | null {
    const parts = parseBirthDate(birthDate);
    if (!parts) return null;
    let age = today.getFullYear() - parts.year;
    const hadBirthday =
        today.getMonth() + 1 > parts.month || (today.getMonth() + 1 === parts.month && today.getDate() >= parts.day);
    if (!hadBirthday) age -= 1;
    return age;
}

/** True when the date is valid, not in the future and shows at least MINIMUM_AGE years. */
export function isAdult(birthDate: string, today: Date = new Date()): boolean {
    const age = calculateAge(birthDate, today);
    return age !== null && age >= MINIMUM_AGE && age <= MAXIMUM_PLAUSIBLE_AGE;
}
