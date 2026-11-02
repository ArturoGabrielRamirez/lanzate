/** Products the top products card ranks: the query takes this many and the loading state draws this many rows. */
export const ANALYTICS_TOP_PRODUCTS_LIMIT = 10;

/** Products the card shows before the person asks for the rest ("Ver todos"). */
export const ANALYTICS_TOP_PRODUCTS_VISIBLE = 5;

/**
 * Height the list stops growing at once the person asks for all the products (about 8 rows): the
 * rest scrolls inside the card, so "Ver todos" never makes the page scroll.
 */
export const ANALYTICS_TOP_PRODUCTS_EXPANDED_LIST_CLASS = 'max-h-[26rem] overflow-y-auto';
