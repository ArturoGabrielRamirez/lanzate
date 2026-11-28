/**
 * DetailsItem Tests
 *
 * The tooltip of the edit pencil must not stay open once the pencil is pressed: the pencil opens a
 * dialog, and a tooltip left open on top of it (or reopened when the focus comes back) was a bug.
 */

import { describe, it, expect, afterEach } from 'bun:test';

import { render, screen, fireEvent, cleanup } from '@/__tests__/helpers/render-with-intl';
import { DetailsItem } from '@/features/global/components/details-card/details-item';

afterEach(() => {
  cleanup();
});

function renderItem() {
  return render(
    <DetailsItem
      label="Destacado"
      value="No"
      editTooltip="Editar destacado"
      editTrigger={<button type="button" aria-label="Editar">lápiz</button>}
    />,
  );
}

describe('DetailsItem edit tooltip', () => {
  it('shows the tooltip while a mouse is over the pencil', async () => {
    renderItem();
    const wrapper = screen.getByRole('button', { name: 'Editar' }).parentElement!;
    fireEvent.pointerEnter(wrapper, { pointerType: 'mouse' });

    expect((await screen.findAllByText('Editar destacado')).length).toBeGreaterThan(0);
  });

  it('closes the tooltip when the pencil is pressed', async () => {
    renderItem();
    const button = screen.getByRole('button', { name: 'Editar' });
    fireEvent.pointerEnter(button.parentElement!, { pointerType: 'mouse' });
    await screen.findAllByText('Editar destacado');

    fireEvent.click(button);

    expect(screen.queryAllByText('Editar destacado')).toHaveLength(0);
  });

  it('does not open the tooltip with a touch, which has no pointer to take away', () => {
    renderItem();
    const wrapper = screen.getByRole('button', { name: 'Editar' }).parentElement!;
    fireEvent.pointerEnter(wrapper, { pointerType: 'touch' });

    expect(screen.queryAllByText('Editar destacado')).toHaveLength(0);
  });

  it('does not open the tooltip when the pencil gets focus', () => {
    renderItem();
    screen.getByRole('button', { name: 'Editar' }).focus();

    expect(screen.queryAllByText('Editar destacado')).toHaveLength(0);
  });
});

describe('DetailsItem actions on a touch screen', () => {
  it('shows the edit pencil without needing a hover, which a touch screen does not have', () => {
    const { container } = renderItem();
    const actions = container.querySelector('[data-slot="details-item-actions"]')!;

    expect(actions.className).toContain('opacity-0');
    expect(actions.className).toContain('pointer-coarse:opacity-100');
  });
});

describe('DetailsItem pencil slot', () => {
  it('has no pencil when the row has no edit action, instead of a disabled one that does nothing', () => {
    render(<DetailsItem label="Categorías" value="Sin categorías" />);

    expect(screen.queryByRole('button')).toBeNull();
  });

  it('has no pencil when it is hidden, even with an edit trigger', () => {
    render(
      <DetailsItem
        label="Destacado"
        value="No"
        hideEditButton
        editTrigger={<button type="button" aria-label="Editar">lápiz</button>}
      />,
    );

    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull();
  });

  it('puts the pencil before the figure, so the figures end at the same edge with or without a pencil', () => {
    const withPencil = renderItem();
    const figure = screen.getByText('No');
    const pencilSlot = withPencil.container.querySelector('[data-slot="details-item-actions"]')!;
    // The pencil comes first in the row, the figure last
    expect(pencilSlot.compareDocumentPosition(figure) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(figure.parentElement!.lastElementChild).toBe(figure);
    cleanup();
    const without = render(<DetailsItem label="Categorías" value="Sin categorías" />);
    expect(without.container.querySelector('[data-slot="details-item-actions"]')).toBeNull();
    expect(screen.getByText('Sin categorías').parentElement!.lastElementChild).toBe(screen.getByText('Sin categorías'));
  });
});

describe('DetailsItem layout', () => {
  it('is the compact line of the detail pages: a divider under it, as tall as its text, no pencil slot when it has no pencil', () => {
    const { container } = render(<DetailsItem label="Expected" value="$ 0,00" hideEditButton />);
    const row = screen.getByText('Expected').parentElement!;
    expect(row.className).toContain('border-b');
    expect(row.className).toContain('py-1');
    // Every row keeps its divider, the last one too
    expect(row.className).not.toContain('last:border-b-0');
    expect(container.querySelector('[data-slot="details-item-actions"]')).toBeNull();
    expect(screen.getByText('$ 0,00')).toBeTruthy();
  });
});

describe('DetailsItem description', () => {
  it('shows a muted hint under the label, for a row that needs to say what it is for', () => {
    render(<DetailsItem label="Controlar vencimiento" description="Seguimiento de lotes" value={<span>switch</span>} hideEditButton />);
    expect(screen.getByText('Controlar vencimiento')).toBeTruthy();
    expect(screen.getByText('Seguimiento de lotes')).toBeTruthy();
    expect(screen.getByText('switch')).toBeTruthy();
  });
});

