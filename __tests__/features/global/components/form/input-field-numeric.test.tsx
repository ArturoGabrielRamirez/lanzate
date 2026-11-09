/**
 * InputField numericFilter Tests
 *
 * With `numericFilter` the field keeps only what a number can hold, before the value reaches the form:
 * a letter typed by mistake is not there, so there is no `NaN` and the field can always be erased.
 */

import { describe, it, expect, mock, afterEach } from 'bun:test';

import { render, screen, fireEvent, cleanup } from '@/__tests__/helpers/render-with-intl';
import { InputField } from '@/features/global/components/form';

afterEach(cleanup);

function renderField(filter: 'integer' | 'decimal' | undefined, onChange = mock((_: string) => {})) {
  render(
    <InputField
      label="Valor"
      hideLabel
      placeholder="0"
      value=""
      numericFilter={filter}
      onChange={(event) => onChange(event.target.value)}
    />,
  );
  return { onChange, input: screen.getByLabelText('Valor') as HTMLInputElement };
}

describe('InputField numericFilter', () => {
  it('gives the parent only digits for an integer field', () => {
    const { onChange, input } = renderField('integer');

    fireEvent.change(input, { target: { value: '12ab' } });

    expect(onChange).toHaveBeenCalledWith('12');
  });

  it('gives the parent a number it can read for a decimal field, comma included', () => {
    const { onChange, input } = renderField('decimal');

    fireEvent.change(input, { target: { value: '5000n' } });
    expect(onChange).toHaveBeenLastCalledWith('5000');

    fireEvent.change(input, { target: { value: '8,5' } });
    expect(onChange).toHaveBeenLastCalledWith('8.5');
  });

  it('does not touch the text when there is no filter', () => {
    const { onChange, input } = renderField(undefined);

    fireEvent.change(input, { target: { value: 'abc' } });

    expect(onChange).toHaveBeenCalledWith('abc');
  });
});
