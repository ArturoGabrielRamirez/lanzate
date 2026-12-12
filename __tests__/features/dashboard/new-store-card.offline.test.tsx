/**
 * NewStoreCard offline (offline stage 6)
 *
 * The "Crear tienda" button of the saved home pages writes to the server: with a connection it is enabled, without one
 * it is disabled with the tooltip "Necesita conexión". A store limit already reached keeps it disabled either way.
 */

import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it } from 'bun:test'

import { act, cleanup, render, screen } from '@/__tests__/helpers/render-with-intl'
import { NewStoreCard } from '@/features/stores/components/new-store-card'
import es from '@/messages/es.json'

let onLine = true
const original = Object.getOwnPropertyDescriptor(navigator, 'onLine')

beforeEach(() => {
  onLine = true
  Object.defineProperty(navigator, 'onLine', { configurable: true, get: () => onLine })
})

afterEach(() => {
  cleanup()
  if (original) Object.defineProperty(navigator, 'onLine', original)
  else delete (navigator as unknown as Record<string, unknown>).onLine
})

const createButton = () => screen.getByRole('button', { name: es.store.create.button }) as HTMLButtonElement

describe('NewStoreCard offline', () => {
  it('with a connection the create button is enabled', () => {
    render(<NewStoreCard currentStoreCount={0} accountType="FREE" />)

    expect(createButton().disabled).toBe(false)
  })

  it('without a connection it is disabled and hovering it shows the tooltip "Necesita conexión"', async () => {
    onLine = false
    render(<NewStoreCard currentStoreCount={0} accountType="FREE" />)

    const button = createButton()

    expect(button.disabled).toBe(true)

    // A disabled button with a tooltip keeps pointer events, so hovering opens it.
    await userEvent.hover(button)
    expect((await screen.findAllByText(es.offline.saved.needsConnection)).length).toBeGreaterThan(0)
  })

  it('clicking it without a connection does not open the creation dialog', () => {
    onLine = false
    render(<NewStoreCard currentStoreCount={0} accountType="FREE" />)

    act(() => {
      createButton().click()
    })

    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('limit reached and no connection: only the upgrade tooltip shows, never "Necesita conexión" on top of it', async () => {
    onLine = false
    render(<NewStoreCard currentStoreCount={50} accountType="FREE" />)

    const button = createButton()

    expect(button.disabled).toBe(true)

    await userEvent.hover(button)
    expect((await screen.findAllByText(es.store.create.upgradeTooltip.free)).length).toBeGreaterThan(0)
    expect(screen.queryAllByText(es.offline.saved.needsConnection)).toHaveLength(0)
  })

  it('limit reached with a connection: disabled, upgrade tooltip only', async () => {
    render(<NewStoreCard currentStoreCount={50} accountType="FREE" />)

    const button = createButton()

    expect(button.disabled).toBe(true)

    await userEvent.hover(button)
    expect((await screen.findAllByText(es.store.create.upgradeTooltip.free)).length).toBeGreaterThan(0)
    expect(screen.queryAllByText(es.offline.saved.needsConnection)).toHaveLength(0)
  })

  it('under the limit and no connection: the tooltip is "Necesita conexión", not the upgrade one', async () => {
    onLine = false
    render(<NewStoreCard currentStoreCount={0} accountType="FREE" />)

    await userEvent.hover(createButton())

    expect((await screen.findAllByText(es.offline.saved.needsConnection)).length).toBeGreaterThan(0)
    expect(screen.queryAllByText(es.store.create.upgradeTooltip.free)).toHaveLength(0)
  })

  it('it follows the connection: offline disables it, online enables it again', () => {
    render(<NewStoreCard currentStoreCount={0} accountType="FREE" />)

    act(() => {
      onLine = false
      window.dispatchEvent(new Event('offline'))
    })
    expect(createButton().disabled).toBe(true)

    act(() => {
      onLine = true
      window.dispatchEvent(new Event('online'))
    })
    expect(createButton().disabled).toBe(false)
  })
})
