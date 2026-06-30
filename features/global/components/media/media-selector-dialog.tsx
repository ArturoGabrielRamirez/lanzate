/**
 * MediaSelectorDialog
 *
 * A two-tab dialog that lets the authenticated user pick an avatar or banner
 * from their previously uploaded files ("Mis archivos") or from a curated
 * preset gallery ("Galería").
 *
 * Avatar gallery:  OAuth profile picture + 30 DiceBear styles seeded by email
 * Banner gallery:  8 curated preset images from BANNER_PRESETS
 *
 * Custom avatar limit: 4 uploads max — upload zone is disabled + warning shown
 * when the limit is reached.
 *
 * On confirm the `onSelect` callback receives the chosen URL; the parent
 * component is responsible for calling the appropriate update action.
 *
 * Components reused from `features/global/components/media/gallery/`:
 *  - `MediaUploadZone` — drag-and-drop / file-picker trigger
 *
 * Actions reused without modification:
 *  - `getUserMediaAction` — lists uploaded files
 *  - `deleteMediaAction` — removes a file from Storage
 *  - `uploadMediaAction` — uploads a new file to Storage
 */

'use client';

import { Check, Loader2, Trash2, TriangleAlert } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useEffect, useState, useTransition } from 'react';
import { toast } from 'sonner';

import { deleteMediaAction } from '@/features/global/actions/media/delete-media.action';
import { getUserMediaAction } from '@/features/global/actions/media/get-user-media.action';
import { uploadMediaAction } from '@/features/global/actions/media/upload-media.action';
import { Button } from '@/features/global/components/button/button';
import { MediaUploadZone } from '@/features/global/components/media/gallery/media-upload-zone';
import { BANNER_PRESETS } from '@/features/profile/constants/banner-presets.constants';
import type { MediaSelectorDialogProps } from '@/features/profile/types/media-selector.types';
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/features/shadcn/components/ui/dialog';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/features/shadcn/components/ui/tabs';
import { cn } from '@/features/shadcn/utils/cn';

// ─── DiceBear ────────────────────────────────────────────────────────────────

/** 30 DiceBear avatar styles supported by the v9.x API. */
const DICEBEAR_STYLES = [
  'adventurer',
  'adventurer-neutral',
  'avataaars',
  'avataaars-neutral',
  'big-ears',
  'big-ears-neutral',
  'big-smile',
  'bottts',
  'bottts-neutral',
  'croodles',
  'croodles-neutral',
  'dylan',
  'fun-emoji',
  'glass',
  'icons',
  'identicon',
  'initials',
  'lorelei',
  'lorelei-neutral',
  'micah',
  'miniavs',
  'notionists',
  'notionists-neutral',
  'open-peeps',
  'personas',
  'pixel-art',
  'pixel-art-neutral',
  'rings',
  'shapes',
  'thumbs',
] as const;

/** Maximum number of custom avatar uploads allowed per user. */
const AVATAR_UPLOAD_LIMIT = 4;

/** Build a DiceBear URL for a given style and email seed. */
function buildDicebearUrl(style: string, email: string): string {
  return `https://api.dicebear.com/9.x/${style}/svg?seed=${encodeURIComponent(email)}`;
}

// ─── Sub-component: Selectable image tile ────────────────────────────────────

interface SelectableTileProps {
  url: string
  alt: string
  isSelected: boolean
  isAvatar?: boolean
  onSelect: (url: string) => void
  onDelete?: (url: string) => void
  deleting?: boolean
}

