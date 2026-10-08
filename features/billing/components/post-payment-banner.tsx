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

import { X } from 'lucide-react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';

import { Alert, AlertDescription, AlertTitle } from '@/features/shadcn/components/ui/alert';
import { cn } from '@/features/shadcn/utils/cn';

type AlertVariant = 'default' | 'success' | 'warning' | 'destructive';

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
    <Alert variant={variant} className={cn('relative', className)}>
      <AlertTitle>{t(titleKey)}</AlertTitle>
      <AlertDescription>{t(descriptionKey)}</AlertDescription>

      {/* Dismiss button */}
      <button
        type="button"
        aria-label={t('dismiss')}
        onClick={() => setDismissed(true)}
        className="absolute right-3 top-3 rounded-sm opacity-70 transition-opacity hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
      >
        <X className="h-4 w-4" />
      </button>
    </Alert>
  );
}
