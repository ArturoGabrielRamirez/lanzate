/**
 * Off-drawer expense schemas and receipt URL — Unit Tests (cash registers
 * stage 18, spec §4.15; tasks.md stage 18 "esquema del gasto")
 *
 * - `createStoreExpenseSchema` (the action's): categories are the expense
 *   ones but `CLOSING_WITHDRAWAL` (incomes rejected too); amount > 0, two
 *   decimals, ≤ `ORDER_MAX_TOTAL`; `spentAt` a day of the calendar and NOT
 *   after today in Argentina (Horacio, 2026-11-15), with "today" computed on
 *   every validation (not once when the module loads); empty branch /
 *   description / receipt become `null`; reason 1-500; description ≤ 1000;
 *   `receiptUrl` must be a file of the `receipts` bucket in this store's
 *   folder.
 * - `storeExpenseFormSchema` (the dialog's) shares the date and amount rules.
 * - `voidStoreExpenseSchema`: reason required.
 * - `isStoreReceiptUrl(url, storeId, supabaseUrl)`: the valid and invalid
 *   cases of reviews 1 and 2. The `%2F` case (review 2, minor 1) is not
 *   pinned here: it is accepted today and a fix would rightly change it.
 *
 * The clock is set with `setSystemTime`, restored after each test.
 */

import { CashMovementCategory } from '@prisma/client';
import { afterEach, beforeEach, describe, expect, it, setSystemTime } from 'bun:test';

import { CASH_MOVEMENT_CATEGORIES_BY_TYPE } from '@/features/cash-registers/constants/cash-registers.constants';
import { CASH_REGISTERS_ERROR_MESSAGES } from '@/features/cash-registers/constants/messages';
import {
  createStoreExpenseSchema,
  storeExpenseFormSchema,
  voidStoreExpenseSchema,
} from '@/features/cash-registers/schemas/store-expense.schema';
import { isStoreReceiptUrl } from '@/features/cash-registers/utils/is-store-receipt-url';
import { ORDER_MAX_TOTAL } from '@/features/sales/constants/pos-order';

const SUPABASE = 'https://abcref.supabase.co';
const STORE_ID = 'st1';
const RECEIPT = `${SUPABASE}/storage/v1/object/public/receipts/${STORE_ID}/1731600000000-a_B-9xYz.jpg`;

/** 2026-11-15 10:00 in Argentina (UTC-3). */
const NOW = new Date('2026-11-15T13:00:00Z');

let previousSupabaseUrl: string | undefined;

beforeEach(() => {
  previousSupabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  process.env.NEXT_PUBLIC_SUPABASE_URL = SUPABASE;
  setSystemTime(NOW);
});

afterEach(() => {
  setSystemTime();
  if (previousSupabaseUrl === undefined) delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  else process.env.NEXT_PUBLIC_SUPABASE_URL = previousSupabaseUrl;
});

function baseInput(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    storeId: STORE_ID,
    branchId: null,
    category: CashMovementCategory.STORE_EXPENSE,
    amount: 300000,
    reason: 'Alquiler de noviembre',
    description: '',
    receiptUrl: null,
    spentAt: '2026-11-15',
    ...overrides,
  };
}

/** Validates and returns every error key, or [] when valid. */
async function errorsOf(schema: { validate: (v: unknown, o: object) => Promise<unknown> }, input: Record<string, unknown>): Promise<string[]> {
  try {
    await schema.validate(input, { abortEarly: false, stripUnknown: true });
    return [];
  } catch (error) {
    return (error as { errors?: string[] }).errors ?? [(error as Error).message];
  }
}

