import { renderElement } from "@ui-sdk/react/primitive"

import { cn } from "@/features/global/components/floating-toolbar/lib/cn"
import type { TextProps } from "@/features/global/components/floating-toolbar/primitives/text/text.types"
import { textVariants } from "@/features/global/components/floating-toolbar/primitives/text/text.variants"

export function Text({ size, color, variant, weight, font, leading, className, render, ...props }: TextProps) {
  return renderElement(
    "p",
    {
      ...props,
      "data-slot": "text",
      "data-size": size,
      "data-color": color,
      "data-variant": variant,
      className: cn(textVariants({ size, color, variant, weight, font, leading, className })),
    },
    render
  )
}
