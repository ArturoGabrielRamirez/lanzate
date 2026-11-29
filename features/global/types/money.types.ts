import { type TypographyTone } from "@/features/global/types/typography"

export interface MoneyProps {
    amount: number | null | undefined
    /** ISO 4217 code (default: ARS). */
    currency?: string
    /** Text color; `default` keeps the one of the text. */
    tone?: TypographyTone
}
