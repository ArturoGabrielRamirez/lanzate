'use client'

/**
 * StorefrontInputField
 *
 * Thin wrapper around the global InputField that reskins its InputGroup
 * (which otherwise defaults to `bg-card`, an app-fixed dark-mode-aware
 * token) to follow the store's own --sf-bg/--sf-text theme instead.
 * Must be used inside a <FormProvider> so InputField's Controller can
 * reach the active react-hook-form instance via useFormContext().
 */

import { InputField } from '@/features/global/components/form'
import type { InputFieldProps } from '@/features/global/types/form'
import { cn } from '@/features/shadcn/utils/cn'

export function StorefrontInputField({ className, ...props }: InputFieldProps) {
  return (
    <InputField
      {...props}
      className={cn(
        // rounded-md: the storefront keeps its own radius, apart from the app's FIELD_RADIUS_CLASSNAME
        'rounded-md bg-[var(--sf-bg)] border-[color-mix(in_srgb,var(--sf-text)_20%,transparent)]',
        className
      )}
    />
  )
}
