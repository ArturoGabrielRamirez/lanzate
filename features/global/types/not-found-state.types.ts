export interface NotFoundStateProps {
    /** Where the button goes. Defaults to the public home. */
    homeHref?: "/" | "/dashboard"
    /** Key of the button label under `global.notFoundState`. */
    homeLabelKey?: "backHome" | "backToDashboard"
}
