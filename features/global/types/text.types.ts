import { type TypographyProps } from "@/features/global/types/typography"

/**
 * `lg` large (semibold), `base` paragraph (28 px line, 24 px top margin unless first child or `flush`),
 * `sm` 14 px medium, `xs` 14 px muted, `caption` 12 px muted, `2xs` 11 px muted,
 * `eyebrow` / `eyebrow-sm` small mono uppercase labels (11 / 10 px),
 * `inherit` no size classes: the size, line height and margin of the parent (use it with `tone="inherit"` for a bare paragraph).
 */
export type TextSize = "lg" | "base" | "sm" | "xs" | "caption" | "2xs" | "eyebrow" | "eyebrow-sm" | "inherit"
export interface TextProps extends Omit<TypographyProps, "variant"> {
    size?: TextSize
}