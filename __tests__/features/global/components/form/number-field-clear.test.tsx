/**
 * NumberField clearing Tests
 *
 * The field has to let the user erase everything, the first digit included. When the text became
 * empty the field handed React Aria `value={undefined}`, which React Aria reads as "no controlled
 * value" and answers by writing back the last confirmed number: erasing the `2` of `2.000` made
 * `2.000` come back. The empty field is `NaN` for React Aria, and `null` for the form.
 */

import { describe, it, expect, afterEach } from 'bun:test';
import { useState } from 'react';
import { FormProvider, useForm, useWatch } from 'react-hook-form';

import { render, screen, fireEvent, cleanup } from '@/__tests__/helpers/render-with-intl';
import { NumberField } from '@/features/global/components/form/number-field';

afterEach(cleanup);

function type(input: HTMLInputElement, text: string) {
  fireEvent.input(input, { target: { value: text } });
}

interface FormHarnessProps {
  seen: Array<number | null>;
  initial?: number | null;
}

/** RHF mode: the field with its value in a form, and every value the form holds recorded. */
function FormHarness({ seen, initial = null }: FormHarnessProps) {
  const methods = useForm<{ amount: number | null }>({ defaultValues: { amount: initial }, mode: 'onChange' });
  seen.push(useWatch({ control: methods.control, name: 'amount' }));
  return (
    <FormProvider {...methods}>
      <NumberField name="amount" label="Monto" min={0} />
    </FormProvider>
  );
}

/** Controlled mode: the parent keeps the number and the field only shows it. */
function ControlledHarness({ seen }: { seen: Array<number | null> }) {
  const [amount, setAmount] = useState<number | null>(null);
  seen.push(amount);
  return <NumberField label="Monto" value={amount} controlledOnChange={setAmount} min={0} />;
}

describe('NumberField clearing (RHF mode)', () => {
  it('lets the user erase the only digit', () => {
    const seen: Array<number | null> = [];
    render(<FormHarness seen={seen} />);
    const input = screen.getByLabelText('Monto') as HTMLInputElement;

    type(input, '2');
    type(input, '');

    expect(input.value).toBe('');
    expect(seen.at(-1)).toBeNull();
  });

  it('does not bring back the number that was there before, when erasing to empty', () => {
    const seen: Array<number | null> = [];
    render(<FormHarness seen={seen} initial={2000} />);
    const input = screen.getByLabelText('Monto') as HTMLInputElement;

    type(input, '2');
    type(input, '');

    expect(input.value).toBe('');
    expect(seen.at(-1)).toBeNull();
  });

  it('lets the user write another number right after erasing', () => {
    const seen: Array<number | null> = [];
    render(<FormHarness seen={seen} initial={2000} />);
    const input = screen.getByLabelText('Monto') as HTMLInputElement;

    type(input, '2');
    type(input, '');
    type(input, '1');

    expect(input.value).toBe('1');
    expect(seen.at(-1)).toBe(1);
  });
});

describe('NumberField clearing (controlled mode)', () => {
  it('lets the user erase the only digit', () => {
    const seen: Array<number | null> = [];
    render(<ControlledHarness seen={seen} />);
    const input = screen.getByLabelText('Monto') as HTMLInputElement;

    type(input, '2');
    type(input, '');

    expect(input.value).toBe('');
    expect(seen.at(-1)).toBeNull();
  });
});
