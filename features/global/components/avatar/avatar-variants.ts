import { cva } from "class-variance-authority"

export const avatarContentVariants = cva(
    "relative z-20 flex h-full w-full items-center justify-center overflow-hidden font-medium uppercase select-none",
    {
        variants: {
            variant: {
                default:     "bg-background text-muted-foreground",
                primary:     "bg-primary/10 text-primary",
                muted:       "bg-muted text-muted-foreground",
                warning:     "bg-amber-500/10 text-amber-600 dark:text-amber-400",
                info:        "bg-blue-500/10 text-blue-600 dark:text-blue-400",
                success:     "bg-green-500/10 text-green-600 dark:text-green-400",
                destructive: "bg-destructive/10 text-destructive",
            },
            shape: {
                circle: "rounded-full",
                // Same 4px as the form fields and buttons (see baseSurfaceSizeVariants "control")
                square: "rounded-[4px]",
            },
        },
        defaultVariants: {
            variant: "default",
            shape: "circle",
        },
    }
)

export const avatarVariants = cva(
    "relative inline-flex shrink-0 transition-all leading-[0]",
    {
        variants: {
            size: {
                // xs: inside a 32px control (the store in the POS bar)
                xs: "h-6 w-6 min-h-6 min-w-6",
                sm: "h-8 w-8 min-h-8 min-w-8",
                md: "h-12 w-12 min-h-12 min-w-12",
                lg: "h-20 w-20 min-h-20 min-w-20",
                xl: "h-32 w-32 min-h-32 min-w-32",
            },
            shape: {
                circle: "rounded-full",
                square: "rounded-[4px]",
            },
            status: {
                none: "",
                success: "",
                error: "",
                custom: "",
            },
        },
        defaultVariants: {
            size: "md",
            shape: "circle",
            status: "none",
        },
    }
)
