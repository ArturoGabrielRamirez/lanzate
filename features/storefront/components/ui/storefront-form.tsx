'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useTransition } from 'react'
import {
  FormProvider,
  useForm,
  useFormContext,
  type DefaultValues,
  type FieldValues,
  type Resolver,
  type SubmitHandler,
  type UseFormProps,
} from 'react-hook-form'
import { toast } from 'sonner'

import type { ServerResponse } from '@/features/global/types/action-wrapper.types'
import { safeTranslate, translateMessageKey } from '@/features/global/utils/translate-message-key'
import { cn } from '@/features/shadcn/utils/cn'
import { StorefrontButton } from '@/features/storefront/components/ui/storefront-button'
import type {
  StorefrontFormProps,
  StorefrontSubmitButtonProps,
} from '@/features/storefront/types/storefront-ui.types'
import { useRouter } from '@/i18n/navigation'

// Tells an expected business error (hasError from an action) from an unexpected exception: only
// the latter is logged with console.error.
class ActionBusinessError extends Error {}

/**
 * Submit button of a StorefrontForm: the store's primary button, disabled while the form has
 * validation errors and showing a spinner while the request is in flight.
 */
function StorefrontSubmitButton({ text, disabled, isPending, className }: StorefrontSubmitButtonProps) {
  const t = useTranslations('global.form')
  const {
    formState: { errors, isSubmitting },
  } = useFormContext()
  const hasErrors = Object.keys(errors).length > 0
  const isLoading = isSubmitting || isPending

  return (
    <StorefrontButton
      type="submit"
      size="lg"
      disabled={hasErrors || disabled}
      isLoading={isLoading}
      className={className}
    >
      {isLoading ? t('loading') : text}
    </StorefrontButton>
  )
}

/**
 * The public store's own form wrapper. Same behavior as the app's global `Form` (react-hook-form
 * with server actions, loading and result toasts, optional redirect and reset), but its submit
 * button is the store's (`StorefrontButton`), so it follows the store's colors and radius. Left
 * out on purpose: the dialog footer, the cancel button and the submit variants, which the store
 * does not use.
 */
export function StorefrontForm<T extends FieldValues>({
  children,
  resolver,
  contentButton,
  formAction,
  successRedirect,
  successMessage,
  loadingMessage,
  className,
  onComplete,
  onSuccess,
  onError,
  disabled = false,
  submitButton = true,
  resetOnSuccess = false,
  submitButtonClassName,
  onSubmitStart,
  onSubmitEnd,
  defaultValues,
  methods: externalMethods,
}: StorefrontFormProps<T>) {
  const [isPending, startTransition] = useTransition()
  const router = useRouter()
  const t = useTranslations()
  const displaySuccess = successMessage ?? safeTranslate(t, 'form.successDefault', '¡Operación exitosa!')
  const displayLoading = loadingMessage ?? safeTranslate(t, 'form.loadingDefault', 'Cargando...')
  const unexpectedError = safeTranslate(t, 'global.errors.unexpected', 'Ocurrió un error inesperado')

  // Internal form: only used when no external methods are provided
  const config: UseFormProps<T> = {
    mode: 'onChange',
    disabled,
    defaultValues: defaultValues as DefaultValues<T>,
  }
  if (resolver) config.resolver = resolver as Resolver<T, unknown, T>

  const internalMethods = useForm<T>(config)
  const methods = externalMethods ?? internalMethods
  const { handleSubmit, reset } = methods

  // Update internal form values when defaultValues change (skip when using external methods)
  useEffect(() => {
    if (!externalMethods && defaultValues) {
      reset(defaultValues as DefaultValues<T>)
    }
  }, [externalMethods, defaultValues, reset])

  const onSubmit: SubmitHandler<T> = async (data) => {
    if (!formAction) return

    if (onSubmitStart) await onSubmitStart()

    startTransition(async () => {
      const actionPromise = new Promise<ServerResponse<unknown>>(async (resolve, reject) => {
        try {
          const response = await formAction(data)

          if (response.hasError) {
            const translatedMessage = translateMessageKey(response.message, t, unexpectedError, response.messageValues)
            reject(new ActionBusinessError(translatedMessage))
          } else {
            resolve(response)
          }
        } catch (error) {
          reject(error)
        }
      })

      toast.promise(actionPromise, {
        loading: displayLoading,
        success: (response: ServerResponse<unknown>) => {
          if (resetOnSuccess) reset()
          if (successRedirect) router.push(successRedirect)
          if (onSuccess) onSuccess()

          return translateMessageKey(response?.message, t, displaySuccess, response?.messageValues)
        },
        error: (error: Error) => {
          if (onError) onError()
          return error.message || unexpectedError
        },
      })

      try {
        await actionPromise
      } catch (error) {
        if (!(error instanceof ActionBusinessError)) {
          console.error('Form submission error:', error)
        }
      } finally {
        if (onComplete) onComplete()
        if (onSubmitEnd) await onSubmitEnd()
      }
    })
  }

  return (
    <FormProvider {...methods}>
      <form
        data-slot="storefront-form"
        onSubmit={handleSubmit(onSubmit)}
        className={cn('flex flex-col gap-4', className)}
      >
        {children}
        {submitButton && (
          <StorefrontSubmitButton
            text={contentButton}
            disabled={disabled}
            isPending={isPending}
            className={submitButtonClassName}
          />
        )}
      </form>
    </FormProvider>
  )
}
