/**
 * The film-grain texture of the "grainy" surfaces: a fractal-noise tile laid over the whole
 * parent, which must be `relative` and `overflow-hidden`. It does not take clicks. Shared by
 * BaseSurface (BaseCard) and IndustrialCard, so both draw the same grain.
 */
export function GrainOverlay() {
  return (
    <span
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 z-0 rounded-[inherit] opacity-[0.65] mix-blend-overlay dark:opacity-[0.12] dark:mix-blend-normal"
      style={{
        backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='300' height='300'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='300' height='300' filter='url(%23n)'/%3E%3C/svg%3E")`,
        backgroundRepeat: 'repeat',
        backgroundSize: '200px 200px',
      }}
    />
  )
}
