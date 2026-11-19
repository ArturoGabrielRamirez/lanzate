/**
 * useMyCashShift + PosCashShiftProvider Tests (cash registers stage 9, spec §6.1)
 *
 * - useMyCashShift: outside the release flag it never calls getMyCashShiftAction
 *   and answers `unavailable`; a failed FIRST load also answers `unavailable`
 *   (nothing is shown); a failed reload answers `error` and keeps the last answer
 *   (unless the known mode is "Sin cajas"); `refresh` answers the fresh result,
 *   or null when it failed or a newer request superseded it.
 * - PosCashShiftProvider: `cashShiftId` is the shift id or null (never in
 *   "Sin cajas"); `requestOpenDialog` opens the dialog only with "Operar caja"
 *   (from the fresh answer when given), and otherwise shows the no-permission toast.
 */

import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, mock } from 'bun:test'

import { render } from '@/__tests__/helpers/render-with-intl'
import type { GetMyCashShiftResult, PosCashShiftContextValue } from '@/features/cash-registers/types/cash-registers.types'
import type { ServerResponse } from '@/features/global/types/action-wrapper.types'
import messages from '@/messages/es.json'

const FLAG_STORE = 'store-flag'
const OTHER_FLAG_STORE = 'store-flag-2'

type ActionResult = ServerResponse<GetMyCashShiftResult>
let actionImpl: (storeId: string) => Promise<ActionResult> = async () => ok(answer())
const getMyCashShiftAction = mock((storeId: string) => actionImpl(storeId))
mock.module('@/features/cash-registers/actions/get-my-cash-shift.action', () => ({ getMyCashShiftAction }))

// Only the test stores are inside the release flag
mock.module('@/features/cash-registers/utils/is-cash-registers-available', () => ({
  isCashRegistersAvailable: (storeId: string) => storeId === FLAG_STORE || storeId === OTHER_FLAG_STORE,
}))

const toastErrors: string[] = []
mock.module('sonner', () => ({
  toast: {
    error: (message: string) => { toastErrors.push(message) },
    success: () => {},
    warning: () => {},
  },
}))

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

const OPEN_SHIFT: NonNullable<GetMyCashShiftResult['shift']> = {
  shiftId: 'shift-1',
  register: { id: 'register-1', name: 'Caja principal' },
  branch: { id: 'branch-1', name: 'Centro' },
  openedAt: new Date('2026-11-12T12:12:00Z'),
  salesCount: 0,
  movements: [],
  pendingSupplierPayments: [],
}

function ok(payload: GetMyCashShiftResult): ActionResult {
  return { hasError: false, message: 'success.cashRegisters.shiftFetched', payload }
}
function fail(): ActionResult {
  return { hasError: true, message: 'global.errors.unexpected', payload: null }
}

beforeEach(() => {
  getMyCashShiftAction.mockClear()
  actionImpl = async () => ok(answer())
  toastErrors.length = 0
})

afterEach(cleanup)

