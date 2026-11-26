'use client'

/**
 * Withdrawal Request Form
 *
 * Public form (no account) to ask for the right of withdrawal. It uses the
 * global Form (validation as the buyer types, loading state, toast with the
 * result) and swaps itself for the confirmation with the code once the request
 * is registered. The fields are the storefront's own wrapper of the global
 * InputField, so they follow the store theme.
 */

import { yupResolver } from '@hookform/resolvers/yup'
import { Hash, Mail, User } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { useState } from 'react'

import { StorefrontForm } from '@/features/storefront/components/ui/storefront-form'
import { StorefrontInputField } from '@/features/storefront/components/ui/storefront-input-field'
import { WithdrawalRequestConfirmation } from '@/features/storefront/components/withdrawal-request-confirmation'
import type { WithdrawalRequestFormProps } from '@/features/storefront/types/withdrawal-request-ui.types'
import { createWithdrawalRequestAction } from '@/features/withdrawal-requests/actions/create-withdrawal-request.action'
import { withdrawalRequestFormSchema } from '@/features/withdrawal-requests/schemas/create-withdrawal-request.schema'
import type {
  CreateWithdrawalRequestActionResult,
  WithdrawalRequestFormValues,
} from '@/features/withdrawal-requests/types/withdrawal-request.types'

export function WithdrawalRequestForm({ subdomain, storeName, initialOrderReference }: WithdrawalRequestFormProps) {
  const t = useTranslations('storefront.withdrawal')
  const [confirmed, setConfirmed] = useState<CreateWithdrawalRequestActionResult | null>(null)

  // The global Form only reports success or error; the code has to reach the screen, so it is kept here
  async function handleCreate(values: WithdrawalRequestFormValues) {
    const result = await createWithdrawalRequestAction({ ...values, subdomain })
    if (!result.hasError && result.payload) setConfirmed(result.payload)
    return result
  }

  if (confirmed) {
    return (
      <WithdrawalRequestConfirmation
        code={confirmed.code}
        storeName={storeName}
        customerEmail={confirmed.customerEmail}
        emailSent={confirmed.emailSent}
        subdomain={subdomain}
      />
    )
  }

  return (
    <StorefrontForm<WithdrawalRequestFormValues>
      resolver={yupResolver(withdrawalRequestFormSchema) as never}
      defaultValues={{ customerName: '', customerEmail: '', orderReference: initialOrderReference ?? '', comment: '' }}
      formAction={handleCreate}
      contentButton={t('form.submit')}
      loadingMessage={t('form.submitting')}
      submitButtonClassName="w-full"
    >
      <StorefrontInputField
        name="customerName"
        label={t('form.name')}
        placeholder={t('form.namePlaceholder')}
        startIcon={<User className="h-4 w-4" />}
        isRequired
      />
      <StorefrontInputField
        name="customerEmail"
        type="email"
        label={t('form.email')}
        placeholder={t('form.emailPlaceholder')}
        description={t('form.emailHint')}
        startIcon={<Mail className="h-4 w-4" />}
        isRequired
      />
      <StorefrontInputField
        name="orderReference"
        label={t('form.orderReference')}
        placeholder={t('form.orderReferencePlaceholder')}
        description={t('form.orderReferenceHint')}
        startIcon={<Hash className="h-4 w-4" />}
      />
      <StorefrontInputField
        name="comment"
        as="textarea"
        label={t('form.comment')}
        placeholder={t('form.commentPlaceholder')}
        description={t('form.commentHint')}
      />
    </StorefrontForm>
  )
}