describe('createStoreExpenseSchema: categoría (gastos salvo CLOSING_WITHDRAWAL)', () => {
  const allowed = CASH_MOVEMENT_CATEGORIES_BY_TYPE.EXPENSE.filter((category) => category !== CashMovementCategory.CLOSING_WITHDRAWAL);

  it.each(allowed)('acepta %s', async (category) => {
    expect(await errorsOf(createStoreExpenseSchema, baseInput({ category }))).toEqual([]);
  });

  it('rechaza CLOSING_WITHDRAWAL (solo lo escribe un cierre)', async () => {
    expect(await errorsOf(createStoreExpenseSchema, baseInput({ category: CashMovementCategory.CLOSING_WITHDRAWAL }))).toEqual([
      CASH_REGISTERS_ERROR_MESSAGES.STORE_EXPENSE_CATEGORY_INVALID,
    ]);
  });

  it.each([...CASH_MOVEMENT_CATEGORIES_BY_TYPE.INCOME])('rechaza la categoría de ingreso %s', async (category) => {
    expect(await errorsOf(createStoreExpenseSchema, baseInput({ category }))).toEqual([
      CASH_REGISTERS_ERROR_MESSAGES.STORE_EXPENSE_CATEGORY_INVALID,
    ]);
  });

  it('rechaza una categoría que no existe y una vacía', async () => {
    expect(await errorsOf(createStoreExpenseSchema, baseInput({ category: 'RENT' }))).toEqual([
      CASH_REGISTERS_ERROR_MESSAGES.STORE_EXPENSE_CATEGORY_INVALID,
    ]);
    expect((await errorsOf(createStoreExpenseSchema, baseInput({ category: undefined }))).length).toBeGreaterThan(0);
  });
});

describe('createStoreExpenseSchema: monto (> 0, dos decimales, ≤ ORDER_MAX_TOTAL)', () => {
  it('acepta un centavo, dos decimales y el tope exacto', async () => {
    expect(await errorsOf(createStoreExpenseSchema, baseInput({ amount: 0.01 }))).toEqual([]);
    expect(await errorsOf(createStoreExpenseSchema, baseInput({ amount: 1234.56 }))).toEqual([]);
    expect(await errorsOf(createStoreExpenseSchema, baseInput({ amount: ORDER_MAX_TOTAL }))).toEqual([]);
  });

  it.each([0, -1])('rechaza %p', async (amount) => {
    expect(await errorsOf(createStoreExpenseSchema, baseInput({ amount }))).toEqual([CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID]);
  });

  it('rechaza más de dos decimales y más que el tope', async () => {
    expect(await errorsOf(createStoreExpenseSchema, baseInput({ amount: 10.001 }))).toEqual([CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID]);
    expect(await errorsOf(createStoreExpenseSchema, baseInput({ amount: ORDER_MAX_TOTAL + 0.01 }))).toEqual([
      CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID,
    ]);
  });

  it('sin monto: requerido', async () => {
    expect(await errorsOf(createStoreExpenseSchema, baseInput({ amount: undefined }))).toEqual(['errors.required']);
  });
});

