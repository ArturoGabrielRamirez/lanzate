/**
 * Unit tests for the three cash-register permission keys in inviteEmployeeSchema and
 * editEmployeeSchema (stage 2 of agent-os/specs/2026-11-10-cajas).
 */
import { describe, expect, it } from 'vitest';

import { editEmployeeSchema, inviteEmployeeSchema } from '@/features/employees/schemas/employee.schema';

describe('inviteEmployeeSchema — cash permissions', () => {
  it('defaults the three cash keys when they are not sent (operate and movements ON, supervise OFF)', async () => {
    const result = await inviteEmployeeSchema.validate({
      email: 'nuevo@ejemplo.com',
      role: 'EMPLOYEE',
    });

    expect(result.can_operate_cash_register).toBe(true);
    expect(result.can_record_cash_movements).toBe(true);
    expect(result.can_supervise_cash_registers).toBe(false);
  });

  it('accepts explicit values for the three cash keys', async () => {
    const result = await inviteEmployeeSchema.validate({
      email: 'nuevo@ejemplo.com',
      role: 'MANAGER',
      can_operate_cash_register: false,
      can_record_cash_movements: false,
      can_supervise_cash_registers: true,
    });

    expect(result.can_operate_cash_register).toBe(false);
    expect(result.can_record_cash_movements).toBe(false);
    expect(result.can_supervise_cash_registers).toBe(true);
  });

  it('rejects a non-boolean value for any of the three cash keys', async () => {
    await expect(
      inviteEmployeeSchema.validate({
        email: 'nuevo@ejemplo.com',
        role: 'EMPLOYEE',
        can_supervise_cash_registers: 'yes',
      }),
    ).rejects.toBeDefined();
  });

  it('rejects an explicit null for any of the three cash keys (still required)', async () => {
    await expect(
      inviteEmployeeSchema.validate({
        email: 'nuevo@ejemplo.com',
        role: 'EMPLOYEE',
        can_operate_cash_register: null,
      }),
    ).rejects.toBeDefined();
  });
});

describe('editEmployeeSchema — cash permissions', () => {
  it('defaults the three cash keys when they are not sent', async () => {
    const result = await editEmployeeSchema.validate({ role: 'EMPLOYEE' });

    expect(result.can_operate_cash_register).toBe(true);
    expect(result.can_record_cash_movements).toBe(true);
    expect(result.can_supervise_cash_registers).toBe(false);
  });

  it('accepts explicit values for the three cash keys, independent of each other', async () => {
    const result = await editEmployeeSchema.validate({
      role: 'MANAGER',
      can_operate_cash_register: true,
      can_record_cash_movements: false,
      can_supervise_cash_registers: true,
    });

    expect(result.can_operate_cash_register).toBe(true);
    expect(result.can_record_cash_movements).toBe(false);
    expect(result.can_supervise_cash_registers).toBe(true);
  });

  it('rejects a non-boolean value for any of the three cash keys', async () => {
    await expect(
      editEmployeeSchema.validate({
        role: 'MANAGER',
        can_record_cash_movements: 'nope',
      }),
    ).rejects.toBeDefined();
  });
});
