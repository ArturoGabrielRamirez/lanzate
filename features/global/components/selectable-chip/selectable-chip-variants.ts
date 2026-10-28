import { cva } from "class-variance-authority"

export const selectableChipVariants = cva(
    "inline-flex cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-none border font-mono font-semibold uppercase leading-none tracking-wider transition-colors select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
    {
        variants: {
            selected: {
                true: "border-primary bg-primary/10 text-primary",
                false: "border-border bg-transparent text-muted-foreground hover:bg-muted hover:text-foreground",
            },
            tone: {
                default: "",
                warning: "",
            },
            size: {
                sm: "px-1.5 py-1 text-[10px]",
                md: "px-2.5 py-1.5 text-xs",
                lg: "px-3 py-2 text-sm",
            },
        },
        compoundVariants: [
            {
                selected: true,
                tone: "warning",
                className: "border-yellow-500/50 bg-yellow-500/20 text-yellow-700 dark:text-yellow-400",
            },
        ],
        defaultVariants: {
            selected: false,
            tone: "default",
            size: "md",
        },
    }
)