describe('createStoreExpenseSchema: fecha (día del calendario, no posterior a hoy en Argentina)', () => {
  it('acepta hoy y un día pasado', async () => {
    expect(await errorsOf(createStoreExpenseSchema, baseInput({ spentAt: '2026-11-15' }))).toEqual([]);
    expect(await errorsOf(createStoreExpenseSchema, baseInput({ spentAt: '2025-01-31' }))).toEqual([]);
  });

  it('rechaza mañana y un año después con storeExpenseDateFuture', async () => {
    expect(await errorsOf(createStoreExpenseSchema, baseInput({ spentAt: '2026-11-16' }))).toEqual([
      CASH_REGISTERS_ERROR_MESSAGES.STORE_EXPENSE_DATE_FUTURE,
    ]);
    expect(await errorsOf(createStoreExpenseSchema, baseInput({ spentAt: '2027-11-15' }))).toEqual([
      CASH_REGISTERS_ERROR_MESSAGES.STORE_EXPENSE_DATE_FUTURE,
    ]);
  });

  it('una fecha inválida da un solo error (no además "futura")', async () => {
    expect(await errorsOf(createStoreExpenseSchema, baseInput({ spentAt: '2026-02-31' }))).toEqual([
      CASH_REGISTERS_ERROR_MESSAGES.STORE_EXPENSE_DATE_INVALID,
    ]);
    expect(await errorsOf(createStoreExpenseSchema, baseInput({ spentAt: '2099-13-01' }))).toEqual([
      CASH_REGISTERS_ERROR_MESSAGES.STORE_EXPENSE_DATE_INVALID,
    ]);
    expect(await errorsOf(createStoreExpenseSchema, baseInput({ spentAt: '15/11/2026' }))).toEqual([
      CASH_REGISTERS_ERROR_MESSAGES.STORE_EXPENSE_DATE_INVALID,
    ]);
  });

  it('sin fecha: requerida', async () => {
    expect(await errorsOf(createStoreExpenseSchema, baseInput({ spentAt: '' }))).toEqual(['errors.required']);
  });

  it('"hoy" es el día argentino: a las 23:30 ART del 15 (02:30 UTC del 16), el 16 todavía es futuro', async () => {
    setSystemTime(new Date('2026-11-16T02:30:00Z'));
    expect(await errorsOf(createStoreExpenseSchema, baseInput({ spentAt: '2026-11-16' }))).toEqual([
      CASH_REGISTERS_ERROR_MESSAGES.STORE_EXPENSE_DATE_FUTURE,
    ]);
    expect(await errorsOf(createStoreExpenseSchema, baseInput({ spentAt: '2026-11-15' }))).toEqual([]);
  });

  it('"hoy" se calcula en cada validación: el mismo esquema acepta el 16 cuando el reloj pasa la medianoche argentina', async () => {
    expect(await errorsOf(createStoreExpenseSchema, baseInput({ spentAt: '2026-11-16' }))).toEqual([
      CASH_REGISTERS_ERROR_MESSAGES.STORE_EXPENSE_DATE_FUTURE,
    ]);
    // 00:05 ART of the 16th
    setSystemTime(new Date('2026-11-16T03:05:00Z'));
    expect(await errorsOf(createStoreExpenseSchema, baseInput({ spentAt: '2026-11-16' }))).toEqual([]);
    expect(await errorsOf(storeExpenseFormSchema, formInput({ spentAt: '2026-11-16' }))).toEqual([]);
  });
});

describe('createStoreExpenseSchema: campos opcionales, motivo y descripción', () => {
  it('sucursal, descripción y foto vacías quedan en null', async () => {
    const value = await createStoreExpenseSchema.validate(baseInput({ branchId: '', description: '   ', receiptUrl: '' }), {
      stripUnknown: true,
    });
    expect(value.branchId).toBeNull();
    expect(value.description).toBeNull();
    expect(value.receiptUrl).toBeNull();
  });

  it('sin sucursal (ausente) también es toda la tienda', async () => {
    const input = baseInput();
    delete input.branchId;
    const value = await createStoreExpenseSchema.validate(input, { stripUnknown: true });
    expect(value.branchId).toBeNull();
  });

  it('motivo: requerido (vacío o solo espacios) y hasta 500', async () => {
    expect(await errorsOf(createStoreExpenseSchema, baseInput({ reason: '   ' }))).toContain('errors.required');
    expect(await errorsOf(createStoreExpenseSchema, baseInput({ reason: 'x'.repeat(500) }))).toEqual([]);
    expect(await errorsOf(createStoreExpenseSchema, baseInput({ reason: 'x'.repeat(501) }))).toEqual([CASH_REGISTERS_ERROR_MESSAGES.REASON_TOO_LONG]);
  });

  it('descripción: hasta 1000', async () => {
    expect(await errorsOf(createStoreExpenseSchema, baseInput({ description: 'x'.repeat(1000) }))).toEqual([]);
    expect(await errorsOf(createStoreExpenseSchema, baseInput({ description: 'x'.repeat(1001) }))).toEqual([
      CASH_REGISTERS_ERROR_MESSAGES.STORE_EXPENSE_DESCRIPTION_TOO_LONG,
    ]);
  });

  it('sin tienda: requerida', async () => {
    expect(await errorsOf(createStoreExpenseSchema, baseInput({ storeId: '' }))).toContain('errors.required');
  });
});

