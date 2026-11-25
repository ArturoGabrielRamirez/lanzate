/**
 * ToggleGroup sizes
 *
 * `size="field"` makes the tray as tall as the other controls of a filter row (FIELD_HEIGHT_CLASSNAME,
 * 36px) and the options fill it, instead of the tray growing with the options' vertical padding
 * (`md`, the default, measures 40px), with the small 10px text of `sm`. The default keeps working as before.
 */

import { describe, it, expect, afterEach } from 'bun:test';

import { render, screen, cleanup } from '@/__tests__/helpers/render-with-intl';
import { ToggleGroup } from '@/features/global/components/toggle-group/toggle-group';
import { FIELD_HEIGHT_CLASSNAME } from '@/features/global/constants/form-field.constants';

afterEach(() => {
  cleanup();
});

const options = [
  { value: 'a', label: 'Uno' },
  { value: 'b', label: 'Dos' },
];

describe('ToggleGroup size', () => {
  it('takes the field height on the tray and fills it with the options when size is "field"', () => {
    render(<ToggleGroup aria-label="Grupo" options={options} value="a" onValueChange={() => {}} size="field" />);

    const tray = screen.getByRole('group', { name: 'Grupo' });
    expect(tray.className.split(' ')).toContain(FIELD_HEIGHT_CLASSNAME);
    for (const option of screen.getAllByRole('button')) {
      expect(option.className).toContain('h-full');
      expect(option.className).not.toContain('py-');
      expect(option.className).toContain('text-[10px]');
    }
  });

  it('keeps the padded size without a fixed height by default', () => {
    render(<ToggleGroup aria-label="Grupo" options={options} value="a" onValueChange={() => {}} />);

    expect(screen.getByRole('group', { name: 'Grupo' }).className.split(' ')).not.toContain(FIELD_HEIGHT_CLASSNAME);
    expect(screen.getAllByRole('button')[0].className).toContain('py-2');
  });
});
