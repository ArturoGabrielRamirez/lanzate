"use client";

import { useTranslations } from "next-intl";
import { useEffect, useTransition } from "react";
import {
  FormProvider,
  useForm,
  type UseFormProps,
  type SubmitHandler,
  type FieldValues,
  type Resolver,
  type DefaultValues,
} from "react-hook-form";
import { toast } from "sonner";

import { DialogFormFooter } from "@/features/global/components/dialog/dialog-form-footer";
import { LoadingSubmitButton } from "@/features/global/components/form/loading-submit-button";
import type { ServerResponse } from "@/features/global/types/action-wrapper.types";
import { type FormProps } from "@/features/global/types/form";
import { safeTranslate, translateMessageKey } from "@/features/global/utils/translate-message-key";
import { cn } from "@/features/shadcn/utils/cn";
import { useRouter } from "@/i18n/navigation";

// Sentinel class: distinguishes expected business errors (hasError:true from actions)
// from truly unexpected thrown exceptions. Only the latter should be console.error'd.
class ActionBusinessError extends Error {}

/**
 * Global Form Wrapper Component
 *
 * A comprehensive form component that integrates React Hook Form with server actions,
 * providing consistent form handling, validation, loading states, and user feedback
 * across the entire application.
 *
 * Features:
 * - React Hook Form integration with yupResolver
 * - useTransition pattern for form submission
 * - Toast notifications for success/error feedback with loading state
 * - Automatic redirect on success
 * - Loading states during submission
 * - Optional form reset after success
 * - Customizable callbacks for form lifecycle events
 *
 * @template T - The type of the form data (extends FieldValues from react-hook-form)
 *
 * @example
 * ```tsx
 * <Form
 *   resolver={yupResolver(loginSchema)}
 *   formAction={handleLoginAction}
 *   successRedirect="/dashboard"
 *   successMessage="Login successful!"
 *   loadingMessage="Logging in..."
 *   contentButton="Log In"
 *   resetOnSuccess={false}
 * >
 *   <InputField name="email" label="Email" placeholder="Enter your email" type="email" isRequired />
 *   <InputField name="password" label="Password" placeholder="Enter your password" type="password" isRequired />
 * </Form>
 * ```
 */
export function Form<T extends FieldValues>({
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
  submitButtonVariant,
  footer = "inline",
  submitAction = "save",
  onCancel,
  cancelLabel,
  footerBleed,
}: FormProps<T>) {
  const [isPending, startTransition] = useTransition();
  const router = useRouter();
  const t = useTranslations();
  const displaySuccess = successMessage ?? safeTranslate(t, 'form.successDefault', '¡Operación exitosa!');
  const displayLoading = loadingMessage ?? safeTranslate(t, 'form.loadingDefault', 'Cargando...');
  const unexpectedError = safeTranslate(t, 'global.errors.unexpected', 'Ocurrió un error inesperado');

  // Internal form — only used when no external methods are provided
  const config: UseFormProps<T> = {
    mode: "onChange",
    disabled,
    defaultValues: defaultValues as DefaultValues<T>,
  };
  if (resolver) config.resolver = resolver as Resolver<T, unknown, T>;

  const internalMethods = useForm<T>(config);
  const methods = externalMethods ?? internalMethods;
  const { handleSubmit, reset } = methods;

  // Update internal form values when defaultValues change (skip when using external methods)
  useEffect(() => {
    if (!externalMethods && defaultValues) {
      reset(defaultValues as DefaultValues<T>);
    }
  }, [externalMethods, defaultValues, reset]);

  /**
   * Handle form submission with useTransition pattern
   *
   * This function wraps the form action in a transition, handles loading states,
   * displays toast notifications with loading state, and manages success/error callbacks.
   */
  const onSubmit: SubmitHandler<T> = async (data) => {
    if (!formAction) return;

    if (onSubmitStart) await onSubmitStart();

    startTransition(async () => {
      const actionPromise = new Promise<ServerResponse<unknown>>(
        async (resolve, reject) => {
          try {
            const response = await formAction(data);

            if (response.hasError) {
              const translatedMessage = translateMessageKey(
                response.message,
                t,
                unexpectedError,
                response.messageValues
              );
              reject(new ActionBusinessError(translatedMessage));
            } else {
              resolve(response);
            }
          } catch (error) {
            reject(error);
          }
        }
      );

      toast.promise(actionPromise, {
        loading: displayLoading,
        success: (response: ServerResponse<unknown>) => {
          if (resetOnSuccess) reset();
          if (successRedirect) router.push(successRedirect);
          if (onSuccess) onSuccess();

          return translateMessageKey(
            response?.message,
            t,
            displaySuccess,
            response?.messageValues
          );
        },
        error: (error: Error) => {
          if (onError) onError();
          return error.message || unexpectedError;
        },
      });

      try {
        await actionPromise;
      } catch (error) {
        if (!(error instanceof ActionBusinessError)) {
          console.error("Form submission error:", error);
        }
      } finally {
        if (onComplete) onComplete();
        if (onSubmitEnd) await onSubmitEnd();
      }
    });
  };

  return (
    <FormProvider {...methods}>
      <form
        onSubmit={handleSubmit(onSubmit)}
        className={cn("flex flex-col gap-4", className)}
      >
        {children}
        {submitButton && footer === "dialog" && (
          <DialogFormFooter
            submit={submitAction}
            submitLabel={contentButton}
            submitVariant={submitButtonVariant === "destructive" || submitButtonVariant === "outline" ? submitButtonVariant : undefined}
            submitClassName={submitButtonClassName}
            submitDisabled={disabled || Object.keys(methods.formState.errors).length > 0}
            onCancel={onCancel}
            cancelLabel={cancelLabel}
            isPending={isPending}
            bleed={footerBleed}
          />
        )}
        {submitButton && footer === "inline" && (
          <LoadingSubmitButton
            text={contentButton}
            disabled={disabled || isPending}
            className={submitButtonClassName}
            variant={submitButtonVariant}
          />
        )}
      </form>
    </FormProvider>
  );
}
