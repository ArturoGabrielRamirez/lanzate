/**
 * SearchField (the search box of every list's filter bar)
 *
 * Covers:
 * - the box has its accessible name and the shared 36px height
 * - the clear button only shows while there is text, and clears it
 * - typing reports the text through onValueChange
 * - the magnifier pulses while the results load
 */

import { afterEach, describe, expect, it, mock } from 'bun:test'

import { cleanup, fireEvent, render } from '@/__tests__/helpers/render-with-intl'
import { SearchField } from '@/features/global/components/search-field/search-field'
import { FIELD_HEIGHT_CLASSNAME } from '@/features/global/constants/form-field.constants'

afterEach(() => {
  cleanup()
})

const baseProps = { label: 'Buscar productos', placeholder: 'Nombre o SKU', clearLabel: 'Borrar búsqueda' }

describe('SearchField', () => {
  it('names the box and gives it the shared field height', () => {
    const { getByLabelText } = render(<SearchField {...baseProps} value="" onValueChange={() => {}} />)
    const input = getByLabelText('Buscar productos')

    expect(input.parentElement?.classList.contains(FIELD_HEIGHT_CLASSNAME)).toBe(true)
  })

  it('shows the clear button only while there is text, and clears on click', () => {
    const onValueChange = mock()
    const empty = render(<SearchField {...baseProps} value="" onValueChange={onValueChange} />)
    expect(empty.queryByLabelText('Borrar búsqueda')).toBeNull()
    cleanup()

    const filled = render(<SearchField {...baseProps} value="yerba" onValueChange={onValueChange} />)
    fireEvent.click(filled.getByLabelText('Borrar búsqueda'))
    expect(onValueChange).toHaveBeenCalledWith('')
  })

  it('reports what is typed', () => {
    const onValueChange = mock()
    const { getByLabelText } = render(<SearchField {...baseProps} value="" onValueChange={onValueChange} />)

    fireEvent.change(getByLabelText('Buscar productos'), { target: { value: 'mate' } })
    expect(onValueChange).toHaveBeenCalledWith('mate')
  })

  it('pulses the magnifier while pending', () => {
    const { container } = render(<SearchField {...baseProps} value="" onValueChange={() => {}} isPending />)
    expect(container.querySelector('svg.animate-pulse')).toBeTruthy()
  })
})
