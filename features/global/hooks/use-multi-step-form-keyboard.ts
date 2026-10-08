import { useHotkeys } from 'react-hotkeys-hook'

import type { UseMultiStepFormKeyboardProps } from '@/features/global/types/use-multi-step-form-keyboard.types'

export function useMultiStepFormKeyboard({
  step,
  totalSteps,
  isStepValid,
  onNext,
  onBack,
  onClose,
  onSubmit,
  disabled = false,
}: UseMultiStepFormKeyboardProps) {
  useHotkeys(
    'enter',
    (e) => {
      if (disabled) return
      const tag = document.activeElement?.tagName
      if (tag === 'TEXTAREA' || tag === 'SELECT') return
      e.preventDefault()
      if (step < totalSteps && isStepValid[step] !== false) onNext()
      else if (step === totalSteps && onSubmit) onSubmit()
    },
    { enableOnFormTags: true },
  )

  useHotkeys(
    'escape',
    (e) => {
      if (disabled) return
      e.preventDefault()
      if (step === 1) onClose()
      else onBack()
    },
    { enableOnFormTags: true },
  )
}
