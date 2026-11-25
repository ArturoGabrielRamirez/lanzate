import { cva } from "class-variance-authority"

import { FIELD_HEIGHT_CLASSNAME, FIELD_RADIUS_CLASSNAME } from "@/features/global/constants/form-field.constants"

export const toggleGroupVariants = cva(
    "inline-flex w-fit items-center gap-1 border border-border bg-muted p-1",
    {
        variants: {
            size: {
                sm: "",
                md: "",
                // Same height and corner radius as the other controls of a filter row (search box,
                // selects, buttons); the other sizes keep the square industrial tray
                field: [FIELD_HEIGHT_CLASSNAME, FIELD_RADIUS_CLASSNAME],
            },
            // The tray takes the whole width of its container ("mobile": only below md, like
            // `hideTextOnMobile` of Button); the options share it, see toggleGroupItemVariants
            fullWidth: {
                none: "",
                always: "w-full",
                mobile: "max-md:w-full",
            },
        },
        defaultVariants: {
            size: "md",
            fullWidth: "none",
        },
    }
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
                // Fills the tray's fixed height instead of setting it with vertical padding; small
                // text like `sm`, to sit next to the filter row's search box. A smaller radius than
                // the tray's, so the selected option follows its rounded corners
                field: "h-full rounded-xs px-3.5 text-[10px]",
            },
            // Options grow from their content (flex-auto), so a short word ("Todos") does not take
            // as much as a long one; min-w-0 lets the label (not the count) truncate when it
            // still does not fit. Less side padding on mobile so more fits before truncating
            fullWidth: {
                none: "",
                always: "min-w-0 flex-auto",
                mobile: "max-md:min-w-0 max-md:flex-auto max-md:px-2",
            },
        },
        defaultVariants: {
            selected: false,
            size: "md",
            fullWidth: "none",
        },
    }
)
