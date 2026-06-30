/**
 * Banner Preset Constants
 *
 * Eight curated banner images covering diverse aesthetics and personalities.
 * All URLs are stable Unsplash/Picsum CDN links — no API key required.
 */

export interface BannerPreset {
  id: string
  label: string
  url: string
}

/**
 * BANNER_PRESETS
 *
 * Eight presets, one per distinct visual aesthetic:
 *  1. Minimalist concrete texture — urban / industrial
 *  2. Abstract gradient mesh — vibrant / creative
 *  3. Aerial city lights at night — urban / modern
 *  4. Dense forest path with fog — moody / nature
 *  5. Geometric low-poly pattern — tech / design
 *  6. Sunlit terracotta architecture — warm / mediterranean
 *  7. Dark ink wash on paper — artistic / zen
 *  8. Blurred bokeh lights — soft / romantic
 *
 * Picsum IDs are fixed and never rotate, ensuring the URLs remain stable
 * across banner saves.
 */
export const BANNER_PRESETS: BannerPreset[] = [
  {
    id: 'concrete',
    label: 'Concrete texture',
    // Picsum — concrete / grey minimal texture (16:9, 1920×1080)
    url: 'https://picsum.photos/seed/concrete-lanzate/1920/1080',
  },
  {
    id: 'gradient-mesh',
    label: 'Abstract gradient mesh',
    // Picsum — vibrant abstract colours
    url: 'https://picsum.photos/seed/gradient-lanzate/1920/1080',
  },
  {
    id: 'city-lights',
    label: 'Aerial city lights at night',
    // Unsplash photo by Pedro Lastra — aerial city at night
    url: 'https://images.unsplash.com/photo-1477959858617-67f85cf4f1df?w=1920&h=1080&fit=crop&auto=format',
  },
  {
    id: 'forest-fog',
    label: 'Dense forest path with fog',
    // Unsplash photo by Mifeng — misty forest path
    url: 'https://images.unsplash.com/photo-1448375240586-882707db888b?w=1920&h=1080&fit=crop&auto=format',
  },
  {
    id: 'low-poly',
    label: 'Geometric low-poly pattern',
    // Picsum — geometric/abstract design feel
    url: 'https://picsum.photos/seed/lowpoly-lanzate/1920/1080',
  },
  {
    id: 'terracotta',
    label: 'Sunlit terracotta architecture',
    // Unsplash photo by Alex Block — warm mediterranean walls
    url: 'https://images.unsplash.com/photo-1527529482837-4698179dc6ce?w=1920&h=1080&fit=crop&auto=format',
  },
  {
    id: 'ink-wash',
    label: 'Dark ink wash on paper',
    // Unsplash photo by Ruslan Bardash — ink / zen paper texture
    url: 'https://images.unsplash.com/photo-1517411032315-54ef2cb783bb?w=1920&h=1080&fit=crop&auto=format',
  },
  {
    id: 'bokeh',
    label: 'Blurred bokeh lights',
    // Unsplash photo by John Towner — soft bokeh / romantic lights
    url: 'https://images.unsplash.com/photo-1501281668745-f7f57925c3b4?w=1920&h=1080&fit=crop&auto=format',
  },
]
