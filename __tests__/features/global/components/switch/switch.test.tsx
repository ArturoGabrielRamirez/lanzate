/**
 * Global Switch
 *
 * Industrial by default (square track and thumb, brand color when on); `variant="rounded"` gives
 * back the pill. SwitchField passes the variant down.
 */

import { afterEach, describe, expect, it, mock } from 'bun:test'

import { cleanup, fireEvent, render, screen } from '@/__tests__/helpers/render-with-intl'
import { SwitchField } from '@/features/global/components/form/switch-field'
import { Switch } from '@/features/global/components/switch/switch'

afterEach(() => {
  cleanup()
})

describe('Switch', () => {
  it('is industrial by default: 4px track and a smaller radius on the thumb', () => {
    render(<Switch aria-label="Activo" />)

    const track = screen.getByRole('switch', { name: 'Activo' })
    expect(track.className).toContain('rounded-[4px]')
    expect(track.className).not.toContain('rounded-full')
    expect(track.querySelector('[data-slot="switch-thumb"]')?.className).toContain('rounded-xs')
  })

  it('keeps the pill with variant="rounded"', () => {
    render(<Switch aria-label="Activo" variant="rounded" />)

    const track = screen.getByRole('switch', { name: 'Activo' })
    expect(track.className).toContain('rounded-full')
    expect(track.querySelector('[data-slot="switch-thumb"]')?.className).toContain('rounded-full')
  })

  it('takes its size from the size prop', () => {
    render(<Switch aria-label="Activo" size="sm" />)

    expect(screen.getByRole('switch', { name: 'Activo' }).getAttribute('data-size')).toBe('sm')
  })
})

describe('SwitchField variant', () => {
  it('draws the industrial switch without asking for it and still toggles', () => {
    const onCheckedChange = mock(() => {})
    render(<SwitchField label="Tienda abierta" checked={false} onCheckedChange={onCheckedChange} />)

    const toggle = screen.getByRole('switch', { name: 'Tienda abierta' })
    expect(toggle.className).toContain('rounded-[4px]')
    fireEvent.click(toggle)
    expect(onCheckedChange).toHaveBeenCalledWith(true)
  })

  it('passes variant="rounded" down', () => {
    render(<SwitchField label="Tienda abierta" hideLabel checked variant="rounded" onCheckedChange={() => {}} />)

    expect(screen.getByRole('switch', { name: 'Tienda abierta' }).className).toContain('rounded-full')
  })
})