describe('createStoreExpenseSchema: foto del comprobante (receipts/<storeId>/)', () => {
  it('acepta la URL que arma la subida para esta tienda', async () => {
    expect(await errorsOf(createStoreExpenseSchema, baseInput({ receiptUrl: RECEIPT }))).toEqual([]);
  });

  it('rechaza la foto de otra tienda y la de otro bucket', async () => {
    expect(await errorsOf(createStoreExpenseSchema, baseInput({ storeId: 'st2', receiptUrl: RECEIPT }))).toEqual([
      CASH_REGISTERS_ERROR_MESSAGES.STORE_EXPENSE_RECEIPT_INVALID,
    ]);
    expect(
      await errorsOf(
        createStoreExpenseSchema,
        baseInput({ receiptUrl: `${SUPABASE}/storage/v1/object/public/product-images/${STORE_ID}/x.jpg` }),
      ),
    ).toEqual([CASH_REGISTERS_ERROR_MESSAGES.STORE_EXPENSE_RECEIPT_INVALID]);
  });

  it('rechaza una URL que no es URL', async () => {
    expect(await errorsOf(createStoreExpenseSchema, baseInput({ receiptUrl: 'not a url' }))).toEqual([
      CASH_REGISTERS_ERROR_MESSAGES.STORE_EXPENSE_RECEIPT_INVALID,
    ]);
  });
});

function formInput(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    branchId: '__whole_store__',
    category: CashMovementCategory.OTHER_EXPENSE,
    amount: 100,
    spentAt: '2026-11-15',
    reason: 'Algo',
    description: '',
    receipt: [],
    ...overrides,
  };
}

describe('storeExpenseFormSchema (el del diálogo)', () => {
  it('acepta el formulario completo', async () => {
    expect(await errorsOf(storeExpenseFormSchema, formInput())).toEqual([]);
  });

  it('comparte las reglas de fecha futura, monto y categoría', async () => {
    expect(await errorsOf(storeExpenseFormSchema, formInput({ spentAt: '2026-11-16' }))).toEqual([
      CASH_REGISTERS_ERROR_MESSAGES.STORE_EXPENSE_DATE_FUTURE,
    ]);
    expect(await errorsOf(storeExpenseFormSchema, formInput({ amount: 0 }))).toEqual([CASH_REGISTERS_ERROR_MESSAGES.AMOUNT_INVALID]);
    expect(await errorsOf(storeExpenseFormSchema, formInput({ category: CashMovementCategory.CLOSING_WITHDRAWAL }))).toEqual([
      CASH_REGISTERS_ERROR_MESSAGES.STORE_EXPENSE_CATEGORY_INVALID,
    ]);
  });

  it('el monto vacío (NaN del campo numérico) es requerido', async () => {
    expect(await errorsOf(storeExpenseFormSchema, formInput({ amount: Number.NaN }))).toEqual(['errors.required']);
  });
});

describe('voidStoreExpenseSchema', () => {
  it('pide el motivo y el gasto', async () => {
    expect(await errorsOf(voidStoreExpenseSchema, { expenseId: 'e1', reason: 'Cargado dos veces' })).toEqual([]);
    expect(await errorsOf(voidStoreExpenseSchema, { expenseId: 'e1', reason: '  ' })).toContain('errors.required');
    expect(await errorsOf(voidStoreExpenseSchema, { expenseId: '', reason: 'x' })).toContain('errors.required');
    expect(await errorsOf(voidStoreExpenseSchema, { expenseId: 'e1', reason: 'x'.repeat(501) })).toEqual([
      CASH_REGISTERS_ERROR_MESSAGES.REASON_TOO_LONG,
    ]);
  });
});

