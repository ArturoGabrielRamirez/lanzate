/**
 * Unit tests for the three cash-register permission keys (stage 2 of
 * agent-os/specs/2026-11-10-cajas): PERMISSION_KEYS / CASH_PERMISSION_KEYS and the
 * role presets (EMPLOYEE_PERMISSION_DEFAULTS).
 */
import { StoreEmployeeRole } from '@prisma/client';
import { describe, expect, it } from 'vitest';

import { EMPLOYEE_PERMISSION_DEFAULTS } from '@/features/employees/constants/employee-defaults.constants';
import {
  CASH_PERMISSION_KEYS,
  PERMISSION_KEYS,
  PERMISSION_LABELS,
} from '@/features/employees/constants/employee-permissions.constants';

describe('PERMISSION_KEYS / CASH_PERMISSION_KEYS', () => {
  it('includes the three cash-register permission keys', () => {
    expect(PERMISSION_KEYS).toContain('can_operate_cash_register');
    expect(PERMISSION_KEYS).toContain('can_record_cash_movements');
    expect(PERMISSION_KEYS).toContain('can_supervise_cash_registers');
  });

  it('CASH_PERMISSION_KEYS is exactly the three cash-register keys, in a fixed order', () => {
    expect(CASH_PERMISSION_KEYS).toEqual([
      'can_operate_cash_register',
      'can_record_cash_movements',
      'can_supervise_cash_registers',
    ]);
  });

  it('every cash permission key has a label', () => {
    for (const key of CASH_PERMISSION_KEYS) {
      expect(typeof PERMISSION_LABELS[key]).toBe('string');
      expect(PERMISSION_LABELS[key].length).toBeGreaterThan(0);
    }
  });
});

describe('EMPLOYEE_PERMISSION_DEFAULTS — cash permission presets (spec P5 (a))', () => {
  it('MANAGER ("Encargado") has the three cash permissions ON', () => {
    const manager = EMPLOYEE_PERMISSION_DEFAULTS[StoreEmployeeRole.MANAGER];
    expect(manager.can_operate_cash_register).toBe(true);
    expect(manager.can_record_cash_movements).toBe(true);
    expect(manager.can_supervise_cash_registers).toBe(true);
  });

  it('EMPLOYEE ("Empleado") has operate and record movements ON, and supervise OFF', () => {
    const employee = EMPLOYEE_PERMISSION_DEFAULTS[StoreEmployeeRole.EMPLOYEE];
    expect(employee.can_operate_cash_register).toBe(true);
    expect(employee.can_record_cash_movements).toBe(true);
    expect(employee.can_supervise_cash_registers).toBe(false);
  });

  it('every preset defines a boolean for all three cash keys (no silent undefined)', () => {
    for (const role of [StoreEmployeeRole.MANAGER, StoreEmployeeRole.EMPLOYEE]) {
      const preset = EMPLOYEE_PERMISSION_DEFAULTS[role];
      for (const key of CASH_PERMISSION_KEYS) {
        expect(typeof preset[key]).toBe('boolean');
      }
    }
  });
});
