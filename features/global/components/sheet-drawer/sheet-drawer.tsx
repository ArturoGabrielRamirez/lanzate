"use client";

import * as React from "react";

import { useIsMobile } from "@/features/global/hooks/use-mobile";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/features/shadcn/components/ui/drawer";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/features/shadcn/components/ui/sheet";
import { cn } from "@/features/shadcn/utils/cn";

const SheetDrawerContext = React.createContext<{ isMobile: boolean }>({
  isMobile: false,
});

const useSheetDrawerContext = () => React.useContext(SheetDrawerContext);

/**
 * Side panel on desktop (Sheet), bottom sheet on mobile (Drawer) — same
 * responsive-switch pattern as DropDrawer, for content too substantial for
 * a dropdown menu (e.g. a full order list) that still needs a touch-friendly
 * mobile presentation instead of a cramped side panel.
 */
function SheetDrawer({
  children,
  ...props
}: React.ComponentProps<typeof Sheet> | React.ComponentProps<typeof Drawer>) {
  const isMobile = useIsMobile();
  const Root = isMobile ? Drawer : Sheet;

  return (
    <SheetDrawerContext.Provider value={{ isMobile }}>
      <Root data-slot="sheet-drawer" {...props}>
        {children}
      </Root>
    </SheetDrawerContext.Provider>
  );
}

function SheetDrawerTrigger({
  ...props
}: React.ComponentProps<typeof SheetTrigger> | React.ComponentProps<typeof DrawerTrigger>) {
  const { isMobile } = useSheetDrawerContext();
  const Comp = isMobile ? DrawerTrigger : SheetTrigger;

  return <Comp data-slot="sheet-drawer-trigger" {...props} />;
}

function SheetDrawerContent({
  className,
  side = "right",
  hideCloseButton,
  children,
  ...props
}: (React.ComponentProps<typeof SheetContent> | React.ComponentProps<typeof DrawerContent>) & {
  side?: "top" | "right" | "bottom" | "left";
  hideCloseButton?: boolean;
}) {
  const { isMobile } = useSheetDrawerContext();

  if (isMobile) {
    return (
      <DrawerContent
        data-slot="sheet-drawer-content"
        className={cn("max-h-[90vh] bg-card", className)}
        {...props}
      >
        {children}
      </DrawerContent>
    );
  }

  return (
    <SheetContent
      data-slot="sheet-drawer-content"
      side={side}
      hideCloseButton={hideCloseButton}
      className={cn("bg-card shadow-sm", className)}
      {...props}
    >
      {children}
    </SheetContent>
  );
}

function SheetDrawerHeader({
  className,
  ...props
}: React.ComponentProps<typeof SheetHeader> | React.ComponentProps<typeof DrawerHeader>) {
  const { isMobile } = useSheetDrawerContext();

  if (isMobile) {
    return (
      <DrawerHeader
        data-slot="sheet-drawer-header"
        className={cn("border-b border-border pb-4 mb-2", className)}
        {...props}
      />
    );
  }

  return <SheetHeader data-slot="sheet-drawer-header" className={className} {...props} />;
}

function SheetDrawerFooter({
  ...props
}: React.ComponentProps<typeof SheetFooter> | React.ComponentProps<typeof DrawerFooter>) {
  const { isMobile } = useSheetDrawerContext();
  const Comp = isMobile ? DrawerFooter : SheetFooter;

  return <Comp data-slot="sheet-drawer-footer" {...props} />;
}

function SheetDrawerTitle({
  className,
  ...props
}: React.ComponentProps<typeof SheetTitle> | React.ComponentProps<typeof DrawerTitle>) {
  const { isMobile } = useSheetDrawerContext();
  const Comp = isMobile ? DrawerTitle : SheetTitle;

  // On a phone the size comes from DrawerTitle (it depends on the sheet variant)
  return <Comp data-slot="sheet-drawer-title" className={cn("font-mono", !isMobile && "text-lg", className)} {...props} />;
}

function SheetDrawerDescription({
  ...props
}: React.ComponentProps<typeof SheetDescription> | React.ComponentProps<typeof DrawerDescription>) {
  const { isMobile } = useSheetDrawerContext();
  const Comp = isMobile ? DrawerDescription : SheetDescription;

  return <Comp data-slot="sheet-drawer-description" {...props} />;
}

function SheetDrawerClose({
  ...props
}: React.ComponentProps<typeof SheetClose> | React.ComponentProps<typeof DrawerClose>) {
  const { isMobile } = useSheetDrawerContext();
  const Comp = isMobile ? DrawerClose : SheetClose;

  return <Comp data-slot="sheet-drawer-close" {...props} />;
}

export {
  SheetDrawer,
  SheetDrawerClose,
  SheetDrawerContent,
  SheetDrawerDescription,
  SheetDrawerFooter,
  SheetDrawerHeader,
  SheetDrawerTitle,
  SheetDrawerTrigger,
};
