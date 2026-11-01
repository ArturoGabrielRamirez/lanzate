import { BaseSurface } from '@/features/global/components/base-surface/base-surface';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';

/**
 * Loading state of WhatsappConnectCard, with the same blocks (title, QR, link and button, counter).
 * Like the card, it shows nothing when the WhatsApp number is not set.
 */
export function WhatsappConnectCardSkeleton() {
  if (!process.env.NEXT_PUBLIC_WHATSAPP_PHONE_NUMBER) return null;

  return (
    <BaseSurface className="space-y-5" aria-hidden="true">
      <div className="space-y-2">
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-4 w-full max-w-xl" />
      </div>

      <div className="flex flex-col items-start gap-6 sm:flex-row">
        <Skeleton className="size-[182px] shrink-0 rounded-lg" />
        <div className="w-full min-w-0 flex-1 space-y-3">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-9 w-full rounded-md" />
          <Skeleton className="h-9 w-32 rounded-md" />
        </div>
      </div>

      <Skeleton className="h-9 w-full rounded-md" />
    </BaseSurface>
  );
}
