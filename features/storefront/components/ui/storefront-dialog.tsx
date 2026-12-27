'use client'

import * as DialogPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { createContext, useContext, useMemo, type ComponentProps } from 'react'
import { Drawer as DrawerPrimitive } from 'vaul'

import { useIsMobile } from '@/features/global/hooks/use-mobile'
import { cn } from '@/features/shadcn/utils/cn'
import { StorefrontButton } from '@/features/storefront/components/ui/storefront-button'
import {
  STOREFRONT_BORDER_STYLE,
  STOREFRONT_FIELD_BORDER_COLOR,
  STOREFRONT_HAIRLINE_BORDER_CLASSNAME,
  STOREFRONT_MUTED_TEXT_COLOR,
  STOREFRONT_OVERLAY_CLASSNAME,
  STOREFRONT_RADIUS_CLASSNAME,
  STOREFRONT_SURFACE_CLASSNAME,
  STOREFRONT_TEXT_COLOR,
} from '@/features/storefront/constants/storefront-ui.constants'
import type {
  StorefrontDialogContentProps,
  StorefrontDialogProps,
  StorefrontDialogSize,
} from '@/features/storefront/types/storefront-ui.types'

/**
 * Dialogs of the public store.
 *
 * They are drawn with the store's `--sf-*` variables. A dialog opens in a portal on `<body>`,
 * outside the store's wrapper, so those variables reach it through the copy that
 * StorefrontThemeVars keeps on the document root.
 *
 * With `responsive="drawer-mobile"` the dialog becomes a bottom sheet (vaul) under 1024 px, like
 * the app's own Dialog. The parts switch on their own, so a caller writes the same tree for both.
 */

const DialogContext = createContext({ asDrawer: false })

const SIZE_CLASSNAMES: Record<StorefrontDialogSize, string> = {
  sm: 'max-w-sm',
  md: 'max-w-lg',
  lg: 'max-w-2xl',
  full: 'max-w-[calc(100vw-2rem)]',
}

function StorefrontDialog({ responsive = 'default', children, ...props }: StorefrontDialogProps) {
  const isMobile = useIsMobile()
  const asDrawer = responsive === 'drawer-mobile' && isMobile
  const value = useMemo(() => ({ asDrawer }), [asDrawer])

  return (
    <DialogContext.Provider value={value}>
      {asDrawer ? (
        <DrawerPrimitive.Root shouldScaleBackground={false} {...props}>
          {children}
        </DrawerPrimitive.Root>
      ) : (
        <DialogPrimitive.Root {...props}>{children}</DialogPrimitive.Root>
      )}
    </DialogContext.Provider>
  )
}

function StorefrontDialogTrigger(props: ComponentProps<typeof DialogPrimitive.Trigger>) {
  const { asDrawer } = useContext(DialogContext)
  const Trigger = asDrawer ? DrawerPrimitive.Trigger : DialogPrimitive.Trigger
  return <Trigger data-slot="storefront-dialog-trigger" {...props} />
}

function StorefrontDialogClose(props: ComponentProps<typeof DialogPrimitive.Close>) {
  const { asDrawer } = useContext(DialogContext)
  const Close = asDrawer ? DrawerPrimitive.Close : DialogPrimitive.Close
  return <Close data-slot="storefront-dialog-close" {...props} />
}

