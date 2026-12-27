/** Youngest age allowed to use the Platform (matches the Terms, clause 3.1). */
export const MINIMUM_AGE = 18;

/** Oldest age taken as a real birth date; anything above is a typing mistake. */
export const MAXIMUM_PLAUSIBLE_AGE = 120;

/** Shape of a birth date as it travels: "YYYY-MM-DD". */
export const BIRTH_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
