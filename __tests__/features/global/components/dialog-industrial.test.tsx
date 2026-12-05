/**
 * Dialog industrial look
 *
 * The global Dialog has square corners and primary corner marks (class `industrial-corners`, drawn
 * with background gradients so they do not scroll away with the content). The pinned header and
 * footer repeat their half of the marks because they are opaque and cover the content's. The public
 * store keeps its own look.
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

import type { ReactNode } from 'react';

const originalWidth = window.innerWidth;

afterEach(() => {
  cleanup();
  window.innerWidth = originalWidth;
});

function InStorefront({ children }: { children: ReactNode }) {
  return <StorefrontContextProvider value={{ store: {} } as never}>{children}</StorefrontContextProvider>;
}

function TestDialog({ responsive, className }: { responsive?: 'drawer-mobile'; className?: string }) {
  return (
    <Dialog open responsive={responsive}>
      <DialogContent className={className}>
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

describe('desktop dialog', () => {
  it('has square corners and the corner marks', () => {
    window.innerWidth = 1400;
    render(<TestDialog />);
    expect(content().className).toContain('rounded-none');
    expect(content().className).not.toContain('rounded-lg');
    expect(content().className).toContain('industrial-corners');
  });

  it('repeats the top marks on the pinned header and the bottom marks on the pinned footer', () => {
    window.innerWidth = 1400;
    render(<TestDialog />);
    expect(header().className).toContain('industrial-corners-top');
    expect(footer().className).toContain('industrial-corners-bottom');
  });
});

describe('bottom sheet on a phone', () => {
  it('has square corners, the marks, and the bottom marks on its sticky footer', () => {
    window.innerWidth = 400;
    render(<TestDialog responsive="drawer-mobile" />);
    expect(content().className).toContain('rounded-t-none');
    expect(content().className).toContain('industrial-corners');
    expect(footer().className).toContain('industrial-corners-bottom');
  });
});

describe('bottom sheet on a tablet', () => {
  it('spans the whole width even if the caller caps the desktop dialog with sm:max-w-md', () => {
    window.innerWidth = 800;
    render(<TestDialog responsive="drawer-mobile" className="sm:max-w-md" />);
    expect(content().className).toContain('sm:max-w-none');
    expect(content().className).not.toContain('sm:max-w-md');
  });
});

describe('inside the public store', () => {
  it('keeps its own look: no square corners and no marks', () => {
    window.innerWidth = 1400;
    render(<InStorefront><TestDialog /></InStorefront>);
    expect(content().className).not.toContain('rounded-none');
    expect(content().className).not.toContain('industrial-corners');
    expect(footer().className).not.toContain('industrial-corners-bottom');
  });
});
