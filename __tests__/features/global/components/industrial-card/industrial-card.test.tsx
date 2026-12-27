/**
 * IndustrialCard Tests
 *
 * The default card must stay exactly as the store and POS cards use it; the new options
 * (tone, action, footer) only show up when asked for.
 */

import { describe, it, expect, afterEach } from 'bun:test';

import { render, screen, cleanup } from '@/__tests__/helpers/render-with-intl';
import { IndustrialCard } from '@/features/global/components/industrial-card';

afterEach(() => {
  cleanup();
});

describe('IndustrialCard', () => {
  it('renders the default tone without the tinted strip or footer', () => {
    render(<IndustrialCard tag="TAG" rev="REV" data-testid="card">hola</IndustrialCard>);
    const card = screen.getByTestId('card');
    expect(card.className).toContain('border-border');
    expect(card.className).not.toContain('color-mix');
    expect(screen.getByText('TAG').parentElement!.className).not.toContain('bg-muted/40');
    expect(screen.getByText('hola')).toBeTruthy();
  });

  it('raised tone changes the surface and tints the strip', () => {
    render(<IndustrialCard tone="raised" tag="TAG" data-testid="card">x</IndustrialCard>);
    expect(screen.getByTestId('card').className).toContain('color-mix');
    expect(screen.getByText('TAG').parentElement!.className).toContain('bg-muted/40');
    expect(screen.getByText('TAG').className).toContain('group-hover/header:opacity-100');
  });

  it('shows the strip when only an action is given, next to rev', () => {
    render(
      <IndustrialCard rev="REV" action={<button type="button">Editar</button>}>
        x
      </IndustrialCard>,
    );
    expect(screen.getByRole('button', { name: 'Editar' })).toBeTruthy();
    expect(screen.getByText('REV')).toBeTruthy();
  });

  it('renders the footer only when provided', () => {
    const { rerender } = render(<IndustrialCard>x</IndustrialCard>);
    expect(screen.queryByText('pie')).toBeNull();
    rerender(<IndustrialCard footer={<span>pie</span>}>x</IndustrialCard>);
    expect(screen.getByText('pie')).toBeTruthy();
  });
});

describe('IndustrialCard info tone', () => {
  it('tints the surface and border blue, like BaseSurface variant="info"', () => {
    render(<IndustrialCard tone="info" tag="TAG" data-testid="card">x</IndustrialCard>);
    const card = screen.getByTestId('card');
    expect(card.className).toContain('bg-blue-500/10');
    expect(card.className).toContain('border-blue-500/20');
    expect(card.className).not.toContain('bg-card');
  });

  it('headerSize="control" fixes the strip at 32px; by default it grows with its content', () => {
    render(<IndustrialCard tag="AUTO">x</IndustrialCard>);
    expect(screen.getByText('AUTO').parentElement!.className).not.toContain('h-8');
    cleanup();

    render(<IndustrialCard tag="FIJA" headerSize="control">x</IndustrialCard>);
    const strip = screen.getByText('FIJA').parentElement!;
    expect(strip.className).toContain('h-8');
    expect(strip.className).toContain('py-0');
  });
});
