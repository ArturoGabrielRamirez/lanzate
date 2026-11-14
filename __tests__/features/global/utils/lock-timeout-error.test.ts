/**
 * isLockTimeoutError — recognises Postgres giving up on a row lock (SQLSTATE 55P03)
 *
 * Covers every shape its JSDoc lists (a raw query's P2010, a model query's adapter error with the
 * driver error as `cause`, a wrapper that keeps only the text) and the errors that must NOT be read
 * as a lock timeout. Pure: no database. The shape a REAL timeout takes is confirmed against a
 * database in `__tests__/features/cash-registers/lock-timeout-real-error.dbtest.ts`.
 */

import { Prisma } from '@prisma/client';
import { describe, expect, it } from 'bun:test';

import { isLockTimeoutError } from '@/features/global/utils/lock-timeout-error';

describe('isLockTimeoutError: lo que NO es un bloqueo vencido', () => {
  it.each([
    ['null', null],
    ['undefined', undefined],
    ['un string', '55P03'],
    ['un número', 55],
    ['un objeto vacío', {}],
  ])('%s → false', (_label, value) => {
    expect(isLockTimeoutError(value)).toBe(false);
  });

  it('un Error común → false', () => {
    expect(isLockTimeoutError(new Error('Something went wrong'))).toBe(false);
  });

  it('un error de negocio con clave i18n → false', () => {
    expect(isLockTimeoutError(new Error('errors.store.hasOpenCashShifts'))).toBe(false);
  });

  it('una violación única (P2002) → false', () => {
    const error = new Prisma.PrismaClientKnownRequestError('Unique constraint failed', {
      code: 'P2002',
      clientVersion: '7.2.0',
      meta: { driverAdapterError: { cause: { originalCode: '23505', kind: 'UniqueConstraintViolation' } } },
    });

    expect(isLockTimeoutError(error)).toBe(false);
  });

  it('un deadlock (SQLSTATE 40P01) en la misma forma que un bloqueo vencido → false', () => {
    const error = new Prisma.PrismaClientKnownRequestError('Raw query failed. Code: `40P01`. Message: `deadlock detected`', {
      code: 'P2010',
      clientVersion: '7.2.0',
      meta: { code: '40P01', driverAdapterError: { cause: { originalCode: '40P01' } } },
    });

    expect(isLockTimeoutError(error)).toBe(false);
  });

  it('el vencimiento de statement_timeout (57014) → false: es otro tiempo de espera', () => {
    const error = new Error('canceling statement due to statement timeout');
    (error as Error & { cause?: unknown }).cause = { originalCode: '57014' };

    expect(isLockTimeoutError(error)).toBe(false);
  });

  it('el código 55P03 sin las comillas invertidas y sin el texto de Postgres, dentro de otro texto → false', () => {
    expect(isLockTimeoutError(new Error('order 55P03 not found'))).toBe(false);
  });

  it('un `cause` que no es un objeto → false', () => {
    expect(isLockTimeoutError({ cause: '55P03', message: 'x' })).toBe(false);
  });
});

describe('isLockTimeoutError: las formas del JSDoc', () => {
  it('consulta cruda: PrismaClientKnownRequestError P2010 con el código en el mensaje y en meta.driverAdapterError.cause', () => {
    const error = new Prisma.PrismaClientKnownRequestError(
      'Raw query failed. Code: `55P03`. Message: `ERROR: canceling statement due to lock timeout`',
      {
        code: 'P2010',
        clientVersion: '7.2.0',
        meta: { driverAdapterError: { cause: { originalCode: '55P03', kind: 'postgres' } } },
      },
    );

    expect(isLockTimeoutError(error)).toBe(true);
  });

  it('consulta cruda: solo `meta.driverAdapterError.cause.originalCode` (mensaje sin el código)', () => {
    const error = new Prisma.PrismaClientKnownRequestError('Raw query failed.', {
      code: 'P2010',
      clientVersion: '7.2.0',
      meta: { driverAdapterError: { cause: { originalCode: '55P03' } } },
    });

    expect(isLockTimeoutError(error)).toBe(true);
  });

  it('consulta cruda: `meta.driverAdapterError.cause.code` (cuando el adaptador no lo mapea)', () => {
    const error = new Prisma.PrismaClientKnownRequestError('Raw query failed.', {
      code: 'P2010',
      clientVersion: '7.2.0',
      meta: { driverAdapterError: { cause: { code: '55P03' } } },
    });

    expect(isLockTimeoutError(error)).toBe(true);
  });

  it('consulta cruda: `meta.code`', () => {
    const error = new Prisma.PrismaClientKnownRequestError('Raw query failed.', {
      code: 'P2010',
      clientVersion: '7.2.0',
      meta: { code: '55P03' },
    });

    expect(isLockTimeoutError(error)).toBe(true);
  });

  it('consulta de modelo: el error del adaptador, tal cual, con el error del driver en `cause`', () => {
    const adapterError = Object.assign(new Error('DriverAdapterError'), {
      cause: { originalCode: '55P03', originalMessage: 'canceling statement due to lock timeout', kind: 'postgres' },
    });

    expect(isLockTimeoutError(adapterError)).toBe(true);
  });

  it('consulta de modelo: `cause.code` en vez de `originalCode`', () => {
    expect(isLockTimeoutError(Object.assign(new Error('x'), { cause: { code: '55P03' } }))).toBe(true);
  });

  it('el error del driver `pg` directo: `code` = 55P03', () => {
    expect(isLockTimeoutError(Object.assign(new Error('boom'), { code: '55P03' }))).toBe(true);
  });

  it('último recurso: un envoltorio que conserva solo el texto de Postgres', () => {
    expect(isLockTimeoutError(new Error('ERROR: canceling statement due to lock timeout'))).toBe(true);
  });

  it('último recurso: un envoltorio que conserva solo "Code: `55P03`" en el texto', () => {
    expect(isLockTimeoutError(new Error('Invalid `prisma.x()` invocation: Code: `55P03`'))).toBe(true);
  });
});
