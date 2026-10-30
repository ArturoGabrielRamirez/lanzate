"use client"

import { SearchX } from "lucide-react"
import { useTranslations } from "next-intl"

import { Button } from "@/features/global/components/button/button"
import { EmptyState } from "@/features/global/components/empty-state/empty-state"
import { Link } from "@/i18n/navigation"

/** The "this page does not exist" screen shared by every `not-found.tsx`. */
function NotFoundState() {
    const t = useTranslations("global.notFoundState")

    return (
        <div className="flex w-full flex-1 flex-col p-4">
            <EmptyState
                icon={<SearchX className="h-4 w-4" />}
                title={t("title")}
                description={t("description")}
                action={
                    <Button asChild variant="outline" size="sm">
                        <Link href="/">{t("backHome")}</Link>
                    </Button>
                }
            />
        </div>
    )
}

export { NotFoundState }
