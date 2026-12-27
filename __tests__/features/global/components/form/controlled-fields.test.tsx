/**
 * Global fields used without a form (controlled mode)
 *
 * Covers what the native-controls sweep relies on:
 * - InputField (controlled) links its label to the input, so getByLabelText finds it
 * - SwitchField / CheckboxField work with `checked` + `onCheckedChange` and no FormProvider
 * - the label is the accessible name, also with `hideLabel`
 * - they still work inside a form (React Hook Form mode)
 * - the required asterisk uses the destructive token, not a palette color
 */

import { afterEach, describe, expect, it, mock } from 'bun:test'
import { createRef } from 'react'
import { FormProvider, useForm } from 'react-hook-form'

import { cleanup, fireEvent, render, screen } from '@/__tests__/helpers/render-with-intl'
import { CheckboxField } from '@/features/global/components/form/checkbox-field'
import { InputField } from '@/features/global/components/form/input-field'
import { NumberField } from '@/features/global/components/form/number-field'
import { SelectField } from '@/features/global/components/form/select-field'
import { SwitchField } from '@/features/global/components/form/switch-field'

import type { ReactNode } from 'react'

afterEach(() => {
  cleanup()
})

function WithForm({ children, defaults }: { children: ReactNode; defaults: Record<string, unknown> }) {
  const methods = useForm({ defaultValues: defaults })
  return <FormProvider {...methods}>{children}</FormProvider>
}

describe('InputField in controlled mode', () => {
  it('links the label to the input', () => {
    render(<InputField label="Código" placeholder="" value="A1" onChange={() => {}} />)

    const input = screen.getByLabelText('Código') as HTMLInputElement
    expect(input.tagName).toBe('INPUT')
    expect(input.value).toBe('A1')
  })

  it('links the label to the textarea', () => {
    render(<InputField label="Motivo" placeholder="" as="textarea" value="x" onChange={() => {}} />)

    expect((screen.getByLabelText('Motivo') as HTMLTextAreaElement).tagName).toBe('TEXTAREA')
  })

  it('gives two fields on the same screen different ids', () => {
    render(
      <>
        <InputField label="Uno" placeholder="" value="" onChange={() => {}} />
        <InputField label="Dos" placeholder="" value="" onChange={() => {}} />
      </>,
    )

    expect(screen.getByLabelText('Uno').id).not.toBe(screen.getByLabelText('Dos').id)
  })

  it('does not draw a label when hideLabel is set but keeps the accessible name', () => {
    const { container } = render(<InputField label="Buscar" placeholder="" hideLabel value="" onChange={() => {}} />)

    expect(container.querySelector('label')).toBeNull()
    expect(screen.getByLabelText('Buscar')).toBeTruthy()
  })
})

describe('InputField controlled: onKeyDown and inputRef', () => {
  it('passes the key handler and the ref to the input (the time picker of the POS checkout)', () => {
    const onKeyDown = mock(() => {})
    const ref = createRef<HTMLInputElement>()
    render(<InputField label="Hora" placeholder="" type="time" value="10:30" inputRef={ref} onKeyDown={onKeyDown} onChange={() => {}} />)

    const input = screen.getByLabelText('Hora') as HTMLInputElement
    expect(ref.current).toBe(input)

    fireEvent.keyDown(input, { key: 'Enter' })
    expect(onKeyDown).toHaveBeenCalledTimes(1)
  })
})

describe('SelectField options of the sweep', () => {
  it('takes the surface look from `variant`, not from a className', () => {
    render(<SelectField label="Categoría" options={[]} value="" onChange={() => {}} variant="surface" />)

    const trigger = screen.getByRole('combobox')
    expect(trigger.className).toContain('bg-card/75')
    expect(trigger.className).toContain('dark:bg-input!')
  })

  it('keeps the default look without it', () => {
    render(<SelectField label="Categoría" options={[]} value="" onChange={() => {}} />)

    expect(screen.getByRole('combobox').className).not.toContain('bg-card/75')
  })

  it('shows the error message in controlled mode', () => {
    render(<SelectField label="Sucursal" options={[]} value="" onChange={() => {}} errorMessage="Elegí una sucursal" />)

    expect(screen.getByText('Elegí una sucursal')).toBeTruthy()
  })

  it('draws a skeleton instead of the select while loading', () => {
    const { container } = render(<SelectField label="Sucursal" options={[]} value="" onChange={() => {}} isLoading />)

    expect(screen.queryByRole('combobox')).toBeNull()
    expect(container.querySelector('[data-slot="skeleton"]')).toBeTruthy()
  })
})

describe('InputField variant', () => {
  it('surface paints the box with the surface background in both modes', () => {
    const controlled = render(<InputField label="A" placeholder="" value="" onChange={() => {}} variant="surface" />)
    expect(controlled.container.querySelector('input')?.parentElement?.className).toContain('bg-card/75')

    const inForm = render(
      <WithForm defaults={{ name: '' }}>
        <InputField name="name" label="B" placeholder="" variant="surface" />
      </WithForm>,
    )
    expect(inForm.container.querySelector('input')?.parentElement?.className).toContain('bg-card/75')
  })
})

