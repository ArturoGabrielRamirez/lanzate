import { cn } from '@/features/shadcn/utils/cn'
import type { StorefrontContainerProps } from '@/features/storefront/types/storefront-ui.types'

/** Side padding plus a centered, width-limited inner box. Paints nothing, so it takes no theme. */
export function StorefrontContainer({
  children,
  className,
  innerClassName,
  as: Component = 'div',
}: StorefrontContainerProps) {
  return (
    <Component data-slot="storefront-container" className={cn('px-4', className)}>
      <div className={cn('container mx-auto', innerClassName)}>{children}</div>
    </Component>
  )
}
