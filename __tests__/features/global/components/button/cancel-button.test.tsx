/**
 * CancelButton Tests
 *
 * CancelButton is used by ~40 dialogs and by the public store's checkout (which is not to be
 * touched), so these tests pin what it draws today: red (destructive) with an X, the translated
 * "Cancelar" by default, icon-only with aria-label and the small icon size, and the click handler.
 * They must keep passing unchanged when CancelButton is rebuilt on top of ActionButton.
 */

import { describe, it, expect, mock, afterEach } from 'bun:test';

import { render, screen, fireEvent, cleanup } from '@/__tests__/helpers/render-with-intl';
import { CancelButton } from '@/features/global/components/button/cancel-button';

afterEach(() => {
  cleanup();
});

describe('CancelButton', () => {
  it('says "Cancelar" by default, is destructive and shows the X icon', () => {
    const { container } = render(<CancelButton onClick={() => {}} />);

    const button = screen.getByRole('button', { name: 'Cancelar' });
    expect(button.className).toContain('text-destructive');
    expect(container.querySelector('svg.lucide-x')).not.toBeNull();
  });

  it('uses label over children', () => {
    render(<CancelButton label="Volver">Otro</CancelButton>);

    expect(screen.getByRole('button', { name: 'Volver' })).toBeDefined();
  });

  it('uses children when there is no label', () => {
    render(<CancelButton>Descartar</CancelButton>);

    expect(screen.getByRole('button', { name: 'Descartar' })).toBeDefined();
  });

  it('keeps an explicit variant (ghost) for inline cancels', () => {
    render(<CancelButton variant="ghost" label="Cancelar" />);

    const button = screen.getByRole('button', { name: 'Cancelar' });
    expect(button.className).not.toContain('text-destructive');
    expect(button.className).toContain('hover:bg-muted');
  });

  it('iconOnly draws only the X, small icon size, named by the label', () => {
    const { container } = render(<CancelButton iconOnly label="Cerrar fila" />);

    const button = screen.getByRole('button', { name: 'Cerrar fila' });
    expect(button.textContent).toBe('');
    expect(button.className).toContain('size-7');
    expect(container.querySelector('svg.lucide-x')).not.toBeNull();
  });

  it('calls onClick', () => {
    const onClick = mock(() => {});
    render(<CancelButton onClick={onClick} />);

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(onClick).toHaveBeenCalledTimes(1);
  });

  // Exact markup, so a rebuild that changes anything visible shows up as a snapshot diff
  it('draws the same markup (default, label, ghost, iconOnly)', () => {
    const { container } = render(
      <div>
        <CancelButton onClick={() => {}} />
        <CancelButton label="Volver" />
        <CancelButton variant="ghost" size="sm" label="Cancelar" />
        <CancelButton iconOnly label="Cerrar fila" />
      </div>,
    );

    expect(container.innerHTML).toMatchSnapshot();
  });

  it('is disabled when asked', () => {
    render(<CancelButton disabled />);

    expect((screen.getByRole('button', { name: 'Cancelar' }) as HTMLButtonElement).disabled).toBe(true);
  });
});
