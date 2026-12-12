import { describe, expect, it, mock } from 'bun:test'

import { cleanup, fireEvent, render, screen } from '@/__tests__/helpers/render-with-intl'
import { OfflineLogoutDialog } from '@/features/offline/components/offline-logout-dialog'

describe('OfflineLogoutDialog', () => {
  it('shows the pending count and calls confirm or cancel', () => {
    const onOpenChange = mock(() => {})
    const onConfirm = mock(() => {})
    render(
      <OfflineLogoutDialog
        open
        pendingCount={3}
        isPending={false}
        onOpenChange={onOpenChange}
        onConfirm={onConfirm}
      />
    )

    expect(screen.getByText(/3 operaciones pendientes/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Cerrar sesión igual' }))
    expect(onConfirm).toHaveBeenCalledTimes(1)

    cleanup()
  })

  it('cancels without confirming', () => {
    const onOpenChange = mock(() => {})
    const onConfirm = mock(() => {})
    render(
      <OfflineLogoutDialog
        open
        pendingCount={1}
        isPending={false}
        onOpenChange={onOpenChange}
        onConfirm={onConfirm}
      />
    )

    expect(screen.getByText(/1 operación pendiente/)).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }))
    expect(onOpenChange).toHaveBeenCalledWith(false)
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('says the queue could not be checked when the count is unknown', () => {
    render(
      <OfflineLogoutDialog open pendingCount={null} isPending={false} onOpenChange={() => {}} onConfirm={() => {}} />
    )

    expect(screen.getByText(/No pudimos revisar/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Cerrar sesión igual' })).toBeTruthy()
  })
})
