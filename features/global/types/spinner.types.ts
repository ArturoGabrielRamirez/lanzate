import { type VariantProps } from "class-variance-authority"

import { type spinnerVariants } from "@/features/global/components/spinner/spinner-variants"

export interface SpinnerProps extends VariantProps<typeof spinnerVariants> {
    className?: string
    /** Accessible name. When set the spinner is announced as a status; leave it out when it sits next to visible text or inside a button. */
    label?: string
}