describe('useMyCashShift', () => {
  it('outside the flag never calls the action and answers "unavailable"; refresh is a no-op', async () => {
    const { useMyCashShift } = await import('@/features/cash-registers/hooks/use-my-cash-shift')
    const { result } = renderHook(() => useMyCashShift('real-store'))

    expect(result.current.status).toBe('unavailable')
    expect(result.current.data).toBeNull()
    let fresh: GetMyCashShiftResult | null = answer()
    await act(async () => { fresh = await result.current.refresh() })
    expect(fresh).toBeNull()
    expect(getMyCashShiftAction).not.toHaveBeenCalled()
  })

  it('without a store answers "unavailable" and does not call the action', async () => {
    const { useMyCashShift } = await import('@/features/cash-registers/hooks/use-my-cash-shift')
    const { result } = renderHook(() => useMyCashShift(undefined))
    expect(result.current.status).toBe('unavailable')
    expect(getMyCashShiftAction).not.toHaveBeenCalled()
  })

  it('inside the flag loads the shift: loading, then ready', async () => {
    const { useMyCashShift } = await import('@/features/cash-registers/hooks/use-my-cash-shift')
    const { result } = renderHook(() => useMyCashShift(FLAG_STORE))

    expect(result.current.status).toBe('loading')
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.data?.settings.mode).toBe('OPTIONAL')
    expect(getMyCashShiftAction).toHaveBeenCalledTimes(1)
    expect(getMyCashShiftAction).toHaveBeenCalledWith(FLAG_STORE)
  })

  it('a failed first load (server error) shows nothing: "unavailable"', async () => {
    actionImpl = async () => fail()
    const { useMyCashShift } = await import('@/features/cash-registers/hooks/use-my-cash-shift')
    const { result } = renderHook(() => useMyCashShift(FLAG_STORE))

    await waitFor(() => expect(getMyCashShiftAction).toHaveBeenCalledTimes(1))
    await waitFor(() => expect(result.current.status).toBe('unavailable'))
    expect(result.current.data).toBeNull()
  })

  it('a first load that throws (no network) also shows nothing', async () => {
    actionImpl = async () => { throw new Error('Failed to fetch') }
    const { useMyCashShift } = await import('@/features/cash-registers/hooks/use-my-cash-shift')
    const { result } = renderHook(() => useMyCashShift(FLAG_STORE))

    await waitFor(() => expect(result.current.status).toBe('unavailable'))
    expect(result.current.data).toBeNull()
  })

  it('a failed reload with a known "Opcional"/"Obligatorio" mode answers "error" and keeps the last answer', async () => {
    actionImpl = async () => ok(answer({ settings: { mode: 'REQUIRED', blindClose: false }, shift: OPEN_SHIFT }))
    const { useMyCashShift } = await import('@/features/cash-registers/hooks/use-my-cash-shift')
    const { result } = renderHook(() => useMyCashShift(FLAG_STORE))
    await waitFor(() => expect(result.current.status).toBe('ready'))

    actionImpl = async () => fail()
    let fresh: GetMyCashShiftResult | null = answer()
    await act(async () => { fresh = await result.current.refresh() })

    expect(fresh).toBeNull()
    expect(result.current.status).toBe('error')
    // The offline queue still needs the shift id the sale was made under
    expect(result.current.data?.shift?.shiftId).toBe('shift-1')
  })

  it('a failed reload with a known "Sin cajas" mode is ignored', async () => {
    actionImpl = async () => ok(answer({ settings: { mode: 'DISABLED', blindClose: false } }))
    const { useMyCashShift } = await import('@/features/cash-registers/hooks/use-my-cash-shift')
    const { result } = renderHook(() => useMyCashShift(FLAG_STORE))
    await waitFor(() => expect(result.current.status).toBe('ready'))

    actionImpl = async () => fail()
    await act(async () => { await result.current.refresh() })

    expect(result.current.status).toBe('ready')
    expect(result.current.data?.settings.mode).toBe('DISABLED')
  })

  it('refresh answers the fresh result and the state follows it', async () => {
    const { useMyCashShift } = await import('@/features/cash-registers/hooks/use-my-cash-shift')
    const { result } = renderHook(() => useMyCashShift(FLAG_STORE))
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.data?.shift).toBeNull()

    actionImpl = async () => ok(answer({ shift: OPEN_SHIFT }))
    let fresh: GetMyCashShiftResult | null = null
    await act(async () => { fresh = await result.current.refresh() })

    expect((fresh as GetMyCashShiftResult | null)?.shift?.shiftId).toBe('shift-1')
    expect(result.current.data?.shift?.shiftId).toBe('shift-1')
    expect(result.current.status).toBe('ready')
  })

  it('a response superseded by a newer request is dropped (refresh answers null for it)', async () => {
    const { useMyCashShift } = await import('@/features/cash-registers/hooks/use-my-cash-shift')
    const { result } = renderHook(() => useMyCashShift(FLAG_STORE))
    await waitFor(() => expect(result.current.status).toBe('ready'))

    let releaseSlow: (value: ActionResult) => void = () => {}
    actionImpl = () => new Promise<ActionResult>((resolve) => { releaseSlow = resolve })
    let slowPromise: Promise<GetMyCashShiftResult | null> = Promise.resolve(null)
    act(() => { slowPromise = result.current.refresh() })

    actionImpl = async () => ok(answer({ shift: OPEN_SHIFT }))
    let newer: GetMyCashShiftResult | null = null
    await act(async () => { newer = await result.current.refresh() })

    let older: GetMyCashShiftResult | null = answer()
    await act(async () => {
      releaseSlow(ok(answer({ settings: { mode: 'REQUIRED', blindClose: false } })))
      older = await slowPromise
    })

    expect((newer as GetMyCashShiftResult | null)?.shift?.shiftId).toBe('shift-1')
    expect(older).toBeNull()
    expect(result.current.data?.settings.mode).toBe('OPTIONAL')
    expect(result.current.data?.shift?.shiftId).toBe('shift-1')
  })

  it('never shows another store\'s answer after the store changes', async () => {
    actionImpl = async (storeId) => ok(answer({ shift: storeId === FLAG_STORE ? OPEN_SHIFT : null }))
    const { useMyCashShift } = await import('@/features/cash-registers/hooks/use-my-cash-shift')
    const { result, rerender } = renderHook(({ storeId }) => useMyCashShift(storeId), {
      initialProps: { storeId: FLAG_STORE },
    })
    await waitFor(() => expect(result.current.data?.shift?.shiftId).toBe('shift-1'))

    rerender({ storeId: OTHER_FLAG_STORE })
    expect(result.current.data?.shift ?? null).toBeNull()
    await waitFor(() => expect(result.current.status).toBe('ready'))
    expect(result.current.data?.shift).toBeNull()

    rerender({ storeId: 'real-store' })
    expect(result.current.status).toBe('unavailable')
    expect(result.current.data).toBeNull()
  })
})

