"use client"

import { PageHeader } from "@/features/dashboard/components/page-header"
import { StoreCardLogo } from "@/features/stores/components"
import { type StoreHeaderClientProps } from "@/features/stores/types"
import { usePathname } from "@/i18n/naviation"

function StoreHeaderClient({ store }: StoreHeaderClientProps) {

    const pathname = usePathname()
    const lastPart = pathname.split("/")
    const hasLinkAfterSlug = lastPart.length > 3

    const breadcrumbs = [
        { label: "Tiendas", href: "/stores" },
        { label: store.name, href: `/stores/${store.slug}` },
    ]

    if (hasLinkAfterSlug) {
        breadcrumbs.push({ label: lastPart[lastPart.length - 1], href: pathname })
    }

    return (
        <PageHeader
            title={store.name}
            breadcrumbs={breadcrumbs}
            media={<StoreCardLogo logo={store.logo || ""} name={store.name} className="!size-9"/>}
        />
    )
}

export { StoreHeaderClient }