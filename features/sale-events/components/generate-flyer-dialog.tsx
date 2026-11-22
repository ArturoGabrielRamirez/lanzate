'use client';

/**
 * GenerateFlyerDialog Component
 *
 * Dialog (desktop) / Drawer (mobile) for generating and downloading a
 * branded 1080×1080px PNG flyer for a sale event.
 *
 * On open: fetches POST /api/events/[id]/flyer with the default tagline,
 * displays a Skeleton while loading, and shows a preview <img> on success.
 * Supports custom tagline input (max 50 chars), download, and Web Share API.
 */


import { yupResolver } from '@hookform/resolvers/yup';
import { Download, ImageDown, Share2 } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useForm, FormProvider } from 'react-hook-form';

import { ActionButton } from '@/features/global/components/button/action-button';
import { Button } from '@/features/global/components/button/button';
import {
  Dialog,
  DialogBody,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog';
import { InputField } from '@/features/global/components/form/input-field';
import { FLYER_DEFAULT_TAGLINE } from '@/features/sale-events/constants';
import type { GenerateFlyerInput } from '@/features/sale-events/schemas';
import { generateFlyerSchema } from '@/features/sale-events/schemas/generate-flyer.schema';
import type { GenerateFlyerDialogProps } from '@/features/sale-events/types';
import { buildFlyerFilename } from '@/features/sale-events/utils';
import { Skeleton } from '@/features/shadcn/components/ui/skeleton';

export function GenerateFlyerDialog({
  event,
  subdomain,
  open,
  onOpenChange,
}: GenerateFlyerDialogProps) {
  const t = useTranslations('store.saleEvents.flyer');

  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [hasError, setHasError] = useState(false);

  const downloadAnchorRef = useRef<HTMLAnchorElement>(null);
  const currentBlobRef = useRef<Blob | null>(null);

  const methods = useForm<GenerateFlyerInput>({
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    resolver: yupResolver(generateFlyerSchema) as any,
    defaultValues: { tagline: FLYER_DEFAULT_TAGLINE },
  });

  /** Fetch a new flyer PNG from the API and update the preview URL. */
  const fetchFlyer = useCallback(
    async (tagline?: string) => {
      setIsLoading(true);
      setHasError(false);

      // Revoke previous object URL to avoid memory leaks
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        setPreviewUrl(null);
      }

      try {
        const response = await fetch(`/api/events/${event.id}/flyer`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tagline: tagline ?? FLYER_DEFAULT_TAGLINE }),
        });

        if (!response.ok) {
          setHasError(true);
          return;
        }

        const blob = await response.blob();
        currentBlobRef.current = blob;
        const url = URL.createObjectURL(blob);
        setPreviewUrl(url);
      } catch {
        setHasError(true);
      } finally {
        setIsLoading(false);
      }
    },
    [event.id, previewUrl],
  );

  // Fetch on open with default tagline
  useEffect(() => {
    if (open) {
      void fetchFlyer(methods.getValues('tagline'));
    }

    return () => {
      if (previewUrl) {
        URL.revokeObjectURL(previewUrl);
        setPreviewUrl(null);
      }
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  /** Re-fetch flyer with the current tagline value. */
  function handleUpdate(data: GenerateFlyerInput) {
    void fetchFlyer(data.tagline);
  }

  /** Trigger download via hidden anchor. */
  function handleDownload() {
    if (!previewUrl || !downloadAnchorRef.current) return;
    downloadAnchorRef.current.href = previewUrl;
    downloadAnchorRef.current.download = buildFlyerFilename(event.name);
    downloadAnchorRef.current.click();
  }

  /** Share via Web Share API; fall back to download if not supported. */
  async function handleShare() {
    if (!currentBlobRef.current) {
      handleDownload();
      return;
    }

    const file = new File([currentBlobRef.current], buildFlyerFilename(event.name), {
      type: 'image/png',
    });

    const canShare =
      typeof navigator.canShare === 'function' && navigator.canShare({ files: [file] });

    if (canShare) {
      try {
        await navigator.share({
          files: [file],
          title: event.name,
        });
      } catch {
        // User dismissed share sheet — no action needed
      }
    } else {
      handleDownload();
    }
  }

  function handleClose(isOpen: boolean) {
    if (!isOpen && previewUrl) {
      URL.revokeObjectURL(previewUrl);
      setPreviewUrl(null);
      currentBlobRef.current = null;
    }
    onOpenChange(isOpen);
  }

  return (
    <Dialog open={open} onOpenChange={handleClose} responsive="drawer-mobile">
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ImageDown className="size-5" />
            {t('title')}
          </DialogTitle>
          <DialogDescription>{event.name}</DialogDescription>
        </DialogHeader>
        <DialogBody>

          {/* Flyer preview area */}
          <div className="flex flex-col gap-4">
            <div className="aspect-square w-full overflow-hidden rounded-lg bg-muted">
              {isLoading && (
                <Skeleton className="h-full w-full" />
              )}
              {!isLoading && previewUrl && (
                <img
                  src={previewUrl}
                  alt={`Flyer para ${event.name}`}
                  className="h-full w-full object-cover"
                />
              )}
              {!isLoading && hasError && (
                <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
                  No se pudo generar el flyer. Intentá de nuevo.
                </div>
              )}
            </div>

            {/* Tagline input */}
            <FormProvider {...methods}>
              <form
                id="flyer-form"
                onSubmit={methods.handleSubmit(handleUpdate)}
                className="flex flex-col gap-3"
              >
                <InputField
                  name="tagline"
                  label={t('taglineLabel')}
                  placeholder={t('taglinePlaceholder')}
                  maxLength={50}
                />

                <Button
                  type="submit"
                  variant="outline"
                  disabled={isLoading}
                >
                  {t('updateButton')}
                </Button>
              </form>
            </FormProvider>

            {/* Tip text */}
            <p className="text-xs text-muted-foreground">{t('tipText')}</p>
          </div>

          {/* Hidden download anchor */}
          <a ref={downloadAnchorRef} className="hidden" aria-hidden="true" />

          <DialogFooter layout="actions">
            <ActionButton
              action="cancel"
              onClick={() => handleClose(false)}
              disabled={isLoading}
              iconOnlyOnMobile
              data-footer-align="start"
            />
            <Button
              type="button"
              variant="outline"
              onClick={handleDownload}
              disabled={isLoading || !previewUrl}
              startIcon={<Download className="size-4" />}
            >
              {t('downloadButton')}
            </Button>
            <Button
              type="button"
              onClick={handleShare}
              disabled={isLoading || !previewUrl}
              startIcon={<Share2 className="size-4" />}
            >
              {t('shareButton')}
            </Button>
          </DialogFooter>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
