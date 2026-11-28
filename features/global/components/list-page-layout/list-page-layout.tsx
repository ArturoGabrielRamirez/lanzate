import { ContainerInner } from "@/features/global/components/container/container-inner"
import type { ListPageLayoutProps } from "@/features/global/types/list-page-layout.types"

/**
 * ListPageLayout — the column every list page shares: banner(s), toolbar, the list (taking the
 * leftover height) and the footer, always last so it sits at the bottom of the page.
 */
export function ListPageLayout({ banner, toolbar, children, footer }: ListPageLayoutProps) {
    return (
        <ContainerInner className="grow flex flex-col gap-4">
            {banner}
            {toolbar}
            <div className="flex flex-1 flex-col">{children}</div>
            {footer}
        </ContainerInner>
    )
}
