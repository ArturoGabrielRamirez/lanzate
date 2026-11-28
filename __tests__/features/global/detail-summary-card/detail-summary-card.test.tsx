/**
 * DetailSummaryCard
 *
 * The full-width card at the top of the detail pages: strip (tag / rev), title with accent,
 * subtitle with chip, badges, figures and a meta list that leaves out what does not exist.
 */

import { afterEach, describe, expect, it } from 'bun:test';

import { cleanup, render, screen } from '@/__tests__/helpers/render-with-intl';
import {
  DetailFigure,
  DetailMetaList,
  DetailSummaryCard,
} from '@/features/global/components/detail-summary-card';

afterEach(cleanup);

describe('DetailSummaryCard', () => {
  it('shows the tag and rev of the strip', () => {
    render(<DetailSummaryCard tag="Registro de venta" rev="26.11.26" title="Orden" />);
    expect(screen.getByText('Registro de venta')).toBeTruthy();
    expect(screen.getByText('26.11.26')).toBeTruthy();
  });

  it('shows title, accent, subtitle and chip', () => {
    render(
      <DetailSummaryCard tag="t" title="Orden" titleAccent="#14" subtitle="Ana" chip="Cliente" />,
    );
    expect(screen.getByText('Orden')).toBeTruthy();
    expect(screen.getByText('#14')).toBeTruthy();
    expect(screen.getByText('Ana')).toBeTruthy();
    expect(screen.getByText('Cliente')).toBeTruthy();
  });

  it('draws the subtitle muted', () => {
    render(<DetailSummaryCard tag="t" title="Orden" subtitle="Ana" />);
    expect(screen.getByText('Ana').className).toContain('text-muted-foreground');
  });

  it('leaves out the accent, subtitle and chip when they are not given', () => {
    const { container } = render(<DetailSummaryCard tag="t" title="Orden" />);
    expect(screen.queryByText('Cliente')).toBeNull();
    expect(container.querySelector('[data-slot="detail-summary-chip"]')).toBeNull();
    expect(container.querySelector('[data-slot="detail-summary-accent"]')).toBeNull();
  });

  it('draws one badge per badge', () => {
    render(
      <DetailSummaryCard
        tag="t"
        title="Orden"
        badges={[
          { label: 'Abierta', variant: 'info' },
          { label: 'Pago pendiente', variant: 'warning' },
          { label: 'Reserva activa', variant: 'primary' },
        ]}
      />,
    );
    expect(screen.getByText('Abierta')).toBeTruthy();
    expect(screen.getByText('Pago pendiente')).toBeTruthy();
    expect(screen.getByText('Reserva activa')).toBeTruthy();
  });

  it('renders a 120-character title without spaces', () => {
    const long = 'x'.repeat(120);
    render(<DetailSummaryCard tag="t" title={long} />);
    expect(screen.getByText(long)).toBeTruthy();
  });
});

describe('DetailMetaList', () => {
  it('leaves out hidden, null, undefined and false items', () => {
    render(
      <DetailMetaList
        items={[
          { icon: <i />, value: 'Visible' },
          { icon: <i />, value: 'Hidden', hidden: true },
          null,
          undefined,
          false,
        ]}
      />,
    );
    expect(screen.getByText('Visible')).toBeTruthy();
    expect(screen.queryByText('Hidden')).toBeNull();
  });

  it('draws a muted item (a datum that is not loaded) in the muted color and the others in the normal one', () => {
    render(
      <DetailMetaList
        items={[
          { icon: <i />, value: 'Sin teléfono', muted: true },
          { icon: <i />, value: '11 5555-1234' },
        ]}
      />,
    );
    expect(screen.getByText('Sin teléfono').className).toContain('text-muted-foreground');
    expect(screen.getByText('11 5555-1234').className).not.toContain('text-muted-foreground');
  });

  it('draws nothing when no item is left', () => {
    const { container } = render(<DetailMetaList items={[null, false, { icon: <i />, value: 'x', hidden: true }]} />);
    expect(container.innerHTML).toBe('');
  });
});

describe('DetailFigure', () => {
  it('shows label, value, suffix and caption', () => {
    render(<DetailFigure label="Stock total" value="42" suffix="u." caption="+ 2 ilimitadas" />);
    expect(screen.getByText('Stock total')).toBeTruthy();
    expect(screen.getByText('42')).toBeTruthy();
    expect(screen.getByText('u.')).toBeTruthy();
    expect(screen.getByText('+ 2 ilimitadas')).toBeTruthy();
  });

  it('leaves out suffix and caption when they are not given', () => {
    const { container } = render(<DetailFigure label="Precio" value="$ 4.500" />);
    expect(container.querySelector('[data-slot="detail-figure-suffix"]')).toBeNull();
    expect(container.querySelector('[data-slot="detail-figure-caption"]')).toBeNull();
  });
});
