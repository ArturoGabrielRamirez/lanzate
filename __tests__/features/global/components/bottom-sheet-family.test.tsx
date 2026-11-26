/**
 * Bottom sheets (the drawer family on a phone)
 *
 * `Dialog responsive="drawer-mobile"`, `PopoverDrawer`, `SheetDrawer` and `DropDrawer` all end up in
 * vaul's `DrawerContent`. Its `sheet` variant (the private app) gives every one of them the same
 * look and behaviour; the `legacy` variant (inside the public store, detected through the
 * storefront context) is what the sheets looked like before. happy-dom has no layout, so these tests
 * check the classes and the structure that produce the behaviour, not pixels:
 *
 * - sheet: centered small title and description, one `bg-card` background, `max-h-[90dvh]` with its
 *   own scroll, the header pinned on top (`sticky`) unless it is only for screen readers, the
 *   dialog body that scrolls and the footer pinned at the bottom, and vaul's 200% tall `::after`
 *   hidden (inside a scrolling box it adds blank scroll space and the sticky footer rises);
 * - legacy: none of that;
 * - `DropDrawerLabel`: title plus `description`, centered on a phone;
 * - `useIsInStorefront`: true only inside the storefront provider.
 */

import { renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'bun:test';

import { render, cleanup, screen } from '@/__tests__/helpers/render-with-intl';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog';
import { PopoverDrawer } from '@/features/global/components/popover-drawer/popover-drawer';
import {
  SheetDrawer,
  SheetDrawerContent,
  SheetDrawerDescription,
  SheetDrawerHeader,
  SheetDrawerTitle,
} from '@/features/global/components/sheet-drawer/sheet-drawer';
import { useIsInStorefront } from '@/features/global/hooks/use-is-in-storefront';
import { DropDrawer, DropDrawerContent, DropDrawerItem, DropDrawerLabel } from '@/features/shadcn/components/ui/dropdrawer';
import { StorefrontContextProvider } from '@/features/storefront/context/storefront-context';

import type { ReactNode } from 'react';

const originalWidth = window.innerWidth;

afterEach(() => {
  cleanup();
  window.innerWidth = originalWidth;
});

function phone() {
  window.innerWidth = 390;
}

/** The public store's layout wraps its pages in this provider (the value is not read by these tests). */
function InStorefront({ children }: { children: ReactNode }) {
  return <StorefrontContextProvider value={{ store: {} } as never}>{children}</StorefrontContextProvider>;
}

function sheetDialog() {
  return (
    <Dialog open responsive="drawer-mobile">
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Invitar</DialogTitle>
          <DialogDescription>Enviá una invitación</DialogDescription>
        </DialogHeader>
        <DialogBody>
          <p>contenido</p>
        </DialogBody>
        <DialogFooter>
          <button>Enviar</button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

const content = () => document.querySelector('[data-slot="dialog-content"]') as HTMLElement;

describe('sheet variant (private app, on a phone)', () => {
  it('the content has one background, a dvh max height, its own scroll and no vaul ::after', () => {
    phone();
    render(sheetDialog());
    const classes = content().className;
    expect(classes).toContain('bg-card');
    expect(classes).toContain('max-h-[90dvh]');
    expect(classes).toContain('overflow-y-auto');
    expect(classes).toContain('after:hidden!');
    expect(classes).not.toContain('bg-background');
  });

  it('the title and the description are centered and small', () => {
    phone();
    render(sheetDialog());
    const title = screen.getByText('Invitar');
    const description = screen.getByText('Enviá una invitación');
    expect(title.className).toContain('text-center');
    expect(title.className).toContain('text-base');
    expect(title.className).not.toContain('text-lg');
    expect(description.className).toContain('text-center');
    expect(description.className).toContain('text-xs');
  });

  it('the header stays on top, with no left alignment at any width', () => {
    phone();
    render(sheetDialog());
    const header = document.querySelector('[data-slot="dialog-header"]') as HTMLElement;
    expect(header.className).toContain('sticky');
    expect(header.className).toContain('top-0');
    expect(header.className).toContain('bg-card');
    expect(header.className).not.toContain('sm:text-left');
  });

  it('a header only for screen readers is not pinned', () => {
    phone();
    render(
      <Dialog open responsive="drawer-mobile">
        <DialogContent>
          <DialogHeader className="sr-only">
            <DialogTitle>Oculto</DialogTitle>
            <DialogDescription>Oculto</DialogDescription>
          </DialogHeader>
        </DialogContent>
      </Dialog>,
    );
    const header = document.querySelector('[data-slot="dialog-header"]') as HTMLElement;
    expect(header.className).toContain('sr-only');
    expect(header.className).not.toContain('sticky');
  });

  it('the body scrolls and the footer is pinned at the bottom', () => {
    phone();
    render(sheetDialog());
    const body = document.querySelector('[data-slot="dialog-body"]') as HTMLElement;
    expect(body.className).toContain('overflow-y-auto');
    const footer = document.querySelector('[data-slot="dialog-footer"]') as HTMLElement;
    expect(footer.className).toContain('sticky');
    expect(footer.className).toContain('bottom-0');
    expect(footer.className).toContain('bg-card');
  });

  it('SheetDrawer on a phone uses the same sheet (title, description and pinned header)', () => {
    phone();
    render(
      <SheetDrawer open>
        <SheetDrawerContent>
          <SheetDrawerHeader>
            <SheetDrawerTitle>Últimas ventas</SheetDrawerTitle>
            <SheetDrawerDescription>Las más recientes</SheetDrawerDescription>
          </SheetDrawerHeader>
        </SheetDrawerContent>
      </SheetDrawer>,
    );
    const sheet = document.querySelector('[data-slot="sheet-drawer-content"]') as HTMLElement;
    expect(sheet.className).toContain('max-h-[90dvh]');
    expect(sheet.className).toContain('bg-card');
    expect(screen.getByText('Últimas ventas').className).toContain('text-base');
    expect(screen.getByText('Las más recientes').className).toContain('text-xs');
    expect((document.querySelector('[data-slot="sheet-drawer-header"]') as HTMLElement).className).toContain('sticky');
  });

  it('PopoverDrawer on a phone is a sheet with title and description, on the same background', () => {
    phone();
    render(
      <PopoverDrawer open onOpenChange={() => {}} title="Ajuste" description="Cambiá el stock" trigger={<button>abrir</button>}>
        <p>formulario</p>
      </PopoverDrawer>,
    );
    expect(screen.getByText('Ajuste').className).toContain('text-center');
    expect(screen.getByText('Cambiá el stock').className).toContain('text-xs');
    const sheet = document.querySelector('[data-vaul-drawer]') as HTMLElement;
    expect(sheet.className).toContain('bg-card');
    expect(sheet.className).not.toContain('bg-background');
  });
});

describe('legacy variant (public store, on a phone)', () => {
  it('keeps the original look: no own scroll, vh max height, original title and header', () => {
    phone();
    render(<InStorefront>{sheetDialog()}</InStorefront>);
    const classes = content().className;
    expect(classes).toContain('max-h-[90vh]');
    expect(classes).not.toContain('max-h-[90dvh]');
    expect(classes).not.toContain('overflow-y-auto');
    expect(classes).not.toContain('after:hidden!');
    const header = document.querySelector('[data-slot="dialog-header"]') as HTMLElement;
    expect(header.className).toContain('sm:text-left');
    expect(header.className).not.toContain('sticky');
    const title = screen.getByText('Invitar');
    expect(title.className).toContain('text-lg');
    expect(title.className).not.toContain('text-base');
    expect(screen.getByText('Enviá una invitación').className).toContain('text-sm');
  });
});

describe('DropDrawerLabel', () => {
  it('on a phone: a centered title with its description under it', () => {
    phone();
    render(
      <DropDrawer open>
        <DropDrawerContent>
          <DropDrawerLabel description="lo-de-mauri">Lo de Mauri</DropDrawerLabel>
          <DropDrawerItem>Editar</DropDrawerItem>
        </DropDrawerContent>
      </DropDrawer>,
    );
    const title = document.querySelector('[data-slot="drop-drawer-label"]') as HTMLElement;
    expect(title.textContent).toBe('Lo de Mauri');
    expect(title.className).toContain('text-center');
    const description = screen.getByText('lo-de-mauri');
    expect(description.className).toContain('text-center');
    expect(description.className).toContain('text-xs');
  });

  it('DropDrawerContent title and description (phone only) render in the same header', () => {
    phone();
    render(
      <DropDrawer open>
        <DropDrawerContent title="Acciones del lote" description="Elegí qué hacer">
          <DropDrawerItem>Ver</DropDrawerItem>
        </DropDrawerContent>
      </DropDrawer>,
    );
    expect(screen.getByText('Acciones del lote').className).toContain('text-center');
    expect(screen.getByText('Elegí qué hacer').className).toContain('text-xs');
  });
});

describe('useIsInStorefront', () => {
  it('is false outside the public store and true inside it', () => {
    expect(renderHook(() => useIsInStorefront()).result.current).toBe(false);
    const inside = renderHook(() => useIsInStorefront(), { wrapper: InStorefront });
    expect(inside.result.current).toBe(true);
  });
});

describe('one title per sheet', () => {
  const titles = () => [...document.querySelectorAll('[data-vaul-drawer] h2')].map((node) => node.textContent);

  it('a menu with a DropDrawerLabel has only that title (no hidden "Menu" for screen readers)', () => {
    phone();
    render(
      <DropDrawer open>
        <DropDrawerContent>
          <DropDrawerLabel description="lo-de-mauri">Lo de Mauri</DropDrawerLabel>
          <DropDrawerItem>Editar</DropDrawerItem>
        </DropDrawerContent>
      </DropDrawer>,
    );
    expect(titles()).toEqual(['Lo de Mauri']);
  });

  it('a menu with no label and no title keeps a hidden "Menu" so the sheet always has a title', () => {
    phone();
    render(
      <DropDrawer open>
        <DropDrawerContent>
          <DropDrawerItem>Editar</DropDrawerItem>
        </DropDrawerContent>
      </DropDrawer>,
    );
    expect(titles()).toEqual(['Menu']);
  });

  it('a menu with a title prop has only that title', () => {
    phone();
    render(
      <DropDrawer open>
        <DropDrawerContent title="Acciones del lote" description="Elegí qué hacer">
          <DropDrawerItem>Ver</DropDrawerItem>
        </DropDrawerContent>
      </DropDrawer>,
    );
    expect(titles()).toEqual(['Acciones del lote']);
  });

  it('inside the public store the original sheet is kept (its hidden "Menu" stays)', () => {
    phone();
    render(
      <InStorefront>
        <DropDrawer open>
          <DropDrawerContent>
            <DropDrawerLabel>Menú</DropDrawerLabel>
            <DropDrawerItem>Inicio</DropDrawerItem>
          </DropDrawerContent>
        </DropDrawer>
      </InStorefront>,
    );
    expect(titles()).toEqual(['Menu', 'Menú']);
  });
});

describe('PopoverDrawer on desktop', () => {
  it('never outgrows the screen: it scrolls inside the space Radix leaves it', () => {
    window.innerWidth = 1400;
    render(
      <PopoverDrawer open onOpenChange={() => {}} title="Ajuste" description="Cambiá el stock" trigger={<button>abrir</button>}>
        <p>formulario</p>
      </PopoverDrawer>,
    );
    const popover = document.querySelector('[data-slot="popover-content"]') as HTMLElement;
    expect(popover.className).toContain('max-h-(--radix-popover-content-available-height)');
    expect(popover.className).toContain('overflow-y-auto');
    expect(screen.getByText('Cambiá el stock')).toBeTruthy();
  });
});
