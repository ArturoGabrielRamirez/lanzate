"use client"

import { useTranslations } from "next-intl"
import { useEffect } from "react"

import { ErrorState } from "@/features/global/components/error-state/error-state"
import type { RouteErrorProps } from "@/features/global/types/route-error.types"

/**
 * Body of every `error.tsx`: logs the error and shows the global ErrorState with a retry
 * that re-renders the failed route segment. The digest (a short id Next adds to server
 * errors) is shown so a report can be matched with the server log.
 */
function RouteError({ error, retry }: RouteErrorProps) {
    const t = useTranslations("global.routeError")

    useEffect(() => {
        console.error("[route error]", error)
    }, [error])

    return (
        <div className="flex w-full flex-1 flex-col p-4">
            <ErrorState
                title={t("title")}
                description={error.digest ? t("digest", { digest: error.digest }) : t("description")}
                onRetry={retry}
            />
        </div>
    )
}

export { RouteError }
