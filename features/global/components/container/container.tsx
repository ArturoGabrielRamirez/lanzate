import { ContainerInner } from "@/features/global/components/container/container-inner"
import { ContainerOuter } from "@/features/global/components/container/container-outer"
import type { ContainerProps } from "@/features/global/types/container.types"

export function Container({ children, className, innerClassName, as }: ContainerProps) {
  return (
    <ContainerOuter as={as} className={className}>
      <ContainerInner className={innerClassName}>
        {children}
      </ContainerInner>
    </ContainerOuter>
  )
}
