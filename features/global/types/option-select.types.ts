export interface OptionSelectOption {
    value: string
    label: string
}

export interface OptionSelectProps {
    value: string
    onChange: (value: string) => void
    options: OptionSelectOption[]
    className?: string
}
