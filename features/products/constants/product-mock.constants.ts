/**
 * Temporary mock data — to be replaced once categories and tags
 * are added to the schema and exposed via the API.
 */

export const MOCK_CATEGORIES = [
  { name: 'Ropa', count: 24 },
  { name: 'Hombre', count: 12 },
] as const;

export const MOCK_TAGS = ['verano', 'nueva temporada', 'trending', 'sale'] as const;
