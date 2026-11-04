import { cva } from "class-variance-authority"

export const spinnerVariants = cva("shrink-0 animate-spin", {
    variants: {
        size: {
            xs: "size-3",
            sm: "size-4",
            md: "size-5",
            lg: "size-8",
            xl: "size-10",
        },
    },
    defaultVariants: { size: "sm" },
})
