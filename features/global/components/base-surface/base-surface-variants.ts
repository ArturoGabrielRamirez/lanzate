import { cva } from "class-variance-authority"

import { RAISED_SURFACE_CLASSNAME } from "@/features/global/components/industrial-card/industrial-card-variants"

export const baseSurfaceVariants = cva("relative transition-colors", {
    variants: {
        variant: {
            default:
                "bg-card border border-border shadow-sm",
            muted:
                "bg-muted border border-transparent",
            secondary:
                "bg-secondary border border-transparent",
            outline:
                "bg-transparent border border-border",
            ghost:
                "bg-primary/5 border border-transparent shadow-none dark:bg-transparent",
            // Like ghost without the light-mode tint: the surface under it shows through (white in a dialog)
            plain:
                "bg-transparent border border-transparent shadow-none",
            destructive:
                "bg-destructive/15 border border-destructive/30 backdrop-blur-sm",
            primary:
                "bg-primary/10 border border-primary/20",
            warning:
                "bg-yellow-500/10 border border-yellow-500/20",
            info:
                "bg-blue-500/10 border border-blue-500/20",
            success:
                "bg-green-500/10 border border-green-500/20",
            // The detail-page card surface (see IndustrialCard tone="raised"): tinted in light, bg-card in dark
            raised: `border ${RAISED_SURFACE_CLASSNAME} shadow-sm`,
            glow:
                "bg-card border border-primary/30 shadow-sm ring-2 ring-primary/25 shadow-[0_0_0_1px_color-mix(in_oklch,var(--color-primary)_15%,transparent),0_0_24px_4px_color-mix(in_oklch,var(--color-primary)_10%,transparent),0_4px_16px_-2px_color-mix(in_oklch,var(--color-primary)_8%,transparent)]",
        },
        hover: {
            none: "",
            default:
                "hover:bg-accent hover:border-border/80 transition-colors",
            muted:
                "hover:bg-muted transition-colors",
            primary:
                "hover:bg-primary/10 hover:border-primary/30 transition-colors backdrop-blur-xs hover:text-primary! group-hover:text-primary!",
        },
    },
    defaultVariants: {
        variant: "default",
        hover: "none",
    },
})

export const baseSurfaceSizeVariants = cva("", {
    variants: {
        padding: {
            none: "p-0",
            sm: "p-2",
            md: "p-4",
            lg: "p-6",
        },
        rounded: {
            none: "rounded-none",
            // Same 4px as the form fields and buttons (FIELD_RADIUS_CLASSNAME), for compact
            // surfaces that sit next to them: notices, strips.
            control: "rounded-[4px]",
            sm: "rounded-md",
            md: "rounded-lg",
            lg: "rounded-xl",
            xl: "rounded-2xl",
        },
    },
    defaultVariants: {
        padding: "md",
        rounded: "lg",
    },
})
