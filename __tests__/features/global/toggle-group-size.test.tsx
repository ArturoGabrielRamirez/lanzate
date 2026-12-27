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

describe('ToggleGroup fullWidth', () => {
  it('does not stretch by default', () => {
    render(<ToggleGroup aria-label="Grupo" options={options} value="a" onValueChange={() => {}} />);

    expect(screen.getByRole('group', { name: 'Grupo' }).className).not.toContain('w-full');
    expect(screen.getAllByRole('button')[0].className).not.toContain('flex-auto');
  });

  it('fills the width and lets the options grow and shrink when "always"', () => {
    render(<ToggleGroup aria-label="Grupo" options={options} value="a" onValueChange={() => {}} fullWidth="always" />);

    // twMerge drops the base `w-fit` in favor of `w-full`
    expect(screen.getByRole('group', { name: 'Grupo' }).className.split(' ')).toContain('w-full');
    for (const option of screen.getAllByRole('button')) {
      expect(option.className).toContain('flex-auto');
      expect(option.className).toContain('min-w-0');
    }
  });

  it('fills the width only below md when "mobile"', () => {
    render(<ToggleGroup aria-label="Grupo" options={options} value="a" onValueChange={() => {}} fullWidth="mobile" />);

    const classes = screen.getByRole('group', { name: 'Grupo' }).className.split(' ');
    expect(classes).toContain('max-md:w-full');
    expect(classes).not.toContain('w-full');
    expect(screen.getAllByRole('button')[0].className).toContain('max-md:flex-auto');
  });
});

describe('ToggleGroup count', () => {
  it('shows the count after the label in its own element, so only the label truncates', () => {
    render(
      <ToggleGroup
        aria-label="Grupo"
        options={[{ value: 'a', label: 'Pendientes', count: 3 }, { value: 'b', label: 'Todos' }]}
        value="a"
        onValueChange={() => {}}
        fullWidth="always"
      />,
    );

    const [withCount, withoutCount] = screen.getAllByRole('button');
    expect(screen.getByText('Pendientes').className).toContain('truncate');
    expect(screen.getByText('(3)').className).toContain('shrink-0');
    expect(withCount.textContent).toContain('(3)');
    expect(withoutCount.textContent).not.toContain('(');
  });

  it('shows a count of 0', () => {
    render(
      <ToggleGroup aria-label="Grupo" options={[{ value: 'a', label: 'Uno', count: 0 }]} value="a" onValueChange={() => {}} />,
    );

    expect(screen.getByText('(0)')).toBeTruthy();
  });
});
