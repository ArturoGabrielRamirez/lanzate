/**
 * Opening hours of today
 *
 * The schedules are saved with full day names ("saturday"), so getTodaySchedule / isOpenNow must
 * look today up with the same names. (They used "sat", never matched, and every branch with
 * schedules read "no schedule" and "closed".) Time is Argentina's (UTC-3).
 */

import { afterEach, describe, expect, it, setSystemTime } from 'bun:test';

import type { OpeningHours } from '@/features/stores/types/branch';
import { getTodaySchedule, isOpenNow } from '@/features/stores/utils/opening-hours.utils';

afterEach(() => setSystemTime());

const saturdays: OpeningHours = {
  isOpen24Hours: false,
  schedules: [{ days: ['saturday'], openTime: '09:00', closeTime: '18:00' }],
};

describe('getTodaySchedule', () => {
  it('finds the schedule of a Saturday at noon in Argentina', () => {
    setSystemTime(new Date('2026-11-28T15:00:00Z')); // Saturday 12:00 ART
    expect(getTodaySchedule(saturdays)).toEqual({ openTime: '09:00', closeTime: '18:00' });
  });

  it('finds no schedule on another day', () => {
    setSystemTime(new Date('2026-11-27T15:00:00Z')); // Friday 12:00 ART
    expect(getTodaySchedule(saturdays)).toBeNull();
  });

  it('uses the Argentina day, not the UTC one, just after UTC midnight', () => {
    setSystemTime(new Date('2026-11-29T02:00:00Z')); // Sunday 02:00 UTC = Saturday 23:00 ART
    expect(getTodaySchedule(saturdays)).toEqual({ openTime: '09:00', closeTime: '18:00' });
  });

  it('matches a group of days', () => {
    setSystemTime(new Date('2026-11-25T15:00:00Z')); // Wednesday
    const weekdays: OpeningHours = {
      isOpen24Hours: false,
      schedules: [{ days: ['monday', 'tuesday', 'wednesday'], openTime: '08:00', closeTime: '12:00' }],
    };
    expect(getTodaySchedule(weekdays)).toEqual({ openTime: '08:00', closeTime: '12:00' });
  });

  it('is open all day when the branch is open 24 hours', () => {
    expect(getTodaySchedule({ isOpen24Hours: true, schedules: [] })).toEqual({ openTime: '00:00', closeTime: '24:00' });
  });
});

describe('isOpenNow', () => {
  it('is open inside the schedule of today', () => {
    setSystemTime(new Date('2026-11-28T15:00:00Z')); // Saturday 12:00 ART
    expect(isOpenNow(getTodaySchedule(saturdays))).toBe(true);
  });

  it('is closed after closing time', () => {
    setSystemTime(new Date('2026-11-28T22:00:00Z')); // Saturday 19:00 ART
    expect(isOpenNow(getTodaySchedule(saturdays))).toBe(false);
  });

  it('is closed with no schedule today', () => {
    expect(isOpenNow(null)).toBe(false);
  });
});
