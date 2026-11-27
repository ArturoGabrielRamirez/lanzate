
import { Slot } from "@radix-ui/react-slot"
import { cva } from "class-variance-authority"
import * as React from "react"

import { type TypographyProps } from "@/features/global/types/typography"
import { cn } from "@/features/shadcn/utils/cn"

const typographyVariants = cva("text-foreground", {
    variants: {
        variant: {
            h1: "scroll-m-20 text-4xl font-extrabold tracking-tight lg:text-5xl",
            h2: "scroll-m-20 border-b pb-2 text-3xl font-semibold tracking-tight first:mt-0 mb-1",
            h3: "scroll-m-20 text-2xl font-semibold tracking-tight",
            h4: "scroll-m-20 text-xl font-semibold tracking-tight",
            h5: "scroll-m-20 text-lg font-semibold tracking-tight",
            display: "scroll-m-20 text-balance text-3xl font-semibold tracking-tight md:text-4xl",
            p: "leading-7 [&:not(:first-child)]:mt-6",
            blockquote: "mt-6 border-l-2 pl-6 italic",
            code: "relative rounded bg-muted px-[0.3rem] py-[0.2rem] font-mono text-sm font-semibold",
            lead: "text-xl text-muted-foreground",
            large: "text-lg font-semibold",
            small: "text-sm font-medium leading-none",
            muted: "text-sm text-muted-foreground",
            caption: "text-xs text-muted-foreground",
            // No classes at all: the size, line height and margin are the parent's (a bare <p>)
            inherit: "",
            "2xs": "text-2xs text-muted-foreground",
            eyebrow: "font-mono text-2xs uppercase tracking-wide text-muted-foreground",
            "eyebrow-sm": "font-mono text-3xs uppercase tracking-wide text-muted-foreground",
        },
        // `inherit` adds no class: the text keeps the weight / alignment of its parent (and the weight the variant sets)
        weight: {
            light: "font-light",
            normal: "font-normal",
            medium: "font-medium",
            semibold: "font-semibold",
            bold: "font-bold",
            inherit: "",
        },
        align: {
            left: "text-left",
            center: "text-center",
            right: "text-right",
            justify: "text-justify",
            inherit: "",
        },
        // The groups below come after `variant`, so they beat the color / line height / margin it sets
        tone: {
            default: "",
            inherit: "text-inherit",
            foreground: "text-foreground",
            muted: "text-muted-foreground",
            primary: "text-primary",
            destructive: "text-destructive",
            success: "text-success-text",
            warning: "text-warning-text",
            info: "text-info-text",
        },
        leading: {
            snug: "leading-snug",
            relaxed: "leading-relaxed",
        },
        mono: {
            true: "font-mono",
            false: "",
        },
        // Equal-width digits, so amounts and counters line up (a monospaced font already has them: no need with `mono`)
        tabular: {
            true: "tabular-nums",
            false: "",
        },
        truncate: {
            true: "truncate",
            false: "",
        },
        clamp: {
            1: "line-clamp-1",
            2: "line-clamp-2",
            3: "line-clamp-3",
            4: "line-clamp-4",
        },
        // The `p` variant puts 24 px above every paragraph that is not the first child; `flush` removes it
        flush: {
            true: "[&:not(:first-child)]:mt-0",
            false: "",
        },
    },
    defaultVariants: {
        variant: "p",
        weight: "normal",
        align: "left",
    },
})

const Typography = React.forwardRef<HTMLElement, TypographyProps>(
    ({ className, variant, weight, align, tone, leading, mono, tabular, truncate, clamp, flush, asChild = false, as, ...props }, ref) => {
        const Comp = asChild
            ? Slot
            : (as ||
                (variant && ["h1", "h2", "h3", "h4", "h5", "p", "blockquote", "code"].includes(variant)
                    ? variant
                    : "p")) as React.ElementType

        return (
            <Comp
                className={cn(typographyVariants({ variant, weight, align, tone, leading, mono, tabular, truncate, clamp, flush, className }))}
                ref={ref}
                {...props}
            />
        )
    }
)
Typography.displayName = "Typography"

export { Typography, typographyVariants }
