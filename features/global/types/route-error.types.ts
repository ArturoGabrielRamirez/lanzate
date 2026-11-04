export interface RouteErrorProps {
    error: Error & { digest?: string }
    /** Next.js re-fetches and re-renders the failed segment. */
    retry: () => void
}
