export interface UseMultiStepFormKeyboardProps {
  step: number
  totalSteps: number
  isStepValid: Record<number, boolean>
  onNext: () => void
  onBack: () => void
  onClose: () => void
  onSubmit?: () => void
  disabled?: boolean
}
