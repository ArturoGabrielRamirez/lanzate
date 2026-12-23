'use client';

import { TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { deleteMediaAction } from '@/features/global/actions/media/delete-media.action';
import { getUserMediaAction } from '@/features/global/actions/media/get-user-media.action';
import { uploadMediaAction } from '@/features/global/actions/media/upload-media.action';
import { ActionButton } from '@/features/global/components/button/action-button';
import { CancelButton } from '@/features/global/components/button/cancel-button';
import { ConfirmDialog } from '@/features/global/components/dialog/confirm-dialog';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/features/global/components/dialog/dialog';
import { MediaUploadZone } from '@/features/global/components/media/gallery/media-upload-zone';
import { SelectableTile } from '@/features/global/components/media/gallery/selectable-tile';
import { Spinner } from '@/features/global/components/spinner/spinner';
import { Text } from '@/features/global/components/typography/text/text';
import { Typography } from '@/features/global/components/typography/typography/typography';
import { AVATAR_UPLOAD_LIMIT, DICEBEAR_STYLES } from '@/features/global/constants/dicebear.constants';
import { buildDicebearUrl } from '@/features/global/utils/dicebear';
import { BANNER_PRESETS } from '@/features/profile/constants/banner-presets.constants';
import type { MediaSelectorDialogProps } from '@/features/profile/types/media-selector.types';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/features/shadcn/components/ui/tabs';
import { cn } from '@/features/shadcn/utils/cn';

export function MediaSelectorDialog({
  open,
  onOpenChange,
  mode,
  userId,
  userEmail,
  oauthAvatars,
  currentUrl,
  onSelect,
}: MediaSelectorDialogProps) {
  const t = useTranslations('global.mediaSelector');

  // ── State ──────────────────────────────────────────────────────────────────
  const [uploadedUrls, setUploadedUrls] = useState<string[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [selectedUrl, setSelectedUrl] = useState<string | null>(currentUrl ?? null);
  const [deletingUrl, setDeletingUrl] = useState<string | null>(null);
  const [pendingDeleteUrl, setPendingDeleteUrl] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  const [isUploading, setIsUploading] = useState(false);

  const uploadType = mode === 'avatar' ? 'user-avatar' : 'user-banner';
  const isAvatarMode = mode === 'avatar';
  const atAvatarLimit = isAvatarMode && uploadedUrls.length >= AVATAR_UPLOAD_LIMIT;

  // ── Load uploaded files when dialog opens ──────────────────────────────────
  useEffect(() => {
    if (!open) return;

    setLoadingFiles(true);
    getUserMediaAction({ uploadType, entityId: userId })
      .then((result) => {
        if (!result.hasError && result.payload) {
          setUploadedUrls(result.payload.urls);
        }
      })
      .finally(() => setLoadingFiles(false));
  }, [open, uploadType, userId]);

  // ── Reset selection when dialog closes ────────────────────────────────────
  useEffect(() => {
    if (!open) setSelectedUrl(currentUrl ?? null);
  }, [open, currentUrl]);

  // ── Handlers ───────────────────────────────────────────────────────────────

  async function handleFilesSelected(files: File[]) {
    const file = files[0];
    if (!file) return;

    setIsUploading(true);
    const formData = new FormData();
    formData.set('file', file);
    formData.set('uploadType', uploadType);
    formData.set('entityId', userId);

    const result = await uploadMediaAction(formData);
    setIsUploading(false);

    if (result.hasError || !result.payload) {
      toast.error(result.message);
      return;
    }

    const newUrl = result.payload.url;
    setUploadedUrls((prev) => [newUrl, ...prev]);
    setSelectedUrl(newUrl);
  }

  function handleDelete(url: string) {
    setDeletingUrl(url);
    startTransition(async () => {
      const result = await deleteMediaAction({ url, uploadType });
      setDeletingUrl(null);
      setPendingDeleteUrl(null);

      if (result.hasError) {
        toast.error(result.message);
        return;
      }

      setUploadedUrls((prev) => prev.filter((u) => u !== url));
      if (selectedUrl === url) setSelectedUrl(null);
    });
  }

  function handleConfirm() {
    if (!selectedUrl) return;
    onSelect(selectedUrl);
    onOpenChange(false);
  }

  // ── DiceBear URLs (generated client-side, no server request) ──────────────
  const dicebearUrls = DICEBEAR_STYLES.map((style) => ({
    style,
    url: buildDicebearUrl(style, userEmail),
  }));

  const title = isAvatarMode ? t('avatarTitle') : t('bannerTitle');

  return (
    <Dialog responsive="drawer-mobile" open={open} onOpenChange={onOpenChange}>
      {/* No padding of its own (each part has px-6): the footer lines up through the gutter vars */}
      <DialogContent size="xl" scroll="own" className="gap-0 p-0 [--dialog-bleed:0px] [--dialog-gutter:1.5rem]">
        <DialogHeader className="px-6 pt-6 pb-4">
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{t('description')}</DialogDescription>
        </DialogHeader>

        <Tabs defaultValue="my-files" className="flex flex-col min-h-0 flex-1">
          <TabsList className="mx-6 mb-4 w-auto self-start">
            <TabsTrigger value="my-files">{t('myFilesTab')}</TabsTrigger>
            <TabsTrigger value="gallery">{t('galleryTab')}</TabsTrigger>
          </TabsList>

          {/* ── "Mis archivos" tab ─────────────────────────────────────── */}
          <TabsContent
            value="my-files"
            className="px-6 overflow-y-auto flex-1 mt-0"
          >
            {atAvatarLimit && (
              <div className="mb-4 flex items-start gap-2 rounded-lg border border-warning/30 bg-warning/10 p-3 text-sm text-warning-foreground">
                <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                <span className="text-amber-700 dark:text-amber-400">
                  {t('avatarLimitWarning')}
                </span>
              </div>
            )}

            {!atAvatarLimit && (
              <div className="mb-4">
                {isUploading ? (
                  <div className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-muted-foreground/25 p-6 text-sm text-muted-foreground">
                    <Spinner size="sm" />
                    {t('uploading')}
                  </div>
                ) : (
                  <MediaUploadZone
                    onFilesSelected={handleFilesSelected}
                    accept={['image/jpeg', 'image/png', 'image/webp']}
                    multiple={false}
                    maxItems={isAvatarMode ? AVATAR_UPLOAD_LIMIT : undefined}
                    currentCount={uploadedUrls.length}
                  />
                )}
              </div>
            )}

            {loadingFiles ? (
              <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
                <Spinner size="sm" />
                {t('loadingFiles')}
              </div>
            ) : uploadedUrls.length === 0 ? (
              <Text size="xs" align="center" className="py-6">
                {t('noFilesUploaded')}
              </Text>
            ) : (
              <div
                className={cn(
                  'grid gap-2',
                  isAvatarMode
                    ? 'grid-cols-3 sm:grid-cols-4'
                    : 'grid-cols-1 sm:grid-cols-2',
                )}
              >
                {uploadedUrls.map((url) => (
                  <SelectableTile
                    key={url}
                    url={url}
                    alt="Uploaded file"
                    isSelected={selectedUrl === url}
                    isAvatar={isAvatarMode}
                    onSelect={setSelectedUrl}
                    onDelete={setPendingDeleteUrl}
                    deleting={deletingUrl === url && isPending}
                  />
                ))}
              </div>
            )}
          </TabsContent>

          {/* ── "Galería" tab ──────────────────────────────────────────── */}
          <TabsContent
            value="gallery"
            className="px-6 overflow-y-auto flex-1 mt-0"
          >
            {isAvatarMode ? (
              <>
                {/* One labelled tile per connected OAuth provider */}
                {oauthAvatars && oauthAvatars.length > 0 && (
                  <div className="mb-4">
                    {oauthAvatars.map((avatar) => (
                      <div key={avatar.provider} className="mb-4 last:mb-0">
                        <Typography as="p" variant="eyebrow" weight="medium" className="mb-2 text-xs">
                          {avatar.provider.charAt(0).toUpperCase() + avatar.provider.slice(1)}
                        </Typography>
                        <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                          <SelectableTile
                            url={avatar.url}
                            imageSrc={avatar.displayUrl}
                            alt={`${avatar.provider.charAt(0).toUpperCase() + avatar.provider.slice(1)} profile picture`}
                            isSelected={selectedUrl === avatar.url}
                            isAvatar
                            onSelect={setSelectedUrl}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                  {dicebearUrls.map(({ style, url }) => (
                    <SelectableTile
                      key={style}
                      url={url}
                      alt={`DiceBear ${style} avatar`}
                      isSelected={selectedUrl === url}
                      isAvatar
                      onSelect={setSelectedUrl}
                    />
                  ))}
                </div>
              </>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {BANNER_PRESETS.map((preset) => (
                  <div key={preset.id}>
                    <SelectableTile
                      url={preset.url}
                      alt={preset.label}
                      isSelected={selectedUrl === preset.url}
                      isAvatar={false}
                      onSelect={setSelectedUrl}
                    />
                    <Text size="caption" align="center" truncate className="mt-1">
                      {preset.label}
                    </Text>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>

        {/* ── Footer: preview on the left, Cancel + Use on the right ───────── */}
        <DialogFooter
          start={
            <>
              {selectedUrl ? (
                <div className="flex items-center gap-2 min-w-0">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={selectedUrl}
                    alt="Selected preview"
                    className={cn(
                      'shrink-0 rounded-md object-cover border bg-muted',
                      isAvatarMode ? 'h-10 w-10' : 'h-8 w-14',
                    )}
                  />
                  <span className="truncate text-sm text-muted-foreground">
                    {t('selectToPreview')}
                  </span>
                </div>
              ) : (
                <span className="text-sm text-muted-foreground">
                  {t('selectToPreview')}
                </span>
              )}
            </>
          }
        >
          <CancelButton onClick={() => onOpenChange(false)} disabled={isPending} />
          <ActionButton action="confirm" label={t('confirm')} onClick={handleConfirm} disabled={!selectedUrl} isLoading={isPending} />
        </DialogFooter>
      </DialogContent>

      <ConfirmDialog
        open={pendingDeleteUrl !== null}
        onOpenChange={(isOpen) => {
          if (!isOpen) setPendingDeleteUrl(null);
        }}
        title={t('deleteConfirmTitle')}
        description={t('deleteConfirmDescription')}
        confirmLabel={t('deleteConfirmAction')} confirmAction="delete"
        variant="destructive"
        isPending={isPending}
        onConfirm={() => {
          if (pendingDeleteUrl) handleDelete(pendingDeleteUrl);
        }}
      />
    </Dialog>
  );
}
