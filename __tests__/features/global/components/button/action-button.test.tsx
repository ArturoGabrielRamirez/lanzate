/**
 * ActionButton Tests
 *
 * ActionButton draws the button of an action (cancel, back, next, save...) with the icon, variant
 * and text of ACTION_PRESETS, and does the obvious thing when it has no onClick: closes the global
 * Dialog (cancel / close / done), moves the step flow (back / next) or submits the form (save /
 * create / confirm / finish). These tests cover each of those, that an onClick always wins, and
 * that a non-submit action never sends a form (a <button> with no type submits its form).
 */

import { describe, it, expect, mock, afterEach } from 'bun:test';
import { useForm, FormProvider } from 'react-hook-form';

import { render, screen, fireEvent, cleanup, waitFor, within } from '@/__tests__/helpers/render-with-intl';
import { ActionButton } from '@/features/global/components/button/action-button';
import {
  Dialog,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from '@/features/global/components/dialog/dialog';
import { StepFlowContext } from '@/features/global/contexts/step-flow-context';

import type { ReactNode } from 'react';

afterEach(() => {
  cleanup();
});

describe('ActionButton look', () => {
  it.each([
    ['cancel', 'Cancelar', 'lucide-x'],
    ['back', 'Atrás', 'lucide-arrow-left'],
    ['next', 'Siguiente', 'lucide-arrow-right'],
    ['finish', 'Finalizar', 'lucide-check'],
    ['save', 'Guardar', 'lucide-check'],
    ['create', 'Crear', 'lucide-plus'],
    ['confirm', 'Confirmar', 'lucide-check'],
    ['delete', 'Eliminar', 'lucide-trash2'],
    ['close', 'Cerrar', 'lucide-x'],
    ['done', 'Listo', 'lucide-check'],
    ['clear', 'Limpiar', 'lucide-eraser'],
    ['retry', 'Reintentar', 'lucide-rotate-ccw'],
  ] as const)('%s says "%s" with its icon', (action, text, iconClass) => {
    const { container } = render(<ActionButton action={action} onClick={() => {}} />);

    expect(screen.getByRole('button', { name: text })).toBeDefined();
    expect(container.querySelector(`svg.${iconClass}`)).not.toBeNull();
  });

  it('puts the icon after the text for forward actions (next)', () => {
    render(<ActionButton action="next" onClick={() => {}} />);

    const button = screen.getByRole('button', { name: 'Siguiente' });
    expect(button.lastElementChild?.querySelector('svg.lucide-arrow-right')).not.toBeNull();
  });

  it('is red for cancel and delete, outline for back', () => {
    render(
      <>
        <ActionButton action="cancel" onClick={() => {}} />
        <ActionButton action="delete" onClick={() => {}} />
        <ActionButton action="back" onClick={() => {}} />
      </>,
    );

    expect(screen.getByRole('button', { name: 'Cancelar' }).className).toContain('text-destructive');
    expect(screen.getByRole('button', { name: 'Eliminar' }).className).toContain('text-destructive');
    expect(screen.getByRole('button', { name: 'Atrás' }).className).toContain('border-primary');
  });

  it('keeps the icon when the text is overridden', () => {
    const { container } = render(<ActionButton action="finish" label="Importar 12 productos" onClick={() => {}} />);

    expect(screen.getByRole('button', { name: 'Importar 12 productos' })).toBeDefined();
    expect(container.querySelector('svg.lucide-check')).not.toBeNull();
  });

  // Regression (2026-11-22): the POS Cancel lost its "Esc" hint because the preset overwrote endIcon
  it('keeps an end icon of its own (a shortcut hint) after the text', () => {
    render(<ActionButton action="cancel" onClick={() => {}} endIcon={<kbd data-testid="hint">Esc</kbd>} />);

    const button = screen.getByRole('button', { name: /Cancelar/ });
    expect(within(button).getByTestId('hint')).toBeDefined();
    expect(button.querySelector('svg.lucide-x')).not.toBeNull();
  });

  it('iconOnly shows only the icon and is named by the text', () => {
    render(<ActionButton action="cancel" iconOnly onClick={() => {}} />);

    const button = screen.getByRole('button', { name: 'Cancelar' });
    expect(button.textContent).toBe('');
  });
});

describe('ActionButton type', () => {
  it('a non-submit action is type="button" and does not send its form', () => {
    const onSubmit = mock((e: Event) => e.preventDefault());
    render(
      <form onSubmit={onSubmit as never}>
        <ActionButton action="back" />
        <ActionButton action="cancel" />
      </form>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Atrás' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(screen.getByRole('button', { name: 'Atrás' }).getAttribute('type')).toBe('button');
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('a submit action without onClick is type="submit" and sends its form', () => {
    const onSubmit = mock((e: Event) => e.preventDefault());
    render(
      <form onSubmit={onSubmit as never}>
        <ActionButton action="save" />
      </form>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    expect(onSubmit).toHaveBeenCalledTimes(1);
  });

  it('a submit action with onClick is type="button" (the onClick does the work)', () => {
    render(<ActionButton action="save" onClick={() => {}} />);

    expect(screen.getByRole('button', { name: 'Guardar' }).getAttribute('type')).toBe('button');
  });

  it('an explicit type wins', () => {
    render(<ActionButton action="confirm" type="submit" onClick={() => {}} />);

    expect(screen.getByRole('button', { name: 'Confirmar' }).getAttribute('type')).toBe('submit');
  });
});

describe('ActionButton loading from react-hook-form', () => {
  function SlowForm() {
    const methods = useForm();
    const onSubmit = () => new Promise<void>(() => {}); // never resolves: stays submitting
    return (
      <FormProvider {...methods}>
        <form onSubmit={methods.handleSubmit(onSubmit)}>
          <ActionButton action="save" />
          <ActionButton action="cancel" />
        </form>
      </FormProvider>
    );
  }

  it('the submit action shows the loading state and is disabled while the form submits', async () => {
    render(<SlowForm />);

    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));

    await waitFor(() =>
      expect((screen.getByRole('button', { name: /Guardar/ }) as HTMLButtonElement).disabled).toBe(true),
    );
    // Cancel is not a submit action: it does not take the form's loading state
    expect((screen.getByRole('button', { name: 'Cancelar' }) as HTMLButtonElement).disabled).toBe(false);
  });
});

describe('ActionButton in a step flow', () => {
  function Flow({ children, goBack, goNext }: { children: ReactNode; goBack?: () => void; goNext?: () => void }) {
    return <StepFlowContext.Provider value={{ goBack, goNext }}>{children}</StepFlowContext.Provider>;
  }

  it('back and next call the flow without an onClick', () => {
    const goBack = mock(() => {});
    const goNext = mock(() => {});
    render(
      <Flow goBack={goBack} goNext={goNext}>
        <ActionButton action="back" />
        <ActionButton action="next" />
      </Flow>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Atrás' }));
    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));

    expect(goBack).toHaveBeenCalledTimes(1);
    expect(goNext).toHaveBeenCalledTimes(1);
  });

  it('an onClick wins over the flow', () => {
    const goBack = mock(() => {});
    const onClick = mock(() => {});
    render(
      <Flow goBack={goBack}>
        <ActionButton action="back" onClick={onClick} />
      </Flow>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Atrás' }));

    expect(onClick).toHaveBeenCalledTimes(1);
    expect(goBack).not.toHaveBeenCalled();
  });
});

describe('ActionButton in a Dialog', () => {
  const originalWidth = window.innerWidth;

  afterEach(() => {
    window.innerWidth = originalWidth;
  });

  function TriggeredDialog({ responsive, onClick }: { responsive?: 'drawer-mobile'; onClick?: () => void }) {
    return (
      <Dialog responsive={responsive}>
        <DialogTrigger>Abrir</DialogTrigger>
        <DialogContent aria-describedby={undefined}>
          <DialogTitle>Título</DialogTitle>
          <ActionButton action="cancel" onClick={onClick} />
        </DialogContent>
      </Dialog>
    );
  }

  it('cancel without onClick closes a dialog opened by a DialogTrigger (desktop)', async () => {
    window.innerWidth = 1400;
    render(<TriggeredDialog />);

    fireEvent.click(screen.getByRole('button', { name: 'Abrir' }));
    await waitFor(() => expect(screen.getByText('Título')).toBeDefined());
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    await waitFor(() => expect(screen.queryByText('Título')).toBeNull());
  });

  it('cancel without onClick closes the bottom sheet (drawer-mobile on a phone)', async () => {
    window.innerWidth = 500;
    render(<TriggeredDialog responsive="drawer-mobile" />);

    fireEvent.click(screen.getByRole('button', { name: 'Abrir' }));
    await waitFor(() => expect(screen.getByText('Título')).toBeDefined());
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    // vaul keeps the sheet mounted for its exit animation (happy-dom never ends it), so check the
    // open state on the trigger instead of the content being gone
    await waitFor(() =>
      expect(screen.getByText('Abrir').getAttribute('aria-expanded')).toBe('false'),
    );
  });

  it('cancel without onClick tells a controlled dialog to close', async () => {
    const onOpenChange = mock(() => {});
    render(
      <Dialog open onOpenChange={onOpenChange}>
        <DialogContent aria-describedby={undefined}>
          <DialogTitle>Título</DialogTitle>
          <ActionButton action="cancel" />
        </DialogContent>
      </Dialog>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('with an onClick, only the onClick runs (the dialog stays open)', async () => {
    window.innerWidth = 1400;
    const onClick = mock(() => {});
    render(<TriggeredDialog onClick={onClick} />);

    fireEvent.click(screen.getByRole('button', { name: 'Abrir' }));
    await waitFor(() => expect(screen.getByText('Título')).toBeDefined());
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(onClick).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Título')).toBeDefined();
  });

  it('outside a Dialog, cancel without onClick does nothing (no crash)', () => {
    render(<ActionButton action="cancel" />);

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));

    expect(screen.getByRole('button', { name: 'Cancelar' })).toBeDefined();
  });
});
