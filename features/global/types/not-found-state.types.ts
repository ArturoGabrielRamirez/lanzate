import type { Link } from "@/i18n/navigation"

import type { ComponentProps } from "react"


export interface NotFoundStateProps {
    /** Where the button goes. Defaults to the public home. */
    homeHref?: ComponentProps<typeof Link>["href"]
    /** Key of the button label under `global.notFoundState`. */
    homeLabelKey?: "backHome" | "backToDashboard" | "backToStore"
}
