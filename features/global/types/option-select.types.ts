export interface OptionSelectOption {
    value: string
    label: string
    /** Second line under the label in the menu (e.g. what a sort order does). */
    description?: string
}

export interface OptionSelectProps {
    value: string
    onChange: (value: string) => void
    options: OptionSelectOption[]
    className?: string
    /** Width of the menu; defaults to the trigger's width on desktop (`w-44`). */
    menuClassName?: string
    disabled?: boolean
    /** Accessible name when no visible label names the control. */
    'aria-label'?: string
}
