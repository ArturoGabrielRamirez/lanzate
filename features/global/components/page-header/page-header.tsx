import { Breadcrumbs } from "@/features/global/components/breadcrumbs"
import { Title } from "@/features/global/components/typography/title/title"
import type { PageHeaderProps } from "@/features/global/types/page-header.types"

export function PageHeader({ title, breadcrumbs, actions }: PageHeaderProps) {
  return (
    <header className="mb-2 lg:mb-4 flex flex-col lg:flex-row gap-0 lg:items-center justify-between lg:gap-4">
      <Title size="md" className="shrink-0 truncate max-w-full lg:max-w-md">{title}</Title>
      <div className="flex shrink min-w-0 items-center gap-4 overflow-hidden">
        <Breadcrumbs items={breadcrumbs} />
        {actions && (
          <div className="flex shrink-0 items-center gap-2">{actions}</div>
        )}
      </div>
    </header>
  )
}
