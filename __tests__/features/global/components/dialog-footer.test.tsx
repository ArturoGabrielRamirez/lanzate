/**
 * Dialog footer Tests (layout="actions", DialogFormFooter, StepNavigation layout="actions", ConfirmDialog)
 *
 * The shared dialog footer of agent-os/audits/dialog-footers.md: a line on top, `start` on the
 * left, the buttons on the right on desktop and in one row on a phone (bottom sheet), with the
 * primary action last. These tests check the structure (happy-dom has no layout, so they check
 * the slots, order and classes, not pixels), that the old footer is untouched without the option,
 * the step footer's rules (Back only when there is somewhere to go, Cancel on every step) and the
 * ready-made footers.
 */

import { describe, it, expect, mock, afterEach } from 'bun:test';

import { render, screen, fireEvent, cleanup, within } from '@/__tests__/helpers/render-with-intl';
import { ActionButton } from '@/features/global/components/button/action-button';
import { ConfirmDialog } from '@/features/global/components/dialog/confirm-dialog';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogTitle,
} from '@/features/global/components/dialog/dialog';
import { DialogFormFooter } from '@/features/global/components/dialog/dialog-form-footer';
import { StepNavigation } from '@/features/global/components/stepper/step-navigation';

import type { ComponentProps, ReactNode } from 'react';

const originalWidth = window.innerWidth;

afterEach(() => {
  cleanup();
  window.innerWidth = originalWidth;
});

function OpenDialog({ children, responsive }: { children: ReactNode; responsive?: 'drawer-mobile' }) {
  return (
    <Dialog open responsive={responsive}>
      <DialogContent aria-describedby={undefined}>
        <DialogTitle>Título</DialogTitle>
        {children}
      </DialogContent>
    </Dialog>
  );
}

function footer() {
  return document.querySelector('[data-slot="dialog-footer"]') as HTMLElement;
}

describe('DialogFooter layout="actions"', () => {
  it('without the option the old footer is untouched (no line, no slots)', () => {
    window.innerWidth = 1400;
    render(
      <OpenDialog>
        <DialogFooter>
          <button>A</button>
        </DialogFooter>
      </OpenDialog>,
    );

    expect(footer().getAttribute('data-layout')).toBeNull();
    expect(footer().className).not.toContain('border-t');
    expect(footer().querySelector('[data-slot="dialog-footer-actions"]')).toBeNull();
  });

  it('desktop: line on top reaching the edges, buttons on the right', () => {
    window.innerWidth = 1400;
    render(
      <OpenDialog>
        <DialogFooter layout="actions" start={<span>izquierda</span>}>
          <ActionButton action="cancel" />
          <ActionButton action="save" onClick={() => {}} />
        </DialogFooter>
      </OpenDialog>,
    );

    const el = footer();
    expect(el.getAttribute('data-layout')).toBe('actions');
    expect(el.className).toContain('border-t');
    expect(el.className).toContain('in-data-[slot=dialog-content]:-mx-6');
    expect(within(el.querySelector('[data-slot="dialog-footer-start"]') as HTMLElement).getByText('izquierda')).toBeDefined();

    const actions = el.querySelector('[data-slot="dialog-footer-actions"]') as HTMLElement;
    expect(actions.className).toContain('justify-end');
    const names = within(actions).getAllByRole('button').map((b) => b.textContent);
    expect(names).toEqual(['Cancelar', 'Guardar']);
  });

  it('bleed={false} keeps the line inside the padding', () => {
    window.innerWidth = 1400;
    render(
      <OpenDialog>
        <DialogFooter layout="actions" bleed={false}>
          <ActionButton action="done" />
        </DialogFooter>
      </OpenDialog>,
    );

    expect(footer().className).not.toContain('-mx-6');
  });

  it('separator={false} drops the line', () => {
    window.innerWidth = 1400;
    render(
      <OpenDialog>
        <DialogFooter layout="actions" separator={false}>
          <ActionButton action="done" />
        </DialogFooter>
      </OpenDialog>,
    );

    expect(footer().className).not.toContain('border-t');
  });

  it('bottom sheet: buttons in one row sharing the width, start on its own row, edge-to-edge line in a DialogBody', () => {
    window.innerWidth = 500;
    render(
      <OpenDialog responsive="drawer-mobile">
        <DialogBody>
          <DialogFooter layout="actions" start={<span>izquierda</span>}>
            <ActionButton action="cancel" iconOnlyOnMobile />
            <ActionButton action="back" />
            <ActionButton action="next" />
          </DialogFooter>
        </DialogBody>
      </OpenDialog>,
    );

    const el = footer();
    expect(el.className).toContain('flex-col');
    expect(el.className).toContain('border-t');
    expect(el.className).toContain('-mx-4 px-4');
    const actions = el.querySelector('[data-slot="dialog-footer-actions"]') as HTMLElement;
    expect(actions.className).toContain('[&>*]:flex-1');
    expect(actions.className).toContain('[&>[data-icon-only]]:flex-none');
    // Cancel is icon-only on a phone and marked so it is not stretched
    const cancel = within(actions).getByRole('button', { name: 'Cancelar' });
    expect(cancel.hasAttribute('data-icon-only')).toBe(true);
    expect(cancel.textContent).toBe('');
  });
});

