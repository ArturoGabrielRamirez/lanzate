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
    | "2xs"
    | "eyebrow"
    | "eyebrow-sm"

export type TypographyWeight = "light" | "normal" | "medium" | "semibold" | "bold"
export type TypographyAlign = "left" | "center" | "right" | "justify"

export interface TypographyProps extends React.HTMLAttributes<HTMLElement> {
    variant?: TypographyVariant
    weight?: TypographyWeight
    align?: TypographyAlign
    asChild?: boolean
    as?: React.ElementType
}
