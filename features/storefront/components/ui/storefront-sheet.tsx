'use client'

import * as DialogPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import { useTranslations } from 'next-intl'


import { cn } from '@/features/shadcn/utils/cn'
import { StorefrontButton } from '@/features/storefront/components/ui/storefront-button'
import {
  STOREFRONT_BORDER_STYLE,
  STOREFRONT_HAIRLINE_BORDER_CLASSNAME,
  STOREFRONT_MUTED_TEXT_COLOR,
  STOREFRONT_OVERLAY_CLASSNAME,
  STOREFRONT_SURFACE_CLASSNAME,
  STOREFRONT_TEXT_COLOR,
} from '@/features/storefront/constants/storefront-ui.constants'
import type { StorefrontSheetContentProps, StorefrontSheetSide } from '@/features/storefront/types/storefront-ui.types'

import type { ComponentProps } from 'react'

/**
 * Side panel of the public store (the cart). Drawn with the store's `--sf-*` variables, which
 * reach its portal through the copy StorefrontThemeVars keeps on the document root.
 */

const SIDE_CLASSNAMES: Record<StorefrontSheetSide, string> = {
  top: 'inset-x-0 top-0 border-b data-[state=closed]:slide-out-to-top data-[state=open]:slide-in-from-top',
  right:
    'inset-y-0 right-0 h-full w-3/4 border-l data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right sm:max-w-sm',
  bottom: 'inset-x-0 bottom-0 border-t data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom',
  left: 'inset-y-0 left-0 h-full w-3/4 border-r data-[state=closed]:slide-out-to-left data-[state=open]:slide-in-from-left sm:max-w-sm',
}

const StorefrontSheet = DialogPrimitive.Root
const StorefrontSheetTrigger = DialogPrimitive.Trigger
const StorefrontSheetClose = DialogPrimitive.Close

function StorefrontSheetContent({
  side = 'right',
  showClose = true,
  className,
  children,
  ...props
}: StorefrontSheetContentProps) {
  const t = useTranslations('global.dialog')

  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay
        className={cn(
          STOREFRONT_OVERLAY_CLASSNAME,
          'data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0',
        )}
      />
      <DialogPrimitive.Content
        data-slot="storefront-sheet-content"
        className={cn(
          'fixed z-50 flex flex-col gap-4 shadow-lg outline-none transition ease-in-out data-[state=closed]:animate-out data-[state=closed]:duration-300 data-[state=open]:animate-in data-[state=open]:duration-500',
          STOREFRONT_SURFACE_CLASSNAME,
          STOREFRONT_HAIRLINE_BORDER_CLASSNAME,
          SIDE_CLASSNAMES[side],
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
              className="absolute top-4 right-4"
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

function StorefrontSheetHeader({ className, style, ...props }: ComponentProps<'div'>) {
  return (
    <div
      data-slot="storefront-sheet-header"
      className={cn('flex flex-col gap-1.5 p-4', className)}
      style={{ ...STOREFRONT_BORDER_STYLE, ...style }}
      {...props}
    />
  )
}

function StorefrontSheetTitle({ className, style, ...props }: ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="storefront-sheet-title"
      className={cn('font-semibold', className)}
      style={{ color: STOREFRONT_TEXT_COLOR, ...style }}
      {...props}
    />
  )
}

function StorefrontSheetDescription({ className, style, ...props }: ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="storefront-sheet-description"
      className={cn('text-sm', className)}
      style={{ color: STOREFRONT_MUTED_TEXT_COLOR, ...style }}
      {...props}
    />
  )
}

export {
  StorefrontSheet,
  StorefrontSheetClose,
  StorefrontSheetContent,
  StorefrontSheetDescription,
  StorefrontSheetHeader,
  StorefrontSheetTitle,
  StorefrontSheetTrigger,
}
