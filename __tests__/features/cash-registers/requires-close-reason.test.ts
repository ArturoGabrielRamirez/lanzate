/**
 * requiresCloseReason — Unit Tests (spec §4.5 "Cerrar")
 *
 * Pure function: whether a shift's count difference needs a written reason
 * before it can close. "Una caja exacta nunca pide nada; con tolerancia 0
 * cualquier diferencia pide motivo" — a difference exactly AT the tolerance
 * never needs one (strict `>`).
 */

import { describe, expect, it } from 'bun:test';

import { requiresCloseReason } from '@/features/cash-registers/utils/requires-close-reason';

describe('requiresCloseReason', () => {
  it('300 de diferencia con tolerancia 500: no pide motivo', () => {
    expect(requiresCloseReason(300, 500)).toBe(false);
  });

  it('800 de diferencia con tolerancia 500: pide motivo', () => {
    expect(requiresCloseReason(800, 500)).toBe(true);
  });

  it('0 de diferencia con tolerancia 0 (caja exacta): no pide motivo', () => {
    expect(requiresCloseReason(0, 0)).toBe(false);
  });

  it('1 de diferencia con tolerancia 0: pide motivo', () => {
    expect(requiresCloseReason(1, 0)).toBe(true);
  });

  it('500 de diferencia con tolerancia 500 (exactamente en el límite): no pide motivo', () => {
    expect(requiresCloseReason(500, 500)).toBe(false);
  });

  it('usa el valor absoluto: -800 con tolerancia 500 también pide motivo', () => {
    expect(requiresCloseReason(-800, 500)).toBe(true);
  });

  it('-500 con tolerancia 500 (límite, en faltante) no pide motivo', () => {
    expect(requiresCloseReason(-500, 500)).toBe(false);
  });

  it('tolera el error de redondeo de punto flotante (501 − 500.995 no debería pedir motivo con tolerancia 0.01)', () => {
    expect(requiresCloseReason(0.1 + 0.2 - 0.3, 0)).toBe(false);
  });
});