describe('PosCashShiftProvider', () => {
  async function renderProvider(storeId: string | undefined) {
    const { PosCashShiftProvider } = await import('@/features/cash-registers/context/pos-cash-shift-context')
    const { usePosCashShift } = await import('@/features/cash-registers/hooks/use-pos-cash-shift')
    const ref: { current: PosCashShiftContextValue | null } = { current: null }
    function Probe({ onValue }: { onValue: (value: PosCashShiftContextValue) => void }) {
      onValue(usePosCashShift())
      return null
    }
    render(
      <PosCashShiftProvider storeId={storeId}>
        <Probe onValue={(value) => { ref.current = value }} />
      </PosCashShiftProvider>,
    )
    return ref
  }

  it('outside the flag: no mode, no shift, cashShiftId null, never blocked', async () => {
    const ctx = await renderProvider('real-store')
    expect(ctx.current?.status).toBe('unavailable')
    expect(ctx.current?.mode).toBeNull()
    expect(ctx.current?.cashShiftId).toBeNull()
    expect(ctx.current?.isSaleBlocked).toBe(false)
    expect(getMyCashShiftAction).not.toHaveBeenCalled()
  })

  it('with a shift in "Opcional" the sale carries its id', async () => {
    actionImpl = async () => ok(answer({ shift: OPEN_SHIFT }))
    const ctx = await renderProvider(FLAG_STORE)
    await waitFor(() => expect(ctx.current?.cashShiftId).toBe('shift-1'))
    expect(ctx.current?.mode).toBe('OPTIONAL')
    expect(ctx.current?.isSaleBlocked).toBe(false)
  })

  it('in "Sin cajas" the sale carries no shift id even if the answer had one', async () => {
    actionImpl = async () => ok(answer({ settings: { mode: 'DISABLED', blindClose: false }, shift: OPEN_SHIFT }))
    const ctx = await renderProvider(FLAG_STORE)
    await waitFor(() => expect(ctx.current?.status).toBe('ready'))
    expect(ctx.current?.mode).toBe('DISABLED')
    expect(ctx.current?.shift).toBeNull()
    expect(ctx.current?.cashShiftId).toBeNull()
  })

  it('"Obligatorio" without a shift blocks an employee', async () => {
    actionImpl = async () => ok(answer({ settings: { mode: 'REQUIRED', blindClose: false } }))
    const ctx = await renderProvider(FLAG_STORE)
    await waitFor(() => expect(ctx.current?.isSaleBlocked).toBe(true))
  })

  it('requestOpenDialog with "Operar caja" opens the dialog and shows no toast', async () => {
    const ctx = await renderProvider(FLAG_STORE)
    await waitFor(() => expect(ctx.current?.status).toBe('ready'))

    act(() => { ctx.current?.requestOpenDialog() })

    expect(ctx.current?.isOpenDialogOpen).toBe(true)
    expect(toastErrors).toEqual([])
  })

  it('requestOpenDialog without "Operar caja" keeps the dialog closed and says why', async () => {
    actionImpl = async () => ok(answer({ canOperate: false }))
    const ctx = await renderProvider(FLAG_STORE)
    await waitFor(() => expect(ctx.current?.status).toBe('ready'))

    act(() => { ctx.current?.requestOpenDialog() })

    expect(ctx.current?.isOpenDialogOpen).toBe(false)
    expect(toastErrors).toEqual([messages.store.cashRegisters.requiredState.noPermission])
  })

  it('requestOpenDialog uses the just-reloaded answer over the rendered one', async () => {
    // Rendered: can operate; fresh: lost the permission → toast, no dialog
    const ctx = await renderProvider(FLAG_STORE)
    await waitFor(() => expect(ctx.current?.status).toBe('ready'))
    act(() => { ctx.current?.requestOpenDialog(answer({ canOperate: false })) })
    expect(ctx.current?.isOpenDialogOpen).toBe(false)
    expect(toastErrors).toHaveLength(1)
  })

  it('requestOpenDialog opens with a fresh answer that can operate even if the rendered one cannot', async () => {
    actionImpl = async () => ok(answer({ canOperate: false }))
    const ctx = await renderProvider(FLAG_STORE)
    await waitFor(() => expect(ctx.current?.status).toBe('ready'))
    act(() => { ctx.current?.requestOpenDialog(answer({ canOperate: true })) })
    expect(ctx.current?.isOpenDialogOpen).toBe(true)
    expect(toastErrors).toEqual([])
  })

  it('requestOpenDialog with no answer known at all (first load failed, no fresh one) neither opens nor warns (stage 10)', async () => {
    actionImpl = async () => fail()
    const ctx = await renderProvider(FLAG_STORE)
    await waitFor(() => expect(getMyCashShiftAction).toHaveBeenCalled())
    await waitFor(() => expect(ctx.current?.status).toBe('unavailable'))
    expect(ctx.current?.data).toBeNull()

    act(() => { ctx.current?.requestOpenDialog() })
    act(() => { ctx.current?.requestOpenDialog(null) })

    expect(ctx.current?.isOpenDialogOpen).toBe(false)
    expect(toastErrors).toEqual([])
  })

  it('requestOpenDialog with a null fresh answer falls back to the rendered one', async () => {
    const ctx = await renderProvider(FLAG_STORE)
    await waitFor(() => expect(ctx.current?.status).toBe('ready'))
    act(() => { ctx.current?.requestOpenDialog(null) })
    expect(ctx.current?.isOpenDialogOpen).toBe(true)
  })

  /**
   * Stage 20 manual test: in "Obligatorio" the POS showed the whole sale
   * screen for a few seconds before "Para vender, abrí una caja". The
   * provider remembers the last mode per store and, while the shift loads in
   * a store last seen in "Obligatorio", answers isSaleGatePending.
   */
  describe('waiting in a store last seen in "Obligatorio"', () => {
    const MODE_KEY = `pos:cashMode:${FLAG_STORE}`
    // The answer stays pending until the test releases it
    let release: (result: ActionResult) => void = () => {}
    function holdAnswer() {
      actionImpl = () => new Promise<ActionResult>((resolve) => { release = resolve })
    }

    beforeEach(() => {
      window.localStorage.clear()
    })

    it('waits while loading, then shows the blocked state', async () => {
      window.localStorage.setItem(MODE_KEY, 'REQUIRED')
      holdAnswer()
      const ctx = await renderProvider(FLAG_STORE)
      await waitFor(() => expect(getMyCashShiftAction).toHaveBeenCalled())

      expect(ctx.current?.status).toBe('loading')
      expect(ctx.current?.isSaleGatePending).toBe(true)
      expect(ctx.current?.isSaleBlocked).toBe(false)

      await act(async () => { release(ok(answer({ settings: { mode: 'REQUIRED', blindClose: false } }))) })
      await waitFor(() => expect(ctx.current?.isSaleBlocked).toBe(true))
      expect(ctx.current?.isSaleGatePending).toBe(false)
    })

    it('stops waiting when the store is no longer "Obligatorio", and remembers the new mode', async () => {
      window.localStorage.setItem(MODE_KEY, 'REQUIRED')
      holdAnswer()
      const ctx = await renderProvider(FLAG_STORE)
      await waitFor(() => expect(ctx.current?.isSaleGatePending).toBe(true))

      await act(async () => { release(ok(answer())) })
      await waitFor(() => expect(ctx.current?.status).toBe('ready'))
      expect(ctx.current?.isSaleGatePending).toBe(false)
      expect(ctx.current?.isSaleBlocked).toBe(false)
      expect(window.localStorage.getItem(MODE_KEY)).toBe('OPTIONAL')
    })

    it('does not wait in a store never seen, or last seen in another mode', async () => {
      holdAnswer()
      const unseen = await renderProvider(FLAG_STORE)
      await waitFor(() => expect(getMyCashShiftAction).toHaveBeenCalled())
      expect(unseen.current?.status).toBe('loading')
      expect(unseen.current?.isSaleGatePending).toBe(false)
      cleanup()

      window.localStorage.setItem(MODE_KEY, 'DISABLED')
      holdAnswer()
      const disabled = await renderProvider(FLAG_STORE)
      await waitFor(() => expect(disabled.current?.status).toBe('loading'))
      expect(disabled.current?.isSaleGatePending).toBe(false)
    })

    it('remembers "Obligatorio" from an answer, for the next visit', async () => {
      actionImpl = async () => ok(answer({ settings: { mode: 'REQUIRED', blindClose: false }, isOwner: true }))
      const ctx = await renderProvider(FLAG_STORE)
      await waitFor(() => expect(ctx.current?.status).toBe('ready'))
      expect(window.localStorage.getItem(MODE_KEY)).toBe('REQUIRED')
    })

    it('outside the flag never waits', async () => {
      window.localStorage.setItem('pos:cashMode:real-store', 'REQUIRED')
      const ctx = await renderProvider('real-store')
      expect(ctx.current?.status).toBe('unavailable')
      expect(ctx.current?.isSaleGatePending).toBe(false)
    })
  })
})
