/**
 * Unit tests for the extended alert settings form with expiryAlertDaysThreshold.
 *
 * Tests form state mapping and dirty detection for the new threshold field.
 */

import { describe, expect, it } from 'vitest';

import type { AlertSettingsRow } from '@/features/stores/types/alert-settings.types';
import { toAlertFormState, isAlertFormDirty } from '@/features/stores/utils/alert-settings.utils';

// ─── Helpers ──────────────────────────────────────────────────────────────────

function makeAlertSettingsRow(overrides: Partial<AlertSettingsRow> = {}): AlertSettingsRow {
  return {
    id: 'settings-1',
    storeId: 'store-1',
    alertsEnabled: true,
    newOrderEmailEnabled: true,
    newOrderEmail: null,
    lowStockEmailEnabled: false,
    lowStockEmail: null,
    lowStockThresholdOverride: null,
    dailySummaryEnabled: false,
    dailySummaryEmail: null,
    dailySummaryHour: 8,
    weeklyReportEnabled: false,
    weeklyReportEmail: null,
    weeklyReportDay: 1,
    orderCancelledEnabled: false,
    orderCancelledEmail: null,
    expiryAlertDaysThreshold: 7,
    ...overrides,
  };
}

// ─── Tests ────────────────────────────────────────────────────────────────────

describe('AlertSettings — expiryAlertDaysThreshold', () => {
  it('1 — form state includes expiryAlertDaysThreshold from settings row', () => {
    const settings = makeAlertSettingsRow({ expiryAlertDaysThreshold: 14 });
    const form = toAlertFormState(settings);
    expect(form.expiryAlertDaysThreshold).toBe(14);
  });

  it('2 — form is dirty when expiryAlertDaysThreshold differs from saved settings', () => {
    const settings = makeAlertSettingsRow({ expiryAlertDaysThreshold: 7 });
    const form = toAlertFormState(settings);

    // Simulate user changing the threshold
    const dirtyForm = { ...form, expiryAlertDaysThreshold: 30 };

    expect(isAlertFormDirty(dirtyForm, settings)).toBe(true);
  });
});
