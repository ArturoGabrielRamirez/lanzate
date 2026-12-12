/**
 * Section header (store admin and profile banner).
 *
 * Scroll distance over which the title, badges and description animate into the
 * compact banner. Same value EntityBanner uses for its own compaction, so both
 * finish together.
 */
export const SECTION_HEADER_COMPACT_THRESHOLD_PX = 48

/** Spring that smooths the scroll progress, so the title doesn't jitter with the wheel. */
export const SECTION_HEADER_COMPACT_SPRING = { stiffness: 600, damping: 15, mass: 0.5 }

/** Classes every section banner passes to EntityBanner: square, framed by the page container. */
export const SECTION_HEADER_BANNER_CLASSNAME = 'rounded-none group'
export const SECTION_HEADER_BANNER_INNER_CLASSNAME = 'rounded-none mx-auto container border-x border-border sm:px-4'
/** lg:border-b-0: at lg the SectionTopNav below draws this rule itself, so its active tab can sit on it. */
export const SECTION_HEADER_BANNER_COVER_CLASSNAME = 'rounded-none lg:border-b-0'
/** Same cover, keeping its bottom rule: for a banner with no SectionTopNav under it to draw the rule. */
export const SECTION_HEADER_BANNER_COVER_WITH_RULE_CLASSNAME = 'rounded-none'
export const SECTION_HEADER_BANNER_CONTENT_CLASSNAME = 'rounded-none'