describe('Spacing and width rules (bottom sheet)', () => {
  it('the body leaves space before a footer that follows it', () => {
    window.innerWidth = 500;
    render(
      <OpenDialog responsive="drawer-mobile">
        <DialogBody><p>contenido</p></DialogBody>
        <DialogFooter layout="actions"><ActionButton action="done" /></DialogFooter>
      </OpenDialog>,
    );

    const body = document.querySelector('[data-slot="dialog-body"]') as HTMLElement;
    expect(body.className).toContain('pb-4');
    expect(body.className).toContain('has-[[data-slot=dialog-footer]]:pb-0');
  });

  it('a footer inside the body (in a form) brings the space above its line', () => {
    window.innerWidth = 500;
    render(
      <OpenDialog responsive="drawer-mobile">
        <DialogBody>
          <form>
            <p>contenido</p>
            <DialogFooter layout="actions"><ActionButton action="done" /></DialogFooter>
          </form>
        </DialogBody>
      </OpenDialog>,
    );

    expect(footer().className).toContain('in-data-[slot=dialog-body]:mt-4');
  });

  // Regression (2026-11-22, edit variant / branch payment methods): with bleed={false} the footer
  // added its own side padding on top of its wrapper's, so the buttons sat further in than the fields
  it('bleed={false} nested in a padded wrapper adds no side padding (buttons line up with the fields)', () => {
    window.innerWidth = 500;
    render(
      <OpenDialog responsive="drawer-mobile">
        <div className="px-3">
          <DialogFooter layout="actions" bleed={false}><ActionButton action="done" /></DialogFooter>
        </div>
      </OpenDialog>,
    );

    expect(footer().className).toContain('px-0');
    expect(footer().className).not.toContain('-mx-4');
  });

  it('a direct child of the sheet pads like the header, or with the --dialog-gutter of the dialog', () => {
    window.innerWidth = 500;
    render(
      <OpenDialog responsive="drawer-mobile">
        <DialogFooter layout="actions"><ActionButton action="done" /></DialogFooter>
      </OpenDialog>,
    );

    expect(footer().className).toContain('[[data-slot=dialog-content]>&]:mx-0');
    expect(footer().className).toContain('[[data-slot=dialog-content]>&]:px-[var(--dialog-gutter,1rem)]');
  });

  it('what goes in `start` takes the full width on a phone', () => {
    window.innerWidth = 500;
    render(
      <OpenDialog responsive="drawer-mobile">
        <DialogFooter layout="actions" start={<ActionButton action="clear" onClick={() => {}} />}>
          <ActionButton action="done" />
        </DialogFooter>
      </OpenDialog>,
    );

    const start = footer().querySelector('[data-slot="dialog-footer-start"]') as HTMLElement;
    expect(start.className).toContain('w-full');
    expect(start.className).toContain('[&>*]:flex-1');
  });
});

