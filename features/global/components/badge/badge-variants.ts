import { cva } from "class-variance-authority";

export const badgeVariants = cva(
    "inline-flex items-center justify-center font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 select-none",
    {
        variants: {
            variant: {
                default: "border-transparent bg-primary text-primary-foreground hover:bg-primary/80",
                secondary: "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80",
                destructive: "border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/80",
                outline: "text-primary border border-primary hover:bg-primary/10",
                success: "bg-green-500/10 text-green-600 dark:text-green-400 border border-green-500/20",
                info: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border border-blue-500/20",
                warning: "bg-yellow-500/10 text-yellow-600 dark:text-yellow-400 border border-yellow-500/20",
                muted: "bg-muted text-muted-foreground border border-border",
                danger: "bg-destructive/10 text-destructive border border-destructive/20",
            },
            size: {
                sm: "px-1.5 py-0.5 text-xs",
                md: "px-2.5 py-0.5 text-xs",
                lg: "px-3 py-1 text-sm",
            },
            shape: {
                rectangle: "rounded-full",
                circle: "aspect-square shrink-0 rounded-full p-0 flex items-center justify-center",
            },
        },
        compoundVariants: [
            { shape: "circle", size: "sm", className: "h-5 w-5" },
            { shape: "circle", size: "md", className: "h-6 w-6" },
            { shape: "circle", size: "lg", className: "h-7 w-7" },
        ],
        defaultVariants: {
            variant: "default",
            size: "md",
            shape: "rectangle",
        },
    }
)