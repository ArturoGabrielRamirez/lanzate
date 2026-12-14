import { cva } from "class-variance-authority";

import { FIELD_RADIUS_CLASSNAME } from "@/features/global/constants/form-field.constants";

export const badgeVariants = cva(
    "inline-flex items-center justify-center gap-1.5 whitespace-nowrap border font-mono font-semibold uppercase leading-none tracking-wider transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 select-none",
    {
        variants: {
            variant: {
                default: "border-transparent bg-primary text-primary-foreground hover:bg-primary/80",
                secondary: "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80",
                destructive: "border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/80",
                outline: "text-primary border-primary hover:bg-primary/10",
                success: "bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/40",
                danger: "bg-destructive/10 text-destructive border-destructive/40",
                warning: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/40",
                info: "bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/40",
                primary: "bg-primary/10 text-primary border-primary/40",
                violet: "bg-violet-500/10 text-violet-700 dark:text-violet-400 border-violet-500/40",
                teal: "bg-teal-500/10 text-teal-700 dark:text-teal-400 border-teal-500/40",
                muted: "bg-muted text-muted-foreground border-border",
            },
            size: {
                // `leading-none` goes after the text size: twMerge drops an earlier leading-* when a text-* follows it,
                // and the badge then took the line height of whatever contained it (so its height changed from page to page)
                sm: "px-1.5 py-1 text-[10px] leading-none",
                md: "px-2.5 py-1.5 text-xs leading-none",
                lg: "px-3 py-2 text-sm leading-none",
                /** Height of the filter-row controls (36px, like Button `field`); takes the field radius below. */
                field: "h-9 px-3 text-xs leading-none",
                /** Height of a default Button (32px), to sit in a row of them (the POS bar). */
                control: "h-8 px-2.5 text-xs leading-none",
            },
            shape: {
                rectangle: "rounded-none",
                circle: "aspect-square shrink-0 rounded-full p-0 flex items-center justify-center",
            },
        },
        compoundVariants: [
            { shape: "circle", size: "sm", className: "h-5 w-5" },
            { shape: "circle", size: "md", className: "h-6 w-6" },
            { shape: "circle", size: "lg", className: "h-7 w-7" },
            { shape: "rectangle", size: "field", className: FIELD_RADIUS_CLASSNAME },
        ],
        defaultVariants: {
            variant: "default",
            size: "md",
            shape: "rectangle",
        },
    }
)
