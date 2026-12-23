/**
 * Controls of a filter row (search box, Filters button, selects, toggle, marker)
 *
 * Covers:
 * - `Button size="field"` / `"icon-field"`: 36px like `lg` / `icon-lg` plus the
 *   fields' radius (FIELD_RADIUS_CLASSNAME); `lg` keeps the shadcn radius
 * - `OptionSelect` is a `field` button and shows an option's description in the menu
 * - `ToggleGroup size="field"` and `ActiveFiltersBadge` take the same radius
 *   (the other ToggleGroup sizes stay square)
 * - `FiltersDialog`: the button with the active count, the dialog with its
 *   subtitle and filters, "Clear filters" calls onClear and closes, and is
 *   disabled with no active filters
 * - F opens it from anywhere on the page, but not while typing in a field
 */

import { afterEach, describe, expect, it, mock } from 'bun:test'

import { cleanup, fireEvent, render, screen } from '@/__tests__/helpers/render-with-intl'
import { ActiveFiltersBadge } from '@/features/global/components/active-filters-badge/active-filters-badge'
import { Button } from '@/features/global/components/button/button'
import { FiltersDialog, FiltersDialogField } from '@/features/global/components/filters-dialog/filters-dialog'
import { OptionSelect } from '@/features/global/components/option-select/option-select'
import { ToggleGroup } from '@/features/global/components/toggle-group/toggle-group'
import { FIELD_HEIGHT_CLASSNAME, FIELD_RADIUS_CLASSNAME } from '@/features/global/constants/form-field.constants'

afterEach(() => {
  cleanup()
})

const classesOf = (element: Element) => element.className.split(/\s+/)

describe('Button field sizes', () => {
  it('size="field" is 36px with the fields radius', () => {
    render(<Button size="field">Filtrar</Button>)
    const classes = classesOf(screen.getByRole('button', { name: 'Filtrar' }))
    expect(classes).toContain(FIELD_HEIGHT_CLASSNAME)
    expect(classes).toContain(FIELD_RADIUS_CLASSNAME)
    expect(classes).not.toContain('rounded-sm')
  })

  it('size="icon-field" is a 36px square with the fields radius', () => {
    render(<Button size="icon-field" aria-label="Actualizar" />)
    const classes = classesOf(screen.getByRole('button', { name: 'Actualizar' }))
    expect(classes).toContain('size-9')
    expect(classes).toContain(FIELD_RADIUS_CLASSNAME)
  })

  // Every global Button has the fields radius, not only the filter-row sizes
  it.each(['xs', 'sm', 'default', 'lg'] as const)('size="%s" also has the fields radius', (size) => {
    render(<Button size={size}>Guardar</Button>)
    expect(classesOf(screen.getByRole('button', { name: 'Guardar' }))).toContain(FIELD_RADIUS_CLASSNAME)
  })
})

describe('OptionSelect', () => {
  it('is a field button showing the current option', () => {
    render(
      <OptionSelect
        value="b"
        onChange={() => {}}
        options={[
          { value: 'a', label: 'Todos' },
          { value: 'b', label: 'Activos' },
        ]}
      />,
    )
    const trigger = screen.getByRole('button', { name: 'Activos' })
    expect(classesOf(trigger)).toContain(FIELD_RADIUS_CLASSNAME)
    expect(classesOf(trigger)).toContain(FIELD_HEIGHT_CLASSNAME)
  })

  it('falls back to the first option when the value matches none', () => {
    render(<OptionSelect value="zzz" onChange={() => {}} options={[{ value: '', label: 'Todos' }]} />)
    expect(screen.getByRole('button', { name: 'Todos' })).toBeTruthy()
  })
})

describe('ToggleGroup and ActiveFiltersBadge radius', () => {
  const options = [
    { value: 'a', label: 'Uno' },
    { value: 'b', label: 'Dos' },
  ]

  it('rounds the tray only with size="field"', () => {
    render(<ToggleGroup aria-label="Campo" options={options} value="a" onValueChange={() => {}} size="field" />)
    expect(classesOf(screen.getByRole('group', { name: 'Campo' }))).toContain(FIELD_RADIUS_CLASSNAME)
    for (const option of screen.getAllByRole('button')) {
      expect(classesOf(option)).toContain('rounded-xs')
      expect(classesOf(option)).not.toContain('rounded-none')
    }
    cleanup()

    render(<ToggleGroup aria-label="Normal" options={options} value="a" onValueChange={() => {}} />)
    expect(classesOf(screen.getByRole('group', { name: 'Normal' }))).not.toContain(FIELD_RADIUS_CLASSNAME)
    expect(classesOf(screen.getAllByRole('button')[0])).toContain('rounded-none')
  })

  it('gives the marker the fields radius', () => {
    render(<ActiveFiltersBadge count={2} onClear={() => {}} />)
    const badge = screen.getByText('2 filtros activos').parentElement as HTMLElement
    expect(classesOf(badge)).toContain(FIELD_RADIUS_CLASSNAME)
    expect(classesOf(badge)).not.toContain('rounded-none')
  })
})

describe('FiltersDialog', () => {
  it('shows the active count on the button and the filters in the dialog', () => {
    render(
      <FiltersDialog count={2} onClear={() => {}}>
        <FiltersDialogField label="Estado">
          <span>control de estado</span>
        </FiltersDialogField>
      </FiltersDialog>,
    )
    const trigger = screen.getByRole('button', { name: 'Abrir filtros' })
    expect(classesOf(trigger)).toContain(FIELD_RADIUS_CLASSNAME)
    expect(trigger.textContent).toContain('2')

    fireEvent.click(trigger)
    expect(screen.getByText('2 filtros activos')).toBeTruthy()
    expect(screen.getByText('Estado')).toBeTruthy()
    expect(screen.getByText('control de estado')).toBeTruthy()
  })

  it('clears and closes from the footer', () => {
    const onClear = mock()
    render(
      <FiltersDialog count={1} onClear={onClear}>
        <span>contenido</span>
      </FiltersDialog>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Abrir filtros' }))
    fireEvent.click(screen.getByRole('button', { name: 'Limpiar filtros' }))
    expect(onClear).toHaveBeenCalledTimes(1)
    expect(screen.queryByText('contenido')).toBeNull()
  })

  it('disables "Clear filters" with no active filters and says so', () => {
    render(
      <FiltersDialog count={0} onClear={() => {}}>
        <span>contenido</span>
      </FiltersDialog>,
    )
    const trigger = screen.getByRole('button', { name: 'Abrir filtros' })
    expect(trigger.textContent).not.toMatch(/\d/)
    fireEvent.click(trigger)
    expect(screen.getByText('Sin filtros activos')).toBeTruthy()
    expect((screen.getByRole('button', { name: 'Limpiar filtros' }) as HTMLButtonElement).disabled).toBe(true)
  })

  it('opens with F, but not while typing in a field', () => {
    render(
      <div>
        <input aria-label="Buscar" />
        <FiltersDialog count={0} onClear={() => {}}>
          <span>contenido</span>
        </FiltersDialog>
      </div>,
    )

    const input = screen.getByLabelText('Buscar')
    input.focus()
    fireEvent.keyDown(input, { key: 'f', code: 'KeyF' })
    expect(screen.queryByText('contenido')).toBeNull()

    input.blur()
    fireEvent.keyDown(document.body, { key: 'f', code: 'KeyF' })
    expect(screen.getByText('contenido')).toBeTruthy()
  })
})
