import type { ContainerOuterProps } from "@/features/global/types/container.types"
import { cn } from "@/features/shadcn/utils/cn"

export function ContainerOuter({ children, className, as: Component = "div" }: ContainerOuterProps) {
  return (
    <Component className={cn("px-4", className)}>
      {children}
    </Component>
  )
}
