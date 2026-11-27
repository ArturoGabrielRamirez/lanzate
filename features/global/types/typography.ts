export type TypographyVariant =
    | "h1"
    | "h2"
    | "h3"
    | "h4"
    | "h5"
    | "display"
    | "p"
    | "blockquote"
    | "code"
    | "lead"
    | "large"
    | "small"
    | "muted"
    | "caption"
    | "inherit"
    | "2xs"
    | "eyebrow"
    | "eyebrow-sm"

/** `inherit` adds no class: the text keeps the weight / alignment of its parent. */
export type TypographyWeight = "light" | "normal" | "medium" | "semibold" | "bold" | "inherit"
export type TypographyAlign = "left" | "center" | "right" | "justify" | "inherit"
/** `default` keeps the color of the variant; `inherit` takes the parent's (a tooltip, a colored box); `foreground` forces the text color. */
export type TypographyTone = "default" | "inherit" | "foreground" | "muted" | "primary" | "destructive" | "success" | "warning" | "info"
export type TypographyLeading = "snug" | "relaxed"

export interface TypographyProps extends React.HTMLAttributes<HTMLElement> {
    variant?: TypographyVariant
    weight?: TypographyWeight
    align?: TypographyAlign
    /** Text color. `default` keeps the one the variant sets. */
    tone?: TypographyTone
    leading?: TypographyLeading
    /** Monospaced font. */
    mono?: boolean
    /** Equal-width digits so amounts and counters line up. Not needed together with `mono`. */
    tabular?: boolean
    /** One line with an ellipsis; the parent still needs `min-w-0` when it is a flex or grid child. */
    truncate?: boolean
    /** Cuts the text after this many lines. */
    clamp?: 1 | 2 | 3 | 4
    /** Removes the top margin the `p` variant adds to a paragraph that is not the first child. */
    flush?: boolean
    asChild?: boolean
    as?: React.ElementType
}
