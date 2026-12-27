/**
 * Dialog scroll (DialogContent `scroll`) on desktop
 *
 * A dialog taller than the screen used to be cut off at the top and the bottom with no scroll.
 * `Dialog` now limits its height and scrolls; happy-dom has no layout, so these tests check the
 * classes and the structure that produce it (the measured behavior is in agent-os/refactor-log.md):
 *
 * - "content" (default): the content scrolls (`max-h-[90dvh] overflow-y-auto`) and the header and the
 *   footer pin themselves (`sticky`, reaching into the content's padding through `--dialog-bleed`);
 * - "own": a flex column that never outgrows the screen, whose body scrolls by itself: nothing is pinned;
 * - inside the public store nothing is added (`useIsInStorefront`);
 * - what a caller passes in `className` wins over the defaults;
 * - on a phone, "own" turns the sheet into a flex column that does not scroll as a whole.
 */

import { afterEach, describe, expect, it } from 'bun:test';

import { render, cleanup } from '@/__tests__/helpers/render-with-intl';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog';
import { StorefrontContextProvider } from '@/features/storefront/context/storefront-context';

import type { ComponentProps, ReactNode } from 'react';

const originalWidth = window.innerWidth;

afterEach(() => {
  cleanup();
  window.innerWidth = originalWidth;
});

function InStorefront({ children }: { children: ReactNode }) {
  return <StorefrontContextProvider value={{ store: {} } as never}>{children}</StorefrontContextProvider>;
}

function TestDialog({ responsive, ...contentProps }: { responsive?: 'drawer-mobile' } & ComponentProps<typeof DialogContent>) {
  return (
    <Dialog open responsive={responsive}>
      <DialogContent {...contentProps}>
        <DialogHeader>
          <DialogTitle>Título</DialogTitle>
          <DialogDescription>Descripción</DialogDescription>
        </DialogHeader>
        <DialogBody>
          <p>contenido</p>
        </DialogBody>
        <DialogFooter>
          <button>Guardar</button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const content = () => document.querySelector('[data-slot="dialog-content"]') as HTMLElement;
const header = () => document.querySelector('[data-slot="dialog-header"]') as HTMLElement;
const footer = () => document.querySelector('[data-slot="dialog-footer"]') as HTMLElement;

describe('desktop dialog, scroll="content" (default)', () => {
  it('limits its height and scrolls', () => {
    window.innerWidth = 1400;
    render(<TestDialog />);
    expect(content().className).toContain('max-h-[90dvh]');
    expect(content().className).toContain('overflow-y-auto');
  });

  it('pins the header and the footer, reaching into the content padding', () => {
    window.innerWidth = 1400;
    render(<TestDialog />);
    expect(header().className).toContain('sticky');
    expect(header().className).toContain('bg-card');
    expect(header().className).toContain('top-[calc(var(--dialog-bleed,1.5rem)*-1)]');
    expect(footer().className).toContain('sticky');
    expect(footer().className).toContain('bg-card');
    expect(footer().className).toContain('bottom-[calc(var(--dialog-bleed,1.5rem)*-1)]');
  });

  it('a class from the caller wins over the defaults', () => {
    window.innerWidth = 1400;
    render(<TestDialog className="overflow-hidden max-h-[70dvh]" />);
    expect(content().className).toContain('overflow-hidden');
    expect(content().className).not.toContain('overflow-y-auto');
    expect(content().className).toContain('max-h-[70dvh]');
    expect(content().className).not.toContain('max-h-[90dvh]');
  });
});

describe('desktop dialog, scroll="own"', () => {
  it('is a flex column limited to the screen, without scrolling as a whole', () => {
    window.innerWidth = 1400;
    render(<TestDialog scroll="own" />);
    const classes = content().className;
    expect(classes).toContain('flex');
    expect(classes).toContain('flex-col');
    expect(classes).toContain('overflow-hidden');
    expect(classes).toContain('max-h-[90dvh]');
    expect(classes).not.toContain('overflow-y-auto');
  });

  it('pins nothing: its header and footer are already outside the scrolling body', () => {
    window.innerWidth = 1400;
    render(<TestDialog scroll="own" />);
    expect(header().className).not.toContain('sticky');
    expect(footer().className).not.toContain('sticky');
  });
});

describe('desktop dialog inside the public store', () => {
  it('adds nothing: the store keeps its own classes', () => {
    window.innerWidth = 1400;
    render(
      <InStorefront>
        <TestDialog className="flex max-h-[85vh] flex-col" />
      </InStorefront>,
    );
    const classes = content().className;
    expect(classes).not.toContain('overflow-y-auto');
    expect(classes).not.toContain('max-h-[90dvh]');
    expect(classes).toContain('max-h-[85vh]');
    expect(header().className).not.toContain('sticky');
    expect(footer().className).not.toContain('sticky');
  });

  it('scroll="own" is ignored there too', () => {
    window.innerWidth = 1400;
    render(
      <InStorefront>
        <TestDialog scroll="own" />
      </InStorefront>,
    );
    expect(content().className).not.toContain('overflow-hidden');
  });
});

describe('phone', () => {
  it('scroll="own" makes the sheet a flex column that does not scroll as a whole', () => {
    window.innerWidth = 390;
    render(<TestDialog responsive="drawer-mobile" scroll="own" />);
    const classes = content().className;
    expect(classes).toContain('flex-col');
    expect(classes).toContain('overflow-hidden');
    expect(classes).not.toContain('overflow-y-auto');
  });

  it('by default the sheet scrolls as a whole, with the header pinned', () => {
    window.innerWidth = 390;
    render(<TestDialog responsive="drawer-mobile" />);
    expect(content().className).toContain('overflow-y-auto');
    expect(header().className).toContain('sticky');
  });
});
