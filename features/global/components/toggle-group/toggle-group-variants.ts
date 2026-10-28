import { cva } from "class-variance-authority"

export const toggleGroupVariants = cva(
    "inline-flex w-fit items-center gap-1 border border-border bg-muted p-1"
)

export const toggleGroupItemVariants = cva(
    "inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-none border font-mono font-semibold uppercase leading-none tracking-wider transition-colors select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 disabled:pointer-events-none disabled:opacity-50",
    {
        variants: {
            selected: {
                true: "border-primary bg-primary text-primary-foreground",
                false: "border-transparent text-muted-foreground hover:border-border hover:text-foreground",
            },
            size: {
                sm: "px-2.5 py-1.5 text-[10px]",
                md: "px-3.5 py-2 text-xs",
            },
        },
        defaultVariants: {
            selected: false,
            size: "md",
        },
    }
)
