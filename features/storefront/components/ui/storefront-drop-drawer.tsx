'use client'

import { Slot } from '@radix-ui/react-slot'
import { Drawer as DrawerPrimitive } from 'vaul'

import { cn } from '@/features/shadcn/utils/cn'
import {
  STOREFRONT_BORDER_STYLE,
  STOREFRONT_FIELD_BORDER_COLOR,
  STOREFRONT_HAIRLINE_BORDER_CLASSNAME,
  STOREFRONT_MUTED_TEXT_STYLE,
  STOREFRONT_OVERLAY_CLASSNAME,
  STOREFRONT_PRESS_FILL_CLASSNAME,
  STOREFRONT_SURFACE_CLASSNAME,
} from '@/features/storefront/constants/storefront-ui.constants'
import type {
  StorefrontDropDrawerContentProps,
  StorefrontDropDrawerItemProps,
  StorefrontDropDrawerProps,
} from '@/features/storefront/types/storefront-ui.types'

import type { ComponentProps } from 'react'

/**
 * Bottom sheet of the public store with a list of entries (the phone menu, the phone filters).
 *
 * It replaces the app's `DropDrawer`, an 875-line hybrid that is a dropdown on a wide screen and
 * a sheet on a narrow one, with submenus. The store only opens these from controls that are
 * hidden from 1024 px up, which is where that hybrid switches to a sheet, so this is only the
 * sheet. Tapping an entry closes it.
 */

function StorefrontDropDrawer({ shouldScaleBackground = false, ...props }: StorefrontDropDrawerProps) {
  return <DrawerPrimitive.Root shouldScaleBackground={shouldScaleBackground} {...props} />
}

const StorefrontDropDrawerTrigger = DrawerPrimitive.Trigger

function StorefrontDropDrawerContent({ className, title, children, ...props }: StorefrontDropDrawerContentProps) {
  return (
    <DrawerPrimitive.Portal>
      <DrawerPrimitive.Overlay className={STOREFRONT_OVERLAY_CLASSNAME} />
      <DrawerPrimitive.Content
        data-slot="storefront-drop-drawer-content"
        className={cn(
          'fixed inset-x-0 bottom-0 z-50 mt-24 flex max-h-[90vh] flex-col overflow-y-auto rounded-t-[10px] border outline-none',
          STOREFRONT_SURFACE_CLASSNAME,
          STOREFRONT_HAIRLINE_BORDER_CLASSNAME,
          className,
        )}
        {...(props as ComponentProps<typeof DrawerPrimitive.Content>)}
      >
        <div
          aria-hidden="true"
          className="mx-auto mt-4 h-2 w-24 shrink-0 rounded-full"
          style={{ backgroundColor: STOREFRONT_FIELD_BORDER_COLOR }}
        />
        {title && <DrawerPrimitive.Title className="sr-only">{title}</DrawerPrimitive.Title>}
        {children}
      </DrawerPrimitive.Content>
    </DrawerPrimitive.Portal>
  )
}

/** Visible title of the sheet (it is also what a screen reader reads as its name). */
function StorefrontDropDrawerLabel({ className, style, ...props }: ComponentProps<typeof DrawerPrimitive.Title>) {
  return (
    <div className="mb-1 border-b pb-2" style={STOREFRONT_BORDER_STYLE}>
      <DrawerPrimitive.Title
        data-slot="storefront-drop-drawer-label"
        className={cn('px-4 py-2 text-sm font-medium', className)}
        style={{ ...STOREFRONT_MUTED_TEXT_STYLE, ...style }}
        {...props}
      />
    </div>
  )
}

function StorefrontDropDrawerGroup({ className, ...props }: ComponentProps<'div'>) {
  return <div data-slot="storefront-drop-drawer-group" role="group" className={cn('my-1', className)} {...props} />
}

function StorefrontDropDrawerItem({
  asChild = false,
  variant = 'default',
  disabled = false,
  className,
  style,
  children,
  ...props
}: StorefrontDropDrawerItemProps) {
  const Component = asChild ? Slot : 'div'

  return (
    <DrawerPrimitive.Close asChild>
      <Component
        data-slot="storefront-drop-drawer-item"
        data-variant={variant}
        aria-disabled={disabled || undefined}
        className={cn(
          'flex cursor-pointer items-center gap-2 border-b px-4 py-4 transition-colors last:border-b-0',
          STOREFRONT_PRESS_FILL_CLASSNAME,
          variant === 'destructive' && 'text-destructive',
          disabled && 'pointer-events-none opacity-50',
          className,
        )}
        style={{ ...STOREFRONT_BORDER_STYLE, ...style }}
        {...props}
      >
        {children}
      </Component>
    </DrawerPrimitive.Close>
  )
}

export {
  StorefrontDropDrawer,
  StorefrontDropDrawerContent,
  StorefrontDropDrawerGroup,
  StorefrontDropDrawerItem,
  StorefrontDropDrawerLabel,
  StorefrontDropDrawerTrigger,
}
