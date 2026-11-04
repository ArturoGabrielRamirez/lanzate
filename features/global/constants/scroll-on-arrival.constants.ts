/** How long the page must go without changing height, after arriving, to be considered settled. */
export const SCROLL_ON_ARRIVAL_QUIET_MS = 1500;

/** How long the element a link points at is marked (a pulse around it) once the person arrives. */
export const SCROLL_ON_ARRIVAL_HIGHLIGHT_MS = 3500;

/** The most the section a link points at is kept in view after the page mounts, even if it never settles. */
export const SCROLL_ON_ARRIVAL_MAX_MS = 12000;
