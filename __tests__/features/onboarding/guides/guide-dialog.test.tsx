/**
 * GuideDialog (first-time guidance, stage 1)
 * Esc, the X, a click outside and "Ahora no" call onDismiss; the main action calls onDismiss first
 * and its onClick runs once, after the close; onCloseAutoFocus is forwarded.
 */

import { act, cleanup, fireEvent, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, mock } from 'bun:test';

import { render } from '@/__tests__/helpers/render-with-intl';
import { GuideDialog } from '@/features/onboarding/guides/components/guide-dialog';
import messages from '@/messages/es.json';

const later = messages.onboarding.guides.dialog.later;

afterEach(cleanup);

function setup(extra: Partial<Parameters<typeof GuideDialog>[0]> = {}) {
  const onDismiss = mock(() => {});
  const view = render(<GuideDialog open onDismiss={onDismiss} title="Hola" description="Desc" {...extra} />);
  return { onDismiss, ...view };
}

describe('GuideDialog', () => {
  it('renders title, description, body and "Ahora no" when open', () => {
    setup({ children: <p>cuerpo</p> });
    expect(screen.getByText('Hola')).toBeTruthy();
    expect(screen.getByText('Desc')).toBeTruthy();
    expect(screen.getByText('cuerpo')).toBeTruthy();
    expect(screen.getByRole('button', { name: later })).toBeTruthy();
  });

  it('renders nothing when closed', () => {
    const onDismiss = mock(() => {});
    render(<GuideDialog open={false} onDismiss={onDismiss} title="Hola" />);
    expect(screen.queryByText('Hola')).toBeNull();
  });

  it('"Ahora no" calls onDismiss once', () => {
    const { onDismiss } = setup();
    fireEvent.click(screen.getByRole('button', { name: later }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('a custom dismiss label replaces "Ahora no"', () => {
    setup({ dismissLabel: 'Después' });
    expect(screen.getByRole('button', { name: 'Después' })).toBeTruthy();
    expect(screen.queryByRole('button', { name: later })).toBeNull();
  });

  it('Esc calls onDismiss', () => {
    const { onDismiss } = setup();
    fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape', code: 'Escape' });
    expect(onDismiss).toHaveBeenCalled();
  });

  it('the X (close button) calls onDismiss', () => {
    const { onDismiss } = setup();
    const close = screen.getAllByRole('button').find((b) => /cerrar|close/i.test(`${b.getAttribute('aria-label') ?? ''} ${b.textContent ?? ''}`));
    expect(close).toBeTruthy();
    fireEvent.click(close as HTMLElement);
    expect(onDismiss).toHaveBeenCalled();
  });

  it('a click outside (pointer down outside the content) calls onDismiss', async () => {
    const { onDismiss } = setup();
    // Radix registers its outside-pointer listener on the next tick.
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 20));
    });
    const outside = document.createElement('div');
    document.body.appendChild(outside);
    await act(async () => {
      outside.dispatchEvent(new window.PointerEvent('pointerdown', { bubbles: true, cancelable: true, pointerType: 'mouse' }) as unknown as Event);
    });
    outside.remove();
    expect(onDismiss).toHaveBeenCalled();
  });

  it('the main action calls onDismiss first and runs onClick exactly once, after the close', async () => {
    const order: string[] = [];
    const onClick = mock(() => {
      order.push('click');
    });
    const onDismiss = mock(() => {
      order.push('dismiss');
    });
    render(<GuideDialog open onDismiss={onDismiss} title="Hola" primaryAction={{ label: 'Crear mi tienda', onClick }} />);
    fireEvent.click(screen.getByRole('button', { name: 'Crear mi tienda' }));
    // Not yet: waits for the close to finish.
    expect(onClick).toHaveBeenCalledTimes(0);
    expect(order).toEqual(['dismiss']);
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 600));
    });
    expect(onClick).toHaveBeenCalledTimes(1);
    expect(order).toEqual(['dismiss', 'click']);
  });

  it('onClick runs once even if the close-autofocus event and the fallback timer both fire', async () => {
    const onClick = mock(() => {});
    const onCloseAutoFocus = mock((event: Event) => {
      void event;
    });
    const onDismiss = mock(() => {});
    const { rerender } = render(
      <GuideDialog open onDismiss={onDismiss} title="Hola" primaryAction={{ label: 'Ir', onClick }} onCloseAutoFocus={onCloseAutoFocus} />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Ir' }));
    // The parent reacts to the dismiss by closing the dialog.
    rerender(
      <GuideDialog open={false} onDismiss={onDismiss} title="Hola" primaryAction={{ label: 'Ir', onClick }} onCloseAutoFocus={onCloseAutoFocus} />,
    );
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 700));
    });
    expect(onClick).toHaveBeenCalledTimes(1);
  });

  it('"Ahora no" never runs the main action, even after the fallback delay', async () => {
    const onClick = mock(() => {});
    const onDismiss = mock(() => {});
    render(<GuideDialog open onDismiss={onDismiss} title="Hola" primaryAction={{ label: 'Ir', onClick }} />);
    fireEvent.click(screen.getByRole('button', { name: later }));
    await act(async () => {
      await new Promise((resolve) => setTimeout(resolve, 600));
    });
    expect(onClick).toHaveBeenCalledTimes(0);
  });

  it('without primaryAction only "Ahora no" is offered in the footer', () => {
    setup();
    expect(screen.queryByRole('button', { name: 'Crear mi tienda' })).toBeNull();
  });

  it('the main button has the focus when it opens (Enter activates it)', () => {
    setup({ primaryAction: { label: 'Crear mi tienda', onClick: () => {} } });
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Crear mi tienda' }));
  });

  it('with the focus on the main button the first Esc closes the dialog (one onDismiss, no onClick)', () => {
    const onClick = mock(() => {});
    const { onDismiss } = setup({ primaryAction: { label: 'Crear mi tienda', onClick } });
    fireEvent.keyDown(document.activeElement as HTMLElement, { key: 'Escape', code: 'Escape' });
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(onClick).not.toHaveBeenCalled();
  });
});
