import * as React from "react"

import { Typography } from "@/features/global/components/typography/typography/typography"
import { type TextProps, type TextSize } from "@/features/global/types/text.types"
import { type TypographyVariant } from "@/features/global/types/typography"


const Text = React.forwardRef<HTMLElement, TextProps>(
    // Unlike Typography, Text keeps the weight and alignment of its parent unless told otherwise
    ({ size = "base", weight = "inherit", align = "inherit", ...props }, ref) => {
        const variantMap: Record<TextSize, TypographyVariant> = {
            lg: "large",
            base: "p",
            sm: "small",
            xs: "muted",
            caption: "caption",
            "2xs": "2xs",
            eyebrow: "eyebrow",
            "eyebrow-sm": "eyebrow-sm",
            inherit: "inherit",
        }

        return (
            <Typography
                ref={ref}
                variant={variantMap[size]}
                weight={weight}
                align={align}
                {...props}
            />
        )
    }
)
Text.displayName = "Text"

export { Text }