describe('DialogFormFooter', () => {
  it('draws [Cancel] [Save]; Cancel closes the dialog and Save sends the form', () => {
    window.innerWidth = 1400;
    const onOpenChange = mock(() => {});
    const onSubmit = mock((e: Event) => e.preventDefault());
    render(
      <Dialog open onOpenChange={onOpenChange}>
        <DialogContent aria-describedby={undefined}>
          <DialogTitle>Título</DialogTitle>
          <form onSubmit={onSubmit as never}>
            <DialogFormFooter />
          </form>
        </DialogContent>
      </Dialog>,
    );

    const names = within(footer()).getAllByRole('button').map((b) => b.textContent);
    expect(names).toEqual(['Cancelar', 'Guardar']);

    fireEvent.click(screen.getByRole('button', { name: 'Guardar' }));
    expect(onSubmit).toHaveBeenCalledTimes(1);

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('create with its own text, onCancel and pending state', () => {
    window.innerWidth = 1400;
    const onCancel = mock(() => {});
    render(
      <OpenDialog>
        <DialogFormFooter submit="create" submitLabel="Invitar" onCancel={onCancel} onSubmit={() => {}} />
      </OpenDialog>,
    );

    expect(document.querySelector('svg.lucide-plus')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('while pending both buttons are disabled', () => {
    window.innerWidth = 1400;
    render(
      <OpenDialog>
        <DialogFormFooter isPending onSubmit={() => {}} />
      </OpenDialog>,
    );

    for (const button of within(footer()).getAllByRole('button')) {
      expect((button as HTMLButtonElement).disabled).toBe(true);
    }
  });
});

describe('StepNavigation layout="actions"', () => {
  const base: ComponentProps<typeof StepNavigation> = {
    layout: 'actions',
    currentStep: 1,
    totalSteps: 3,
    onBack: () => {},
    onNext: () => {},
    onComplete: () => {},
    onCancel: () => {},
    canGoBack: false,
    canGoNext: true,
    isLastStep: false,
  };

  // StepNavigation keeps its own default texts (global.stepNavigation: "Anterior", "Continuar")
  function buttonNames() {
    return within(footer()).getAllByRole('button').map((b) => b.getAttribute('aria-label') ?? b.textContent);
  }

  it('step 1 with nowhere to go back: Cancel and Next (Continuar), no disabled Back', () => {
    window.innerWidth = 1400;
    render(<OpenDialog><StepNavigation {...base} /></OpenDialog>);

    expect(buttonNames()).toEqual(['Cancelar', 'Continuar']);
  });

  it('step 1 with a previous screen (onExitFlow → canGoBack): Back shows', () => {
    window.innerWidth = 1400;
    render(<OpenDialog><StepNavigation {...base} canGoBack /></OpenDialog>);

    expect(buttonNames()).toEqual(['Cancelar', 'Anterior', 'Continuar']);
  });

  it('a middle step: Cancel, Back, Next; Cancel goes to the left edge', () => {
    window.innerWidth = 1400;
    const onBack = mock(() => {});
    render(<OpenDialog><StepNavigation {...base} currentStep={2} canGoBack onBack={onBack} /></OpenDialog>);

    expect(buttonNames()).toEqual(['Cancelar', 'Anterior', 'Continuar']);
    expect(screen.getByRole('button', { name: 'Cancelar' }).getAttribute('data-footer-align')).toBe('start');
    fireEvent.click(screen.getByRole('button', { name: 'Anterior' }));
    expect(onBack).toHaveBeenCalledTimes(1);
  });

  it('the last step: Finish with the complete text calls onComplete', () => {
    window.innerWidth = 1400;
    const onComplete = mock(() => {});
    render(
      <OpenDialog>
        <StepNavigation {...base} currentStep={3} canGoBack isLastStep onComplete={onComplete} config={{ completeButtonText: 'Crear tienda' }} />
      </OpenDialog>,
    );

    expect(buttonNames()).toEqual(['Cancelar', 'Anterior', 'Crear tienda']);
    fireEvent.click(screen.getByRole('button', { name: 'Crear tienda' }));
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it('uses onDestructiveCancel as Cancel when there is no onCancel (edit flows)', () => {
    window.innerWidth = 1400;
    const onDestructiveCancel = mock(() => {});
    render(
      <OpenDialog>
        <StepNavigation {...base} onCancel={undefined} onDestructiveCancel={onDestructiveCancel} />
      </OpenDialog>,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onDestructiveCancel).toHaveBeenCalledTimes(1);
  });

  it('on a phone Cancel is icon-only', () => {
    window.innerWidth = 500;
    render(<OpenDialog responsive="drawer-mobile"><StepNavigation {...base} currentStep={2} canGoBack /></OpenDialog>);

    const cancel = screen.getByRole('button', { name: 'Cancelar' });
    expect(cancel.textContent).toBe('');
  });

  it('while submitting every button is disabled', () => {
    window.innerWidth = 1400;
    render(<OpenDialog><StepNavigation {...base} currentStep={3} canGoBack isLastStep isSubmitting /></OpenDialog>);

    for (const button of within(footer()).getAllByRole('button')) {
      expect((button as HTMLButtonElement).disabled).toBe(true);
    }
  });
});

describe('ConfirmDialog', () => {
  it('uses the shared footer: [Cancelar] [Confirmar], line on top', () => {
    window.innerWidth = 1400;
    render(<ConfirmDialog open onOpenChange={() => {}} title="¿Seguro?" onConfirm={() => {}} />);

    expect(footer().getAttribute('data-layout')).toBe('actions');
    expect(within(footer()).getAllByRole('button').map((b) => b.textContent)).toEqual(['Cancelar', 'Confirmar']);
  });

  it('confirmAction="delete" shows the trash; destructive is red; Cancel closes', () => {
    window.innerWidth = 1400;
    const onOpenChange = mock(() => {});
    const onConfirm = mock(() => {});
    render(
      <ConfirmDialog
        open
        onOpenChange={onOpenChange}
        title="¿Eliminar?"
        confirmLabel="Eliminar producto"
        variant="destructive"
        confirmAction="delete"
        onConfirm={onConfirm}
      />,
    );

    const confirm = screen.getByRole('button', { name: 'Eliminar producto' });
    expect(confirm.className).toContain('text-destructive');
    expect(confirm.querySelector('svg.lucide-trash2')).not.toBeNull();
    fireEvent.click(confirm);
    expect(onConfirm).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByRole('button', { name: 'Cancelar' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('shows extra content (a reason field) between the text and the footer', () => {
    window.innerWidth = 1400;
    render(
      <ConfirmDialog open onOpenChange={() => {}} title="¿Anular?" onConfirm={() => {}}>
        <textarea aria-label="Motivo" />
      </ConfirmDialog>,
    );

    expect(screen.getByRole('textbox', { name: 'Motivo' })).toBeDefined();
  });
});
