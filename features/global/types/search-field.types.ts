export interface SearchFieldProps {
  /** Accessible name of the box (the label is never shown). */
  label: string
  placeholder: string
  value: string
  /** Receives the typed text; '' when the clear button is pressed. */
  onValueChange: (value: string) => void
  /** Accessible name of the clear button (shown only while there is text). */
  clearLabel: string
  /** While the results load, the magnifier turns primary and pulses. */
  isPending?: boolean
}
