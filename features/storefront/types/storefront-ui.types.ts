import type { Checkbox } from '@/features/shadcn/components/ui/checkbox'
import type { Label } from '@/features/shadcn/components/ui/label'
import type { SelectContent, SelectItem, SelectTrigger } from '@/features/shadcn/components/ui/select'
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

export type StorefrontButtonVariant = 'default' | 'outline' | 'ghost' | 'link' | 'bare'

export type StorefrontButtonSize = 'default' | 'sm' | 'lg' | 'icon' | 'icon-sm' | 'icon-xs' | 'none'

export interface StorefrontButtonProps extends ComponentProps<'button'> {
  /**
   * `default` is the store's primary color; `outline` and `ghost` follow its text color; `link`
   * is underlined secondary text; `bare` paints nothing (swatches, chips) and only keeps the
   * focus ring and the pressed effect.
   */
  variant?: StorefrontButtonVariant
  /** `link` and `bare` default to `none` (no height or padding); the rest default to `default`. */
  size?: StorefrontButtonSize
  /** Render the child (a link, for example) with the button's look instead of a `<button>`. */
  asChild?: boolean
  /** Shows a spinner in place of `startIcon` and disables the button. Ignored with `asChild`. */
  isLoading?: boolean
  startIcon?: ReactNode
  endIcon?: ReactNode
}

export type StorefrontLinkVariant = 'text' | 'nav' | 'plain'

export interface StorefrontLinkProps extends Omit<ComponentProps<'a'>, 'href'> {
  href: string
  /**
   * `text`: inline link underlined on hover. `nav`: a menu entry with a soft fill on hover.
   * `plain`: only the link, no style (the caller lays it out).
   */
  variant?: StorefrontLinkVariant
  /** Secondary color for a `text` link. */
  muted?: boolean
  /** A plain `<a>` (other host, already locale-prefixed) instead of the locale-aware `Link`. */
  external?: boolean
}

export interface StorefrontListProps extends HTMLAttributes<HTMLUListElement | HTMLOListElement> {
  /** Numbered (`ol`) instead of bulleted (`ul`). */
  ordered?: boolean
  /** Secondary text color. */
  muted?: boolean
  /** No markers and no indent. */
  plain?: boolean
}

export type StorefrontLabelProps = ComponentProps<typeof Label>

export type StorefrontCheckboxProps = ComponentProps<typeof Checkbox>

export type StorefrontSelectTriggerProps = ComponentProps<typeof SelectTrigger>

export type StorefrontSelectContentProps = ComponentProps<typeof SelectContent>

export type StorefrontSelectItemProps = ComponentProps<typeof SelectItem>

export interface StorefrontMarkdownProps {
  /** Markdown source, usually a store's published legal document. */
  content: string
}
