'use client'

import { Check, Copy } from 'lucide-react'
import { useTranslations } from 'next-intl'
import { toast } from 'sonner'

import { useCopyToClipboard } from '@/features/global/hooks/use-copy-to-clipboard'
import { StorefrontButton } from '@/features/storefront/components/ui/storefront-button'
import type { StorefrontCopyButtonProps } from '@/features/storefront/types/storefront-ui.types'

/**
 * Icon button that copies a value to the clipboard and shows a toast, painted with the store's
 * theme. The app's `CopyButton` it replaces took the app's foreground color, which fades on a
 * store's own background.
 */
export function StorefrontCopyButton({
  value,
  variant = 'outline',
  size = 'icon-sm',
  onCopy,
  toastMessage,
  ...rest
}: StorefrontCopyButtonProps) {
  const t = useTranslations('global.copyButton')
  const { copy, copied } = useCopyToClipboard()

  if (!value) return null

  async function handleClick() {
    const success = await copy(value as string)
    if (success) toast.success(toastMessage ?? t('copied'))
    onCopy?.(success)
  }

  return (
    <StorefrontButton type="button" variant={variant} size={size} onClick={handleClick} {...rest}>
      {copied ? <Check /> : <Copy />}
    </StorefrontButton>
  )
}
