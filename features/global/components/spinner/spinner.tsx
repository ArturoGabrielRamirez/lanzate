import { Loader2 } from "lucide-react"

import { spinnerVariants } from "@/features/global/components/spinner/spinner-variants"
import type { SpinnerProps } from "@/features/global/types/spinner.types"
import { cn } from "@/features/shadcn/utils/cn"

function Spinner({ size, className, label }: SpinnerProps) {
    return (
        <Loader2
            data-slot="spinner"
            className={cn(spinnerVariants({ size }), className)}
            {...(label ? { role: "status", "aria-label": label } : { "aria-hidden": true })}
        />
    )
}

export { Spinner }