describe('isStoreReceiptUrl (revisiones 1 y 2)', () => {
  const base = `${SUPABASE}/storage/v1/object/public/receipts`;

  it('acepta la URL pública de la carpeta de la tienda (con _ y - del nanoid, y con query)', () => {
    expect(isStoreReceiptUrl(RECEIPT, STORE_ID, SUPABASE)).toBe(true);
    expect(isStoreReceiptUrl(`${base}/${STORE_ID}/x.webp?a=1`, STORE_ID, SUPABASE)).toBe(true);
  });

  it('lee NEXT_PUBLIC_SUPABASE_URL si no se pasa el tercer parámetro', () => {
    expect(isStoreReceiptUrl(RECEIPT, STORE_ID)).toBe(true);
    delete process.env.NEXT_PUBLIC_SUPABASE_URL;
    expect(isStoreReceiptUrl(RECEIPT, STORE_ID)).toBe(false);
  });

  it('rechaza http:', () => {
    expect(isStoreReceiptUrl(RECEIPT.replace('https:', 'http:'), STORE_ID, SUPABASE)).toBe(false);
  });

  it('rechaza otro host, incluido uno que empieza igual', () => {
    expect(isStoreReceiptUrl(RECEIPT.replace('abcref.supabase.co', 'evil.com'), STORE_ID, SUPABASE)).toBe(false);
    expect(isStoreReceiptUrl(RECEIPT.replace('abcref.supabase.co', 'abcref.supabase.co.evil.com'), STORE_ID, SUPABASE)).toBe(false);
    expect(isStoreReceiptUrl(RECEIPT.replace('abcref', 'otherref'), STORE_ID, SUPABASE)).toBe(false);
  });

  it('rechaza la carpeta de otra tienda y una tienda cuyo id empieza igual (st10 contra st1)', () => {
    expect(isStoreReceiptUrl(`${base}/st2/x.jpg`, STORE_ID, SUPABASE)).toBe(false);
    expect(isStoreReceiptUrl(`${base}/st10/x.jpg`, STORE_ID, SUPABASE)).toBe(false);
  });

  it('rechaza la carpeta sola, sin archivo', () => {
    expect(isStoreReceiptUrl(`${base}/${STORE_ID}/`, STORE_ID, SUPABASE)).toBe(false);
    expect(isStoreReceiptUrl(`${base}/${STORE_ID}`, STORE_ID, SUPABASE)).toBe(false);
  });

  it('rechaza "/receipts/" en otra parte del path y otro bucket', () => {
    expect(isStoreReceiptUrl(`${SUPABASE}/foo/receipts/${STORE_ID}/x.jpg`, STORE_ID, SUPABASE)).toBe(false);
    expect(isStoreReceiptUrl(`${SUPABASE}/storage/v1/object/public/avatars/receipts/${STORE_ID}/x.jpg`, STORE_ID, SUPABASE)).toBe(false);
    expect(isStoreReceiptUrl(`${SUPABASE}/storage/v1/object/sign/receipts/${STORE_ID}/x.jpg`, STORE_ID, SUPABASE)).toBe(false);
  });

  it('rechaza ../ y %2e%2e/ (new URL los resuelve antes de comparar)', () => {
    expect(isStoreReceiptUrl(`${base}/${STORE_ID}/../st2/x.jpg`, STORE_ID, SUPABASE)).toBe(false);
    expect(isStoreReceiptUrl(`${base}/${STORE_ID}/%2e%2e/st2/x.jpg`, STORE_ID, SUPABASE)).toBe(false);
  });

  it('rechaza sin tienda, sin URL de Supabase o con un texto que no es URL', () => {
    expect(isStoreReceiptUrl(RECEIPT, '', SUPABASE)).toBe(false);
    expect(isStoreReceiptUrl(RECEIPT, STORE_ID, '')).toBe(false);
    expect(isStoreReceiptUrl('receipts/st1/x.jpg', STORE_ID, SUPABASE)).toBe(false);
    expect(isStoreReceiptUrl(RECEIPT, STORE_ID, 'not a url')).toBe(false);
  });
});
