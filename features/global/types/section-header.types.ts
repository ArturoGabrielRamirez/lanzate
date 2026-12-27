import type { EntityBannerProps } from '@/features/global/types/entity-banner.types'

import type { MotionValue } from 'framer-motion'
import type { ReactNode } from 'react'

/** Motion values that shrink the section header's title row as the page scrolls. */
export interface SectionHeaderCompactMotion {
  titleScale: MotionValue<number>
  titleY: MotionValue<number>
  badgeOpacity: MotionValue<number>
  badgeScale: MotionValue<number>
  badgeMaxWidth: MotionValue<number>
  descriptionOpacity: MotionValue<number>
  descriptionMaxHeight: MotionValue<number>
}

/** EntityBanner props minus the ones SectionHeaderBanner fixes for every section. */
export interface SectionHeaderBannerProps
  extends Omit<
    EntityBannerProps,
    | 'className'
    | 'innerClassName'
    | 'bannerClassName'
    | 'contentClassName'
    | 'grainy'
    | 'size'
    | 'avatarPosition'
    | 'autoCompactOnScroll'
    | 'compactOnScrollThreshold'
    | 'children'
  > {
  /** Keep the banner's own bottom rule at lg. Only for pages with no SectionTopNav under the banner (it draws that rule). */
  bottomRule?: boolean
  /** Extra nodes inside the sticky header, next to the banner (hidden inputs, floating buttons). */
  children?: ReactNode
}

export interface SectionHeaderTitleProps {
  title: string
  /** Badges that fade out as the banner compacts (owner, account type...). */
  fadingBadges?: ReactNode
  /** Badges that stay visible in the compact banner (disabled store...). */
  persistentBadges?: ReactNode
}

export interface SectionHeaderDescriptionProps {
  children: ReactNode
}
