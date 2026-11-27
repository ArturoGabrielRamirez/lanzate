/**
 * NumberStepper
 *
 * - the number flips like an odometer by default (AnimatedNumber draws it over the real input)
 * - readOnly: no typing, no focus stolen when pressing − or +
 * - disabled: − and + do nothing and the input is disabled
 * - the shortcut hints go on the buttons
 */

import { afterEach, describe, expect, it, mock } from 'bun:test'

import { cleanup, fireEvent, render, screen } from '@/__tests__/helpers/render-with-intl'
import { NumberStepper } from '@/features/global/components/number-stepper/number-stepper'

// The buttons return focus to the input on the next frame, and this test environment has no requestAnimationFrame
globalThis.requestAnimationFrame ??= ((callback: FrameRequestCallback) => setTimeout(() => callback(0), 0) as unknown as number) as typeof requestAnimationFrame

afterEach(() => {
  cleanup()
})

function Stepper(props: Partial<React.ComponentProps<typeof NumberStepper>>) {
  return (
    <NumberStepper
      value="3"
      onValueChange={() => {}}
      aria-label="Días"
      decrementLabel="Menos"
      incrementLabel="Más"
      {...props}
    />
  )
}

describe('NumberStepper', () => {
  it('keeps the input as the real control and draws the animated number over it', () => {
    const { container } = render(<Stepper />)

    const input = screen.getByLabelText('Días') as HTMLInputElement
    expect(input.value).toBe('3')
    expect(input.className).toContain('text-transparent')
    expect(container.querySelector('span[aria-hidden="true"]')?.textContent).toBe('3')
  })

  it('draws no overlay and shows the input text with animated={false}', () => {
    const { container } = render(<Stepper animated={false} />)

    expect(screen.getByLabelText('Días').className).not.toContain('text-transparent')
    expect(container.querySelector('span[aria-hidden="true"]')).toBeNull()
  })

  it('moves the number with − and +', () => {
    const onValueChange = mock((_value: string) => {})
    render(<Stepper onValueChange={onValueChange} />)

    fireEvent.click(screen.getByRole('button', { name: 'Más' }))
    fireEvent.click(screen.getByRole('button', { name: 'Menos' }))
    expect(onValueChange.mock.calls.map((call) => call[0])).toEqual(['4', '2'])
  })

  it('readOnly takes no tab stop and cannot be typed', () => {
    render(<Stepper readOnly />)

    const input = screen.getByLabelText('Días') as HTMLInputElement
    expect(input.readOnly).toBe(true)
    expect(input.tabIndex).toBe(-1)
  })

  it('disabled ignores − and +', () => {
    const onValueChange = mock(() => {})
    render(<Stepper disabled onValueChange={onValueChange} />)

    fireEvent.click(screen.getByRole('button', { name: 'Más' }))
    fireEvent.click(screen.getByRole('button', { name: 'Menos' }))
    expect(onValueChange).not.toHaveBeenCalled()
    expect((screen.getByLabelText('Días') as HTMLInputElement).disabled).toBe(true)
  })

  it('lets − reach the handler at the minimum when min is 0 (the POS removes the line there)', () => {
    const onValueChange = mock(() => {})
    render(<Stepper value="1" min={0} onValueChange={onValueChange} />)

    fireEvent.click(screen.getByRole('button', { name: 'Menos' }))
    expect(onValueChange).toHaveBeenCalledWith('0')
  })
})