function SelectableTile({
  url,
  alt,
  isSelected,
  isAvatar = false,
  onSelect,
  onDelete,
  deleting,
}: SelectableTileProps) {
  return (
    <div className="relative group">
      <button
        type="button"
        onClick={() => onSelect(url)}
        className={cn(
          'relative block w-full overflow-hidden rounded-lg border-2 transition-all',
          isAvatar ? 'aspect-square' : 'aspect-video',
          isSelected
            ? 'border-primary ring-2 ring-primary ring-offset-2 ring-offset-background'
            : 'border-transparent hover:border-muted-foreground/40',
        )}
        aria-pressed={isSelected}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={url}
          alt={alt}
          className="w-full h-full object-cover bg-muted"
          loading="lazy"
        />

        {isSelected && (
          <span className="pointer-events-none absolute top-1 right-1 flex h-5 w-5 items-center justify-center rounded-full bg-primary text-primary-foreground shadow">
            <Check className="h-3 w-3" />
          </span>
        )}
      </button>

      {onDelete && (
        <button
          type="button"
          onClick={() => onDelete(url)}
          disabled={deleting}
          className="absolute top-1 left-1 hidden h-6 w-6 items-center justify-center rounded-full bg-destructive/80 text-white opacity-0 transition-opacity group-hover:opacity-100 group-hover:flex disabled:pointer-events-none"
          aria-label="Delete"
        >
          {deleting ? (
            <Loader2 className="h-3 w-3 animate-spin" />
          ) : (
            <Trash2 className="h-3 w-3" />
          )}
        </button>
      )}
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export function MediaSelectorDialog({
  open,
  onOpenChange,
  mode,
  userId,
  userEmail,
  oauthAvatarUrl,
  currentUrl,
  onSelect,
}: MediaSelectorDialogProps) {
  const t = useTranslations('global.mediaSelector');

  // ── State ──────────────────────────────────────────────────────────────────
  const [uploadedUrls, setUploadedUrls] = useState<string[]>([]);
  const [loadingFiles, setLoadingFiles] = useState(false);
  const [selectedUrl, setSelectedUrl] = useState<string | null>(currentUrl ?? null);
  const [deletingUrl, setDeletingUrl] = useState<string | null>(null);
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

  /** Upload a new file via the reusable uploadMediaAction server action. */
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

  /** Delete an uploaded file via the reusable deleteMediaAction server action. */
  function handleDelete(url: string) {
    setDeletingUrl(url);
    startTransition(async () => {
      const result = await deleteMediaAction({ url, uploadType });
      setDeletingUrl(null);

      if (result.hasError) {
        toast.error(result.message);
        return;
      }

      setUploadedUrls((prev) => prev.filter((u) => u !== url));
      if (selectedUrl === url) setSelectedUrl(null);
    });
  }

  /** Call the parent's onSelect with the confirmed URL and close the dialog. */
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

  // ── Title ─────────────────────────────────────────────────────────────────
  const title = isAvatarMode ? t('avatarTitle') : t('bannerTitle');

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl max-h-[90vh] flex flex-col gap-0 p-0">
        <DialogHeader className="px-6 pt-6 pb-4">
          <DialogTitle>{title}</DialogTitle>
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
            {/* Upload limit warning for avatars */}
            {atAvatarLimit && (
              <div className="mb-4 flex items-start gap-2 rounded-lg border border-warning/30 bg-warning/10 p-3 text-sm text-warning-foreground">
                <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
                <span className="text-amber-700 dark:text-amber-400">
                  {t('avatarLimitWarning')}
                </span>
              </div>
            )}

            {/* Upload zone — hidden for banners if no limit, shown for avatars unless at limit */}
            {!atAvatarLimit && (
              <div className="mb-4">
                {isUploading ? (
                  <div className="flex items-center justify-center gap-2 rounded-lg border border-dashed border-muted-foreground/25 p-6 text-sm text-muted-foreground">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    {t('uploading')}
                  </div>
                ) : (
                  <MediaUploadZone
                    onFilesSelected={handleFilesSelected}
                    accept={['image/jpeg', 'image/jpg', 'image/png', 'image/webp']}
                    multiple={false}
                    maxItems={isAvatarMode ? AVATAR_UPLOAD_LIMIT : undefined}
                    currentCount={uploadedUrls.length}
                  />
                )}
              </div>
            )}

            {/* File grid */}
            {loadingFiles ? (
              <div className="flex items-center justify-center gap-2 py-8 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                {t('loadingFiles')}
              </div>
            ) : uploadedUrls.length === 0 ? (
              <p className="py-6 text-center text-sm text-muted-foreground">
                {t('noFilesUploaded')}
              </p>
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
                    onDelete={handleDelete}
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
                {/* OAuth profile picture */}
                {oauthAvatarUrl && (
                  <div className="mb-4">
                    <p className="mb-2 text-xs font-medium text-muted-foreground uppercase tracking-wide">
                      {t('oauthAvatar')}
                    </p>
                    <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
                      <SelectableTile
                        url={oauthAvatarUrl}
                        alt="OAuth profile picture"
                        isSelected={selectedUrl === oauthAvatarUrl}
                        isAvatar
                        onSelect={setSelectedUrl}
                      />
                    </div>
                  </div>
                )}

                {/* DiceBear presets */}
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
              /* Banner presets grid */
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
                    <p className="mt-1 text-center text-xs text-muted-foreground truncate">
                      {preset.label}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </TabsContent>
        </Tabs>

        {/* ── Footer: preview + confirm ─────────────────────────────────── */}
        <DialogFooter className="flex-row items-center justify-between gap-3 border-t px-6 py-4">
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

          <Button
            type="button"
            onClick={handleConfirm}
            disabled={!selectedUrl || isPending}
            className="shrink-0"
          >
            {isPending ? (
              <Loader2 className="mr-2 h-4 w-4 animate-spin" />
            ) : null}
            {t('confirm')}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
