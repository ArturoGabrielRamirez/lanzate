export interface ErrorStateProps {
    /** Defaults to a generic "could not load" message. */
    title?: React.ReactNode
    description?: React.ReactNode
    /** Show the "Retry" button, which re-fetches the current route. Defaults to true. */
    showRetry?: boolean
    /** Runs instead of refreshing the route, e.g. to retry a client-side request. */
    onRetry?: () => void
    size?: "compact" | "default"
    className?: string
}
