/**
 * POS Cash Shift Components Tests (cash registers stage 9, spec §6.1)
 *
 * - PosCashShiftBar: nothing outside the flag, in "Sin cajas" or with the mode
 *   unknown; a skeleton while loading; "Sin turno" + "Abrir caja" (only with
 *   "Operar caja") in "Opcional"/"Obligatorio"; the shift with its register;
 *   a compact error with "Reintentar" after a failed reload.
 * - PosCashShiftRequiredState: "Obligatorio" without a shift blocks an employee
 *   and a supervisor who is not the owner (with the button only for "Operar
 *   caja"); the owner never sees it.
 * - OpenCashShiftDialog: only the free registers can be picked, the others are
 *   listed with why; a matching count opens without a reason, a different one
 *   asks for it; branches that failed or are empty say so instead of loading forever.
 *   Stage 19: the online opening sends a `clientReferenceId` (the offline
 *   paths of the dialog are in `offline-cash-shift-components.test.tsx`).
 *
 * The components read `PosCashShiftContext`; the tests provide its value directly.
 */

import { cleanup, fireEvent, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'

import { render } from '@/__tests__/helpers/render-with-intl'
import type {
  GetMyCashShiftResult,
  OpenableCashRegisterRow,
  OpenCashShiftInput,
  OpenCashShiftResult,
  PosCashShiftContextValue,
} from '@/features/cash-registers/types/cash-registers.types'
import type { ServerResponse } from '@/features/global/types/action-wrapper.types'

import type { ReactElement } from 'react'

let registersImpl: (storeId: string, branchId: string) => Promise<ServerResponse<OpenableCashRegisterRow[]>> =
  async () => ({ hasError: false, message: '', payload: [] })
const listOpenableRegistersAction = mock((storeId: string, branchId: string) => registersImpl(storeId, branchId))
mock.module('@/features/cash-registers/actions/list-openable-registers.action', () => ({ listOpenableRegistersAction }))

const openCashShiftAction = mock(async (input: OpenCashShiftInput): Promise<ServerResponse<OpenCashShiftResult>> => ({
  hasError: false,
  message: 'success.cashRegisters.shiftOpened',
  payload: {
    shiftId: 'shift-new',
    registerId: input.registerId,
    registerName: 'Caja principal',
    branchId: input.branchId,
    openedAt: new Date('2026-11-12T12:00:00Z'),
    openingExpectedCash: 1000,
    openingCountedCash: input.countedCash,
    openingDifference: input.countedCash - 1000,
  },
}))
mock.module('@/features/cash-registers/actions/open-cash-shift.action', () => ({ openCashShiftAction }))

mock.module('sonner', () => ({ toast: { error: () => {}, success: () => {}, warning: () => {} } }))

const OPEN_SHIFT: NonNullable<GetMyCashShiftResult['shift']> = {
  shiftId: 'shift-1',
  register: { id: 'register-1', name: 'Caja principal' },
  branch: { id: 'branch-1', name: 'Centro' },
  openedAt: new Date('2026-11-12T12:12:00Z'),
  salesCount: 0,
  movements: [],
  pendingSupplierPayments: [],
}

function answer(overrides: Partial<GetMyCashShiftResult> = {}): GetMyCashShiftResult {
  return {
    settings: { mode: 'OPTIONAL', blindClose: false },
    shift: null,
    canOperate: true,
    isSupervisor: false,
    isOwner: false,
    ...overrides,
  }
}

/** A context value as `PosCashShiftProvider` would build it from `status` and `data`. */
function ctxValue(
  status: PosCashShiftContextValue['status'],
  data: GetMyCashShiftResult | null,
  overrides: Partial<PosCashShiftContextValue> = {},
): PosCashShiftContextValue {
  const mode = data?.settings.mode ?? null
  const shift = mode && mode !== 'DISABLED' ? (data?.shift ?? null) : null
  return {
    status,
    data,
    refresh: mock(async () => null),
    mode,
    shift,
    cashShiftId: shift?.shiftId ?? null,
    isSaleBlocked: !!data && data.settings.mode === 'REQUIRED' && !data.shift && !data.isOwner,
    isSaleGatePending: false,
    isOpenDialogOpen: false,
    setOpenDialogOpen: mock(() => {}),
    requestOpenDialog: mock(() => {}),
    ...overrides,
  }
}

async function renderWithShift(ui: ReactElement, value: PosCashShiftContextValue) {
  const { PosCashShiftContext } = await import('@/features/cash-registers/context/pos-cash-shift-context')
  return render(<PosCashShiftContext.Provider value={value}>{ui}</PosCashShiftContext.Provider>)
}

beforeEach(() => {
  listOpenableRegistersAction.mockClear()
  openCashShiftAction.mockClear()
  registersImpl = async () => ({ hasError: false, message: '', payload: [] })
})

afterEach(cleanup)

describe('PosCashShiftBar', () => {
  async function renderBar(value: PosCashShiftContextValue) {
    const { PosCashShiftBar } = await import('@/features/cash-registers/components/pos/pos-cash-shift-bar')
    return renderWithShift(<PosCashShiftBar />, value)
  }

  it('shows nothing outside the flag or when the first load failed', async () => {
    const view = await renderBar(ctxValue('unavailable', null))
    expect(view.container.innerHTML).toBe('')
  })

  it('shows nothing in "Sin cajas", even without a shift', async () => {
    const view = await renderBar(ctxValue('ready', answer({ settings: { mode: 'DISABLED', blindClose: false } })))
    expect(view.container.innerHTML).toBe('')
    expect(view.queryByText('Sin turno')).toBeNull()
  })

  it('shows a skeleton while the first load is on its way', async () => {
    const view = await renderBar(ctxValue('loading', null))
    expect(view.container.querySelector('[aria-hidden]')).toBeTruthy()
    expect(view.queryByText('Sin turno')).toBeNull()
  })

  it('"Opcional" without a shift: "Sin turno" and "Abrir caja", which opens the dialog', async () => {
    const value = ctxValue('ready', answer())
    const view = await renderBar(value)
    expect(view.getByText('Sin turno')).toBeTruthy()
    fireEvent.click(view.getByRole('button', { name: 'Abrir caja' }))
    expect(value.setOpenDialogOpen).toHaveBeenCalledWith(true)
  })

  it('"Obligatorio" without a shift (owner): "Sin turno" and "Abrir caja"', async () => {
    const view = await renderBar(ctxValue('ready', answer({ settings: { mode: 'REQUIRED', blindClose: false }, isOwner: true })))
    expect(view.getByText('Sin turno')).toBeTruthy()
    expect(view.getByRole('button', { name: 'Abrir caja' })).toBeTruthy()
  })

  it('without "Operar caja": "Sin turno" but no button', async () => {
    const view = await renderBar(ctxValue('ready', answer({ canOperate: false })))
    expect(view.getByText('Sin turno')).toBeTruthy()
    expect(view.queryByRole('button', { name: 'Abrir caja' })).toBeNull()
  })

  it('with a shift: the register and since when, no "Abrir caja"', async () => {
    for (const mode of ['OPTIONAL', 'REQUIRED'] as const) {
      const view = await renderBar(ctxValue('ready', answer({ settings: { mode, blindClose: false }, shift: OPEN_SHIFT })))
      // 12:12 UTC = 09:12 in Argentina
      expect(view.getByText('Caja principal · desde 12/11, 09:12')).toBeTruthy()
      expect(view.queryByText('Sin turno')).toBeNull()
      expect(view.queryByRole('button', { name: 'Abrir caja' })).toBeNull()
      cleanup()
    }
  })

  it('a failed reload without a shift: "Sin turno" with "Abrir caja" and "Reintentar" that reloads (row 28)', async () => {
    const value = ctxValue('error', answer())
    const view = await renderBar(value)
    expect(view.getByText('Sin turno')).toBeTruthy()
    expect(view.getByRole('button', { name: 'Abrir caja' })).toBeTruthy()
    fireEvent.click(view.getByRole('button', { name: 'Reintentar' }))
    expect(value.refresh).toHaveBeenCalledTimes(1)
  })

  it('a failed reload with a shift on the device: the shift stays reachable (to close it) next to "Reintentar"', async () => {
    // Opened without connection: the reload fails, but the cashier must still reach the shift panel
    const value = ctxValue('error', answer({ shift: OPEN_SHIFT }))
    const view = await renderBar(value)
    expect(view.queryByRole('alert')).toBeNull()
    expect(view.getByText('Caja principal · desde 12/11, 09:12')).toBeTruthy()
    // The button that opens the shift panel (where the shift is closed) is there
    expect(view.getByRole('button', { name: 'Ver el turno de Caja principal' })).toBeTruthy()
    fireEvent.click(view.getByRole('button', { name: 'Reintentar' }))
    expect(value.refresh).toHaveBeenCalledTimes(1)
  })
})

describe('PosCashShiftRequiredState', () => {
  async function renderRequired(value: PosCashShiftContextValue) {
    const { PosCashShiftRequiredState } = await import(
      '@/features/cash-registers/components/pos/pos-cash-shift-required-state'
    )
    return renderWithShift(<PosCashShiftRequiredState />, value)
  }
  const required = { settings: { mode: 'REQUIRED' as const, blindClose: false } }

  it('blocks an employee with "Operar caja" and offers to open a register', async () => {
    const value = ctxValue('ready', answer({ ...required }))
    const view = await renderRequired(value)
    expect(view.getByText('Para vender, abrí una caja')).toBeTruthy()
    expect(view.getByText('Esta tienda pide un turno de caja abierto para vender.')).toBeTruthy()
    fireEvent.click(view.getByRole('button', { name: 'Abrir caja' }))
    expect(value.setOpenDialogOpen).toHaveBeenCalledWith(true)
  })

  it('blocks an employee without "Operar caja" and says to ask the owner, without a button', async () => {
    const view = await renderRequired(ctxValue('ready', answer({ ...required, canOperate: false })))
    expect(view.getByText('Para vender, abrí una caja')).toBeTruthy()
    expect(view.getByText(/no tenés permiso para abrir una caja/)).toBeTruthy()
    expect(view.queryByRole('button', { name: 'Abrir caja' })).toBeNull()
  })

  it('blocks a supervisor who is not the owner', async () => {
    const view = await renderRequired(ctxValue('ready', answer({ ...required, isSupervisor: true })))
    expect(view.getByText('Para vender, abrí una caja')).toBeTruthy()
  })

  it('never shows for the owner', async () => {
    const view = await renderRequired(ctxValue('ready', answer({ ...required, isOwner: true, isSupervisor: true })))
    expect(view.container.innerHTML).toBe('')
  })

  it('never shows with a shift, in "Opcional", in "Sin cajas" or with the mode unknown', async () => {
    for (const value of [
      ctxValue('ready', answer({ ...required, shift: OPEN_SHIFT })),
      ctxValue('ready', answer()),
      ctxValue('ready', answer({ settings: { mode: 'DISABLED', blindClose: false } })),
      ctxValue('unavailable', null),
    ]) {
      const view = await renderRequired(value)
      expect(view.container.innerHTML).toBe('')
      cleanup()
    }
  })
})

describe('OpenCashShiftDialog', () => {
  const branches = [{ id: 'branch-1', name: 'Centro' }]

  async function renderDialog(props: Partial<Parameters<typeof import('@/features/cash-registers/components/pos/open-cash-shift-dialog').OpenCashShiftDialog>[0]> = {}) {
    const { OpenCashShiftDialog } = await import('@/features/cash-registers/components/pos/open-cash-shift-dialog')
    const onOpened = mock(() => {})
    const onOpenChange = mock(() => {})
    const onRetryBranches = mock(() => {})
    const view = await renderWithShift(
      <OpenCashShiftDialog
        storeId="store-1"
        branches={branches}
        branchesStatus="ready"
        onRetryBranches={onRetryBranches}
        defaultBranchId="branch-1"
        onOpenChange={onOpenChange}
        onOpened={onOpened}
        {...props}
      />,
      ctxValue('ready', answer()),
    )
    return { view, onOpened, onOpenChange, onRetryBranches }
  }

  function nativeOptions(): string[] {
    return Array.from(document.querySelectorAll('select option')).map((o) => o.textContent ?? '')
  }

  it('offers only the free registers; the ones in use or blocked by the plan are listed with why', async () => {
    registersImpl = async () => ({
      hasError: false,
      message: '',
      payload: [
        { id: 'r-free', name: 'Caja principal', lastClosedCash: 1000, status: 'FREE' },
        { id: 'r-busy', name: 'Caja 2', lastClosedCash: 0, status: 'IN_USE' },
        { id: 'r-plan', name: 'Caja 3', lastClosedCash: 0, status: 'PLAN_BLOCKED' },
      ],
    })
    const { view } = await renderDialog()

    await waitFor(() => expect(view.getByText('Caja 2: en uso por otro turno')).toBeTruthy())
    expect(view.getByText('Caja 3: bloqueada por tu plan')).toBeTruthy()
    expect(view.getByText(/En el cierre anterior quedaron/)).toBeTruthy()
    expect(listOpenableRegistersAction).toHaveBeenCalledWith('store-1', 'branch-1')

    // Radix renders a hidden native select with one option per item
    expect(nativeOptions()).toEqual(['Caja principal'])
  })

  it('with no free register, says so and keeps "Abrir caja" disabled', async () => {
    registersImpl = async () => ({
      hasError: false,
      message: '',
      payload: [{ id: 'r-busy', name: 'Caja 2', lastClosedCash: 0, status: 'IN_USE' }],
    })
    const { view } = await renderDialog()

    await waitFor(() => expect(view.getByText('No hay cajas libres en esta sucursal.')).toBeTruthy())
    const submit = view.getAllByRole('button', { name: 'Abrir caja' }).at(-1) as HTMLButtonElement
    expect(submit.disabled).toBe(true)
  })

  it('counting the same as left (0 against 0) opens without asking for a reason', async () => {
    registersImpl = async () => ({
      hasError: false,
      message: '',
      payload: [{ id: 'r-free', name: 'Caja principal', lastClosedCash: 0, status: 'FREE' }],
    })
    const { view, onOpened } = await renderDialog()
    const input = await waitFor(() => view.getByLabelText(/Contaste/) as HTMLInputElement)

    fireEvent.change(input, { target: { value: '0' } })
    fireEvent.blur(input)
    expect(view.queryByText('Motivo de la diferencia')).toBeNull()

    fireEvent.click(view.getAllByRole('button', { name: 'Abrir caja' }).at(-1) as HTMLElement)
    await waitFor(() => expect(openCashShiftAction).toHaveBeenCalledTimes(1))
    // Stage 19 (spec §4.16): every online opening also carries a fresh
    // `clientReferenceId`, so the same opening queued after a lost answer is
    // never recorded twice
    expect(openCashShiftAction.mock.calls[0][0]).toEqual({
      storeId: 'store-1',
      branchId: 'branch-1',
      registerId: 'r-free',
      countedCash: 0,
      differenceReason: undefined,
      clientReferenceId: expect.stringMatching(/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/),
    })
    await waitFor(() => expect(onOpened).toHaveBeenCalledTimes(1))
  })

  it('counting a different amount asks for a reason and does not submit without it', async () => {
    registersImpl = async () => ({
      hasError: false,
      message: '',
      payload: [{ id: 'r-free', name: 'Caja principal', lastClosedCash: 1000, status: 'FREE' }],
    })
    const { view } = await renderDialog()
    const input = await waitFor(() => view.getByLabelText(/Contaste/) as HTMLInputElement)

    fireEvent.change(input, { target: { value: '900' } })
    fireEvent.blur(input)
    await waitFor(() => expect(view.getByText(/Motivo de la diferencia/)).toBeTruthy())

    fireEvent.click(view.getAllByRole('button', { name: 'Abrir caja' }).at(-1) as HTMLElement)
    // Give the form a chance to submit: it must not reach the server
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(openCashShiftAction).not.toHaveBeenCalled()
  })

  it('branches that failed to load: says so with "Reintentar" instead of loading registers forever', async () => {
    const { view, onRetryBranches } = await renderDialog({ branches: [], branchesStatus: 'error', defaultBranchId: null })

    expect(view.getByText('No se pudieron cargar las sucursales.')).toBeTruthy()
    expect(view.queryByText('Cargando cajas…')).toBeNull()
    fireEvent.click(view.getByRole('button', { name: 'Reintentar' }))
    expect(onRetryBranches).toHaveBeenCalledTimes(1)
    expect(listOpenableRegistersAction).not.toHaveBeenCalled()
  })

  it('a store with no active branches says so instead of loading forever', async () => {
    const { view } = await renderDialog({ branches: [], branchesStatus: 'ready', defaultBranchId: null })

    expect(view.getByText('Esta tienda no tiene sucursales activas.')).toBeTruthy()
    expect(view.queryByText('Cargando cajas…')).toBeNull()
    expect(listOpenableRegistersAction).not.toHaveBeenCalled()
  })

  it('while the branches load, shows the register loading line', async () => {
    const { view } = await renderDialog({ branches: [], branchesStatus: 'loading', defaultBranchId: null })
    expect(view.getByText('Cargando cajas…')).toBeTruthy()
  })
})
