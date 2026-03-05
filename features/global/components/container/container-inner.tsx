import type { ContainerInnerProps } from "@/features/global/types/container.types"
import { cn } from "@/features/shadcn/utils/cn"

export function ContainerInner({ children, className, as: Component = "div" }: ContainerInnerProps) {
  return (
    <Component className={cn("container mx-auto", className)}>
      {children}
    </Component>
  )
}
