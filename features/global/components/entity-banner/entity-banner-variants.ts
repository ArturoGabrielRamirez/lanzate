import { cva } from "class-variance-authority"

export const entityBannerWrapperVariants = cva("relative w-full", {
    variants: {
        size: {
            base: "",
            lg: "",
        },
        avatarPosition: {
            inside: "",
            "overlap-bottom": "",
        },
    },
    compoundVariants: [
        {
            size: "base",
            avatarPosition: "overlap-bottom",
            className: "md:pb-12",
        },
        {
            size: "lg",
            avatarPosition: "overlap-bottom",
            className: "md:pb-12",
        },
    ],
    defaultVariants: {
        size: "base",
        avatarPosition: "inside",
    },
})

export const entityBannerShellVariants = cva(
    "relative flex flex-col justify-end overflow-visible rounded-2xl border-b border-border",
    {
        variants: {
            size: {
                base: "",
                lg: "",
            },
            compact: {
                true: "",
                false: "",
            },
        },
        defaultVariants: {
            size: "base",
            compact: false,
        },
    }
)

/**
 * The shell's old padding, moved to the innermost (innerClassName) div so the
 * border/vertical rules drawn there enclose the full padded box instead of
 * sitting inset from it.
 */
export const entityBannerPaddingVariants = cva(
    "transition-[padding] duration-200 ease-out",
    {
        variants: {
            size: {
                base: "px-4 pb-4 pt-4 sm:px-6 sm:pb-4 sm:pt-4",
                lg: "px-5 pb-5 pt-5 sm:px-7 sm:pb-5 sm:pt-5",
            },
            compact: {
                true: "",
                false: "",
            },
        },
        compoundVariants: [
            {
                size: "base",
                compact: true,
                className: "px-4 pb-2 pt-2 sm:px-5 sm:pb-3 sm:pt-3",
            },
            {
                size: "lg",
                compact: true,
                className: "px-4 pb-3 pt-3 sm:px-6 sm:pb-3 sm:pt-3",
            },
        ],
        defaultVariants: {
            size: "base",
            compact: false,
        },
    }
)

export const entityBannerContentVariants = cva("min-w-0 flex-1", {
    variants: {
        size: {
            base: "space-y-0",
            lg: "space-y-0",
        },
    },
    defaultVariants: {
        size: "base",
    },
})

export const entityBannerActionsVariants = cva(
    "flex shrink-0 flex-wrap items-center gap-2 md:w-auto md:justify-end"
)
