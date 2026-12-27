'use client';

/**
 * PostPaymentBanner Component
 *
 * Client component that reads the `collection_status` search param from the URL
 * (set by MercadoPago after a checkout redirect) and renders a dismissible
 * Shadcn Alert with feedback about the payment outcome.
 *
 * Renders nothing when the param is absent so it is safe to include on every
 * page load.
 *
 * @example
 * ```tsx
 * // In the billing page (server component):
 * <Suspense fallback={null}>
 *   <PostPaymentBanner />
 * </Suspense>
 * ```
 */

import { AlertTriangle, CheckCircle2, X, XCircle } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Button } from '@/features/global/components/button/button';
import { Item } from '@/features/global/components/item/item';

type AlertVariant = 'default' | 'success' | 'warning' | 'destructive';

/** Icon of each outcome, drawn at the start of the notice. */
const ICONS: Record<AlertVariant, React.ReactNode> = {
  default: <AlertTriangle />,
  success: <CheckCircle2 />,
  warning: <AlertTriangle />,
  destructive: <XCircle />,
};

/**
 * Maps MercadoPago `collection_status` values to Alert variants and i18n keys.
 */
function resolveStatus(collectionStatus: string): {
  variant: AlertVariant;
  titleKey: string;
  descriptionKey: string;
} {
  switch (collectionStatus) {
    case 'approved':
      return { variant: 'success', titleKey: 'approved.title', descriptionKey: 'approved.description' };
    case 'pending':
    case 'in_process':
      return { variant: 'warning', titleKey: 'processing.title', descriptionKey: 'processing.description' };
    default:
      // rejected, failure, cancelled, or any unknown value → destructive
      return { variant: 'destructive', titleKey: 'rejected.title', descriptionKey: 'rejected.description' };
  }
}

export function PostPaymentBanner({ className }: { className?: string }) {
  const t = useTranslations('billing.postPaymentBanner');
  const searchParams = useSearchParams();
  const [dismissed, setDismissed] = useState(false);

  const collectionStatus = searchParams.get('collection_status');
  // For subscription preapprovals, MP redirects with preapproval_id instead of collection_status
  const preapprovalId = searchParams.get('preapproval_id');

  // Treat a preapproval redirect as approved (subscription pending first charge)
  const effectiveStatus = collectionStatus ?? (preapprovalId ? 'approved' : null);

  // Render nothing when the param is absent or already dismissed
  if (!effectiveStatus || dismissed) {
    return null;
  }

  const { variant, titleKey, descriptionKey } = resolveStatus(effectiveStatus);

  return (
    <Item
      role="alert"
      variant={variant}
      rounded="md"
      padding="md"
      icon={ICONS[variant]}
      iconVariant={variant}
      label={t(titleKey)}
      description={t(descriptionKey)}
      descriptionClassName="whitespace-normal overflow-visible"
      className={className}
      suffix={
        <Button variant="ghost" size="icon-xs" aria-label={t('dismiss')} onClick={() => setDismissed(true)}>
          <X />
        </Button>
      }
    />
  );
}
