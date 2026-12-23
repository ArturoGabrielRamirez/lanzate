import { type TypographyProps } from "@/features/global/types/typography"

/** `display`: the big page title of a public or standalone screen (an h1); the others are heading sizes h2 to h5. */
export type TitleSize = "display" | "lg" | "md" | "sm" | "xs"
export interface TitleProps extends Omit<TypographyProps, "variant"> {
    size?: TitleSize
}
