import type { SectionPageFrameProps } from "@/features/global/types/section-page-frame.types"
import { BlueprintFrame } from "@/features/landing/components/industrial/blueprint-frame"

/**
 * Content column of a section layout (store admin, profile): the industrial
 * BlueprintFrame sheet, with the page title and breadcrumbs in its tag/rev slots
 * instead of a separate PageHeader above the content.
 *
 * Under md the bottom padding follows --floating-nav-space (set by FloatingNavBar): room
 * for the bar while it shows, animating down to the side padding (1rem) when it slides away, so the last row isn't
 * hidden behind it.
 */
export function SectionPageFrame({ tag, rev, children }: SectionPageFrameProps) {
  return (
    <div className="min-w-0">
      <BlueprintFrame tag={tag} rev={rev} wide fixedPadding fillHeight>
        <div className="min-w-0 flex flex-1 flex-col px-4 pt-4 pb-[var(--floating-nav-space,5rem)] transition-[padding] duration-300 ease-out motion-reduce:transition-none md:pb-4">
          {children}
        </div>
      </BlueprintFrame>
    </div>
  )
}
