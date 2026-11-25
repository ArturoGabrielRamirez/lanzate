import type { SectionPageFrameProps } from "@/features/global/types/section-page-frame.types"
import { BlueprintFrame } from "@/features/landing/components/industrial/blueprint-frame"

/**
 * Content column of a section layout (store admin, profile): the industrial
 * BlueprintFrame sheet, with the page title and breadcrumbs in its tag/rev slots
 * instead of a separate PageHeader above the content.
 *
 * pb-20 under md: room for the mobile FloatingNavBar, so the last row isn't
 * hidden behind it.
 */
export function SectionPageFrame({ tag, rev, children }: SectionPageFrameProps) {
  return (
    <div className="min-w-0">
      <BlueprintFrame tag={tag} rev={rev} wide fixedPadding fillHeight>
        <div className="min-w-0 flex flex-1 flex-col px-4 py-4 pb-20 md:pb-4">
          {children}
        </div>
      </BlueprintFrame>
    </div>
  )
}
