import type { Separator } from '@/features/shadcn/components/ui/separator'

import type { ComponentProps, ElementType, HTMLAttributes, ReactNode } from 'react'


export type StorefrontTextSize = 'lg' | 'base' | 'sm' | 'xs' | '2xs'

export interface StorefrontTextProps extends HTMLAttributes<HTMLElement> {
  size?: StorefrontTextSize
  /** Secondary text: the store's text color at reduced strength. */
  muted?: boolean
  /** Element to render (default `p`). */
  as?: ElementType
}

export type StorefrontTitleSize = 'lg' | 'md' | 'sm' | 'xs'

export interface StorefrontTitleProps extends HTMLAttributes<HTMLHeadingElement> {
  size?: StorefrontTitleSize
  /** Heading level to render; by default it follows `size` (lg h2, md h3, sm h4, xs h5). */
  as?: ElementType
}

export interface StorefrontContainerProps {
  children: ReactNode
  className?: string
  innerClassName?: string
  as?: ElementType
}

export type StorefrontCardProps = ComponentProps<'div'>

export type StorefrontBadgeVariant = 'default' | 'secondary' | 'outline' | 'destructive' | 'success'

export type StorefrontBadgeSize = 'sm' | 'md'

export interface StorefrontBadgeProps extends ComponentProps<'span'> {
  variant?: StorefrontBadgeVariant
  size?: StorefrontBadgeSize
}

export type StorefrontSeparatorProps = ComponentProps<typeof Separator>

export type StorefrontSkeletonProps = ComponentProps<'div'>