describe('InputField controlled: errorMessage', () => {
  it('shows the error under the field and marks the input invalid', () => {
    render(<InputField label="Motivo" placeholder="" as="textarea" value="" onChange={() => {}} errorMessage="Escribí un motivo" />)

    expect(screen.getByText('Escribí un motivo')).toBeTruthy()
    expect(screen.getByLabelText('Motivo').getAttribute('aria-invalid')).toBe('true')
  })

  it('does not mark the input invalid without an error', () => {
    render(<InputField label="Motivo" placeholder="" value="" onChange={() => {}} />)

    expect(screen.getByLabelText('Motivo').getAttribute('aria-invalid')).toBeNull()
  })

  it('cleans non numeric characters with numericFilter before onChange (the one-time code)', () => {
    const onChange = mock((e: { target: { value: string } }) => e.target.value)
    render(<InputField label="Código" placeholder="" value="" numericFilter="integer" onChange={onChange} />)

    fireEvent.change(screen.getByLabelText('Código'), { target: { value: '12ab3' } })
    expect(onChange.mock.results[0]?.value).toBe('123')
  })
})

describe('CheckboxField as a selectable row', () => {
  it('draws the rich content inside the clickable label and keeps the label as the name', () => {
    const onCheckedChange = mock(() => {})
    render(
      <CheckboxField label="Remera azul" checked={false} onCheckedChange={onCheckedChange}>
        <span>Remera azul</span>
        <span>$1.500</span>
      </CheckboxField>,
    )

    // The label is the row text, so clicking the price toggles the box
    fireEvent.click(screen.getByText('$1.500'))
    expect(onCheckedChange).toHaveBeenCalledWith(true)
    expect(screen.getByRole('checkbox', { name: /Remera azul/ })).toBeTruthy()
  })

  it('shows the indeterminate state of a group', () => {
    render(<CheckboxField label="Remeras" checked="indeterminate" onCheckedChange={() => {}} />)

    expect(screen.getByRole('checkbox', { name: 'Remeras' }).getAttribute('aria-checked')).toBe('mixed')
  })
})

describe('required asterisk', () => {
  const isDestructive = (container: HTMLElement) => {
    const mark = Array.from(container.querySelectorAll('span')).find((span) => span.textContent === '*')
    return mark?.classList.contains('text-destructive') === true && !mark.className.includes('text-red-')
  }

  it('uses the destructive color on InputField, SelectField and NumberField', () => {
    const input = render(<InputField label="A" placeholder="" isRequired value="" onChange={() => {}} />)
    expect(isDestructive(input.container)).toBe(true)

    const select = render(<SelectField label="B" isRequired options={[]} value="" onChange={() => {}} />)
    expect(isDestructive(select.container)).toBe(true)

    const number = render(<NumberField label="C" isRequired value={null} controlledOnChange={() => {}} />)
    expect(isDestructive(number.container)).toBe(true)
  })
})

describe('SwitchField', () => {
  it('works with checked + onCheckedChange and no form', () => {
    const onCheckedChange = mock(() => {})
    render(<SwitchField label="Activo" checked={false} onCheckedChange={onCheckedChange} />)

    const toggle = screen.getByRole('switch', { name: 'Activo' })
    expect(toggle.getAttribute('aria-checked')).toBe('false')

    fireEvent.click(toggle)
    expect(onCheckedChange).toHaveBeenCalledWith(true)
  })

  it('with hideLabel draws only the switch and keeps the label as its name', () => {
    const { container } = render(<SwitchField label="Tienda abierta" hideLabel checked onCheckedChange={() => {}} />)

    expect(container.querySelector('label')).toBeNull()
    expect(screen.getByRole('switch', { name: 'Tienda abierta' }).getAttribute('aria-checked')).toBe('true')
  })

  it('still works inside a form', () => {
    render(
      <WithForm defaults={{ blindClose: true }}>
        <SwitchField name="blindClose" label="Cierre a ciegas" description="Sin saldo esperado" />
      </WithForm>,
    )

    const toggle = screen.getByRole('switch', { name: 'Cierre a ciegas' })
    expect(toggle.getAttribute('aria-checked')).toBe('true')
    expect(screen.getByText('Sin saldo esperado')).toBeTruthy()

    fireEvent.click(toggle)
    expect(toggle.getAttribute('aria-checked')).toBe('false')
  })
})

describe('CheckboxField', () => {
  it('works with checked + onCheckedChange and no form', () => {
    const onCheckedChange = mock(() => {})
    render(<CheckboxField label="Elegir pedido" checked={false} onCheckedChange={onCheckedChange} />)

    const box = screen.getByRole('checkbox', { name: 'Elegir pedido' })
    fireEvent.click(box)
    expect(onCheckedChange).toHaveBeenCalledWith(true)
  })

  it('with hideLabel draws only the checkbox and keeps the label as its name', () => {
    const { container } = render(<CheckboxField label="Seleccionar pedido #1" hideLabel checked onCheckedChange={() => {}} />)

    expect(container.querySelector('label')).toBeNull()
    expect(screen.getByRole('checkbox', { name: 'Seleccionar pedido #1' })).toBeTruthy()
  })

  it('still works inside a form', () => {
    render(
      <WithForm defaults={{ confirmed: false }}>
        <CheckboxField name="confirmed" label="Confirmo" />
      </WithForm>,
    )

    const box = screen.getByRole('checkbox', { name: 'Confirmo' })
    expect(box.getAttribute('aria-checked')).toBe('false')
    fireEvent.click(box)
    expect(box.getAttribute('aria-checked')).toBe('true')
  })
})
