"use client"

import { SearchX } from "lucide-react"
import { useTranslations } from "next-intl"

import { Button } from "@/features/global/components/button/button"
import { EmptyState } from "@/features/global/components/empty-state/empty-state"
import type { NotFoundStateProps } from "@/features/global/types/not-found-state.types"
import { Link } from "@/i18n/navigation"

/**
 * The "this page does not exist" screen shared by every `not-found.tsx`.
 * Inside the private area it points to the dashboard, not to the public landing.
 */
function NotFoundState({ homeHref = "/", homeLabelKey = "backHome", title, description }: NotFoundStateProps) {
    const t = useTranslations("global.notFoundState")

    return (
        <div className="flex w-full flex-1 flex-col p-4">
            <EmptyState
                icon={<SearchX className="h-4 w-4" />}
                title={title ?? t("title")}
                description={description ?? t("description")}
                action={
                    <Button asChild variant="outline" size="sm">
                        <Link href={homeHref}>{t(homeLabelKey)}</Link>
                    </Button>
                }
            />
        </div>
    )
}

export { NotFoundState }
