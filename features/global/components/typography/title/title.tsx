import * as React from "react"

import { Typography } from "@/features/global/components/typography/typography/typography"
import { type TitleProps } from "@/features/global/types/title.types"
import { type TypographyVariant } from "@/features/global/types/typography"

const Title = React.forwardRef<HTMLElement, TitleProps>(
    ({ size = "md", ...props }, ref) => {
        const variantMap: Record<string, TypographyVariant> = {
            display: "display",
            lg: "h2",
            md: "h3",
            sm: "h4",
            xs: "h5",
        }

        return (
            <Typography
                ref={ref}
                variant={variantMap[size]}
                weight="semibold"
                // The display size is always the page's h1
                {...(size === "display" ? { as: "h1" } : {})}
                {...props}
            />
        )
    }
)
Title.displayName = "Title"

export { Title }
