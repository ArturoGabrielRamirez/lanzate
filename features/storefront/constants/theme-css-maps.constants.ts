export const THEME_BORDER_RADIUS_MAP = {
    none: '0px',
    sm: '4px',
    md: '8px',
    lg: '12px',
    full: '9999px',
} as const;

export const THEME_FONT_FAMILY_MAP = {
    // --font-geist-sans is set on <body> by the root layout (app/layout.tsx)
    // and inherited here; the system stack is only a fallback.
    sans: 'var(--font-geist-sans), ui-sans-serif, system-ui, sans-serif',
    serif: 'ui-serif, Georgia, serif',
    mono: 'ui-monospace, SFMono-Regular, monospace',
} as const;
