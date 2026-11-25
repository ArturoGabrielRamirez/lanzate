'use client';

import * as React from 'react';
import { Drawer as DrawerPrimitive } from 'vaul';

import { useIsInStorefront } from '@/features/global/hooks/use-is-in-storefront';
import { cn } from '@/features/shadcn/utils/cn';

// True inside a DrawerContent: any Drawer rendered there is opened from another drawer, so it must
// be vaul's NestedRoot (a plain Root would stack a second overlay and close/scale the outer one).
const InsideDrawerContext = React.createContext(false);

function Drawer({
  shouldScaleBackground = true,
  nested,
  ...props
}: React.ComponentProps<typeof DrawerPrimitive.Root> & {
  /** Forces vaul's NestedRoot (true) or Root (false). Left out, it is detected: a drawer rendered inside another drawer's content is nested. */
  nested?: boolean
}) {
  const insideDrawer = React.useContext(InsideDrawerContext)
  const Comp = (nested ?? insideDrawer) ? DrawerPrimitive.NestedRoot : DrawerPrimitive.Root
  return <Comp
    shouldScaleBackground={shouldScaleBackground}
    {...props}
  />
}
Drawer.displayName = 'Drawer';

const DrawerTrigger = DrawerPrimitive.Trigger;

const DrawerPortal = DrawerPrimitive.Portal;

const DrawerClose = DrawerPrimitive.Close;

const DrawerOverlay = React.forwardRef<
  React.ElementRef<typeof DrawerPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DrawerPrimitive.Overlay>
>(({ className, ...props }, ref) => (
  <DrawerPrimitive.Overlay
    ref={ref}
    className={cn('fixed inset-0 z-50 bg-black/80 backdrop-blur-xs', className)}
    {...props}
  />
));
DrawerOverlay.displayName = DrawerPrimitive.Overlay.displayName;

// Look of the sheet's title block. 'sheet': title and description always centered and small (the
// private app). 'legacy': the original look, kept for the public store (features/storefront is not
// touched), which is detected through the storefront context unless a caller passes `variant`.
type DrawerVariant = 'sheet' | 'legacy';
const DrawerVariantContext = React.createContext<DrawerVariant>('legacy');

const DrawerContent = React.forwardRef<
  React.ElementRef<typeof DrawerPrimitive.Content>,
  React.ComponentPropsWithoutRef<typeof DrawerPrimitive.Content> & { variant?: DrawerVariant }
>(({ className, children, variant, ...props }, ref) => {
  const inStorefront = useIsInStorefront();
  const resolvedVariant: DrawerVariant = variant ?? (inStorefront ? 'legacy' : 'sheet');
  return (
    <DrawerPortal>
      <DrawerOverlay className=''/>
      <DrawerPrimitive.Content
        ref={ref}
        className={cn(
          'fixed inset-x-0 bottom-0 z-50 mt-24 flex h-auto flex-col rounded-t-[10px] border',
          // Sheet: one background for every sheet (Dialog, SheetDrawer, DropDrawer, PopoverDrawer) and it never
          // grows past the visible screen (dvh: the browser bar is not counted): what does not fit scrolls, with
          // the header and the footer pinned (sticky). Legacy (public store): as it was.
          // after:hidden!: vaul adds an ::after 200% tall below the drawer (to cover the gap when it is dragged up);
          // inside a scrolling box that pseudo-element adds blank scroll space under the content and the sticky
          // footer rises with it
          resolvedVariant === 'sheet' ? 'max-h-[90dvh] overflow-y-auto bg-card after:hidden!' : 'max-h-[90vh] bg-background',
          className
        )}
        {...props}
      >
        <InsideDrawerContext.Provider value={true}>
          <DrawerVariantContext.Provider value={resolvedVariant}>
            <div className="mx-auto mt-4 h-2 w-25 rounded-full bg-primary/30" />
            {children}
          </DrawerVariantContext.Provider>
        </InsideDrawerContext.Provider>
      </DrawerPrimitive.Content>
    </DrawerPortal>
  );
});
DrawerContent.displayName = 'DrawerContent';

function DrawerHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  const variant = React.useContext(DrawerVariantContext);
  // Sheet: the header stays at the top while the body scrolls (not when it is only for screen readers)
  const pinned = variant === 'sheet' && !className?.includes('sr-only');
  return <div
    className={cn(
      'grid p-4',
      variant === 'sheet' ? 'gap-1 text-center' : 'gap-1.5 text-center sm:text-left',
      pinned && 'sticky top-0 z-10 bg-card',
      className
    )}
    {...props}
  />
}
DrawerHeader.displayName = 'DrawerHeader';

function DrawerFooter({
  className,
  ...props
}: React.HTMLAttributes<HTMLDivElement>) {
  return <div
    className={cn('mt-auto flex flex-col gap-2 p-4', className)}
    {...props}
  />
}
DrawerFooter.displayName = 'DrawerFooter';

const DrawerTitle = React.forwardRef<
  React.ElementRef<typeof DrawerPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DrawerPrimitive.Title>
>(({ className, ...props }, ref) => {
  const variant = React.useContext(DrawerVariantContext);
  return (
    <DrawerPrimitive.Title
      ref={ref}
      className={cn(
        'font-semibold tracking-tight',
        variant === 'sheet' ? 'text-center text-base leading-tight' : 'text-lg leading-none',
        className
      )}
      {...props}
    />
  );
});
DrawerTitle.displayName = DrawerPrimitive.Title.displayName;

const DrawerDescription = React.forwardRef<
  React.ElementRef<typeof DrawerPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DrawerPrimitive.Description>
>(({ className, ...props }, ref) => {
  const variant = React.useContext(DrawerVariantContext);
  return (
    <DrawerPrimitive.Description
      ref={ref}
      className={cn(
        'text-muted-foreground',
        variant === 'sheet' ? 'text-center text-xs' : 'text-sm',
        className
      )}
      {...props}
    />
  );
});
DrawerDescription.displayName = DrawerPrimitive.Description.displayName;

export {
  Drawer,
  DrawerPortal,
  DrawerOverlay,
  DrawerTrigger,
  DrawerClose,
  DrawerContent,
  DrawerHeader,
  DrawerFooter,
  DrawerTitle,
  DrawerDescription,
};
