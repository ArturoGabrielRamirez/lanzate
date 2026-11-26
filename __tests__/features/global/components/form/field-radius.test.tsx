/**
 * Shared corner radius of the global form fields (FIELD_RADIUS_CLASSNAME)
 *
 * InputField renders four different ways (with or without react-hook-form,
 * input or textarea) and the radius used to reach only one of them. Covers:
 * - every InputField path gets the shared radius
 * - SelectField's trigger and NumberField's box get it too
 * - a className can still override it (the public storefront keeps rounded-md)
 */

import { afterEach, describe, expect, it } from 'bun:test'
import { FormProvider, useForm } from 'react-hook-form'

import { cleanup, render } from '@/__tests__/helpers/render-with-intl'
import { InputField } from '@/features/global/components/form/input-field'
import { NumberField } from '@/features/global/components/form/number-field'
import { SelectField } from '@/features/global/components/form/select-field'
import { FIELD_HEIGHT_CLASSNAME, FIELD_RADIUS_CLASSNAME } from '@/features/global/constants/form-field.constants'
import { StorefrontInputField } from '@/features/storefront/components/ui/storefront-input-field'

import type { ReactNode } from 'react'

afterEach(() => {
  cleanup()
})

function WithForm({ children }: { children: ReactNode }) {
  const methods = useForm({ defaultValues: { name: '', notes: '', status: '' } })
  return <FormProvider {...methods}>{children}</FormProvider>
}

/** The InputGroup is the input's parent; the textarea carries the class itself. */
const inputBox = (container: HTMLElement) => container.querySelector('input')?.parentElement as HTMLElement
const textarea = (container: HTMLElement) => container.querySelector('textarea') as HTMLElement

describe('FIELD_RADIUS_CLASSNAME on the global fields', () => {
  it('reaches the InputField inside a form (the create-product case)', () => {
    const { container } = render(<WithForm><InputField name="name" label="Nombre" placeholder="" /></WithForm>)

    expect(inputBox(container).classList.contains(FIELD_RADIUS_CLASSNAME)).toBe(true)
    expect(inputBox(container).classList.contains('rounded-md')).toBe(false)
  })

  it('reaches the InputField outside a form (filters, searches)', () => {
    const { container } = render(<InputField label="Buscar" placeholder="" value="" onChange={() => {}} />)
    expect(inputBox(container).classList.contains(FIELD_RADIUS_CLASSNAME)).toBe(true)
  })

  it('reaches both textarea variants', () => {
    const inForm = render(<WithForm><InputField name="notes" label="Notas" placeholder="" as="textarea" /></WithForm>)
    expect(textarea(inForm.container).classList.contains(FIELD_RADIUS_CLASSNAME)).toBe(true)
    cleanup()

    const outside = render(<InputField label="Notas" placeholder="" as="textarea" value="" onChange={() => {}} />)
    expect(textarea(outside.container).classList.contains(FIELD_RADIUS_CLASSNAME)).toBe(true)
  })

  it('reaches the SelectField trigger', () => {
    const { container } = render(
      <WithForm>
        <SelectField name="status" label="Estado" options={[{ value: 'a', label: 'A' }]} />
      </WithForm>,
    )
    const trigger = container.querySelector('[data-slot="select-trigger"]') as HTMLElement

    expect(trigger.classList.contains(FIELD_RADIUS_CLASSNAME)).toBe(true)
    expect(trigger.classList.contains('rounded-md')).toBe(false)
  })

  it('reaches the NumberField box', () => {
    const { container } = render(<NumberField label="Precio" value={0} controlledOnChange={() => {}} />)
    // The box is the bordered group that wraps the stepper buttons and the input.
    const group = container.querySelector('input')?.closest('.border-input') as HTMLElement

    expect(group.classList.contains(FIELD_RADIUS_CLASSNAME)).toBe(true)
    expect(group.classList.contains('rounded-none')).toBe(false)
  })

  it('lets a className override it: the storefront keeps rounded-md', () => {
    const { container } = render(<WithForm><StorefrontInputField name="name" label="Nombre" placeholder="" /></WithForm>)

    expect(inputBox(container).classList.contains('rounded-md')).toBe(true)
    expect(inputBox(container).classList.contains(FIELD_RADIUS_CLASSNAME)).toBe(false)
  })
})

describe('FIELD_HEIGHT_CLASSNAME on the single-line fields', () => {
  /** The InputGroup used to be 40px while selects and buttons were 36px. */
  it('makes the InputField, inside and outside a form, 36px like SelectField and NumberField', () => {
    const inForm = render(<WithForm><InputField name="name" label="Nombre" placeholder="" /></WithForm>)
    expect(inputBox(inForm.container).classList.contains(FIELD_HEIGHT_CLASSNAME)).toBe(true)
    expect(inputBox(inForm.container).classList.contains('h-10')).toBe(false)
    cleanup()

    const outside = render(<InputField label="Buscar" placeholder="" value="" onChange={() => {}} />)
    expect(inputBox(outside.container).classList.contains(FIELD_HEIGHT_CLASSNAME)).toBe(true)
    cleanup()

    const select = render(
      <WithForm>
        <SelectField name="status" label="Estado" options={[{ value: 'a', label: 'A' }]} />
      </WithForm>,
    )
    expect(select.container.querySelector('[data-slot="select-trigger"]')?.classList.contains(FIELD_HEIGHT_CLASSNAME)).toBe(true)
    cleanup()

    const number = render(<NumberField label="Precio" value={0} controlledOnChange={() => {}} />)
    expect((number.container.querySelector('input')?.closest('.border-input') as HTMLElement).classList.contains(FIELD_HEIGHT_CLASSNAME)).toBe(true)
  })

  /** Textareas grow with their content. */
  it('leaves the textarea without a fixed height', () => {
    const { container } = render(<WithForm><InputField name="notes" label="Notas" placeholder="" as="textarea" /></WithForm>)
    expect(textarea(container).classList.contains(FIELD_HEIGHT_CLASSNAME)).toBe(false)
  })
})
