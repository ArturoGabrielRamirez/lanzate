/**
 * Palette of the "Pana" illustrations (Storyset) the app already uses in auth and the landing: dark ink,
 * coral, slate and light grays. The spots are drawn on a light tile in both themes, like the original
 * illustrations, so these colors do not follow the light/dark tokens on purpose.
 */
export const PANA_COLORS = {
  ink: '#263238',
  coral: '#FF725E',
  slate: '#455a64',
  gray: '#e0e0e0',
  midGray: '#bdbdbd',
  white: '#ffffff',
  cardboard: '#e0b57a',
  cardboardDark: '#ae7461',
} as const;

/** Light tile behind each spot (the paper of the illustration). Same in light and dark mode. */
export const PANA_SPOT_TILE_CLASSNAME = 'bg-[#f4f1ef]';

/** Size of the tile and of the drawing inside it. */
export const PANA_SPOT_TILE_SIZE_CLASSNAME = {
  xs: 'size-6 rounded-sm [&>svg]:size-5',
  sm: 'size-9 [&>svg]:size-7',
  md: 'size-11 [&>svg]:size-9',
} as const;