function StorefrontDialogContent({
  size = 'md',
  showClose = true,
  className,
  children,
  ...props
}: StorefrontDialogContentProps) {
  const { asDrawer } = useContext(DialogContext)
  const t = useTranslations('global.dialog')

  if (asDrawer) {
    return (
      <DrawerPrimitive.Portal>
        <DrawerPrimitive.Overlay className={STOREFRONT_OVERLAY_CLASSNAME} />
        <DrawerPrimitive.Content
          data-slot="storefront-dialog-content"
          className={cn(
            'fixed inset-x-0 bottom-0 z-50 mt-24 flex max-h-[90vh] flex-col rounded-t-[10px] border outline-none',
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
          {children}
        </DrawerPrimitive.Content>
      </DrawerPrimitive.Portal>
    )
  }

  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay
        className={cn(
          STOREFRONT_OVERLAY_CLASSNAME,
          'data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0',
        )}
      />
      <DialogPrimitive.Content
        data-slot="storefront-dialog-content"
        className={cn(
          'fixed top-1/2 left-1/2 z-50 grid w-full -translate-x-1/2 -translate-y-1/2 gap-4 border p-6 shadow-lg outline-none duration-200',
          'data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95',
          STOREFRONT_RADIUS_CLASSNAME,
          STOREFRONT_SURFACE_CLASSNAME,
          STOREFRONT_HAIRLINE_BORDER_CLASSNAME,
          SIZE_CLASSNAMES[size],
          className,
        )}
        {...(props as ComponentProps<typeof DialogPrimitive.Content>)}
      >
        {children}
        {showClose && (
          <DialogPrimitive.Close asChild>
            <StorefrontButton
              type="button"
              variant="ghost"
              size="icon-xs"
              className="absolute top-3 right-3"
              aria-label={t('close')}
            >
              <X className="size-4" />
            </StorefrontButton>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  )
}

function StorefrontDialogHeader({ className, style, ...props }: ComponentProps<'div'>) {
  const { asDrawer } = useContext(DialogContext)

  return (
    <div
      data-slot="storefront-dialog-header"
      className={cn('flex flex-col gap-2 text-left', asDrawer && 'border-b px-4 pt-2 pb-4', className)}
      style={asDrawer ? { ...STOREFRONT_BORDER_STYLE, ...style } : style}
      {...props}
    />
  )
}

/** What goes between the header and the footer: it gives a bottom sheet the side padding it lacks. */
function StorefrontDialogBody({ className, ...props }: ComponentProps<'div'>) {
  const { asDrawer } = useContext(DialogContext)

  if (!asDrawer) {
    return <div data-slot="storefront-dialog-body" className={cn('contents', className)} {...props} />
  }
  return (
    <div
      data-slot="storefront-dialog-body"
      className={cn('flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pb-4', className)}
      {...props}
    />
  )
}

function StorefrontDialogFooter({ className, ...props }: ComponentProps<'div'>) {
  const { asDrawer } = useContext(DialogContext)

  return (
    <div
      data-slot="storefront-dialog-footer"
      className={cn('flex flex-col-reverse gap-2 sm:flex-row sm:justify-end', asDrawer && 'mt-auto px-4 py-4', className)}
      {...props}
    />
  )
}

function StorefrontDialogTitle({ className, style, ...props }: ComponentProps<typeof DialogPrimitive.Title>) {
  const { asDrawer } = useContext(DialogContext)
  const Title = asDrawer ? DrawerPrimitive.Title : DialogPrimitive.Title

  return (
    <Title
      data-slot="storefront-dialog-title"
      className={cn('text-lg leading-none font-semibold', className)}
      style={{ color: STOREFRONT_TEXT_COLOR, ...style }}
      {...props}
    />
  )
}

function StorefrontDialogDescription({ className, style, ...props }: ComponentProps<typeof DialogPrimitive.Description>) {
  const { asDrawer } = useContext(DialogContext)
  const Description = asDrawer ? DrawerPrimitive.Description : DialogPrimitive.Description

  return (
    <Description
      data-slot="storefront-dialog-description"
      className={cn('text-sm', className)}
      style={{ color: STOREFRONT_MUTED_TEXT_COLOR, ...style }}
      {...props}
    />
  )
}

export {
  StorefrontDialog,
  StorefrontDialogBody,
  StorefrontDialogClose,
  StorefrontDialogContent,
  StorefrontDialogDescription,
  StorefrontDialogFooter,
  StorefrontDialogHeader,
  StorefrontDialogTitle,
  StorefrontDialogTrigger,
}
