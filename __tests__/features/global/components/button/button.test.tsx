/**
 * Button Tests (asChild)
 *
 * With asChild the button's look and behaviour go onto its only child, so a link styled as a
 * button is a single link, not a <button> wrapping an <a> (two interactive elements, the name on
 * the wrong one).
 */

import { describe, it, expect, mock, afterEach } from 'bun:test';

import { render, screen, fireEvent, cleanup } from '@/__tests__/helpers/render-with-intl';
import { Button } from '@/features/global/components/button/button';

afterEach(() => {
  cleanup();
});

describe('Button', () => {
  it('is a <button> by default', () => {
    render(<Button>Guardar</Button>);

    expect(screen.getByRole('button', { name: 'Guardar' })).toBeDefined();
  });

  it('with asChild renders only the child, with the button classes and no <button> around it', () => {
    const { container } = render(
      <Button asChild variant="outline">
        <a href="/destino">Ir</a>
      </Button>,
    );

    expect(container.querySelector('button')).toBeNull();
    const link = screen.getByRole('link', { name: 'Ir' });
    expect(link.getAttribute('href')).toBe('/destino');
    expect(link.className).toContain('inline-flex');
    expect(link.className).toContain('cursor-pointer');
  });

  it('with asChild puts aria-label and the click handler on the link', () => {
    const onClick = mock(() => {});
    render(
      <Button asChild size="icon-sm" aria-label="Ver detalle" onClick={onClick}>
        <a href="/destino">
          <svg />
        </a>
      </Button>,
    );

    const link = screen.getByRole('link', { name: 'Ver detalle' });
    fireEvent.click(link);

    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('with asChild draws the start icon inside the link', () => {
    render(
      <Button asChild startIcon={<svg data-testid="icon" />}>
        <a href="/destino">Ir</a>
      </Button>,
    );

    expect(screen.getByRole('link', { name: 'Ir' }).querySelector('[data-testid="icon"]')).not.toBeNull();
  });

  it('with asChild and disabled, announces it and cannot be clicked, since a link has no disabled', () => {
    render(
      <Button asChild disabled>
        <a href="/destino">Ir</a>
      </Button>,
    );

    const link = screen.getByRole('link', { name: 'Ir' });
    expect(link.getAttribute('aria-disabled')).toBe('true');
    expect(link.className).toContain('pointer-events-none');
    expect(link.hasAttribute('disabled')).toBe(false);
  });
});
