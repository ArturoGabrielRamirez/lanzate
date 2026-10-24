export interface NumberStepperProps {
    /** Raw text of the input, so an empty or half-typed value is allowed while editing. */
    value: string
    onValueChange: (value: string) => void
    min?: number
    max?: number
    /** Accessible name of the number input itself. */
    "aria-label": string
    decrementLabel: string
    incrementLabel: string
    onBlur?: () => void
    onKeyDown?: (event: React.KeyboardEvent<HTMLInputElement>) => void
    /** Ref of the inner input (to focus or select it from the parent). */
    inputRef?: React.RefObject<HTMLInputElement | null>
    className?: string
}
