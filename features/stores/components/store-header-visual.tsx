/**
 * Store Header Visual Component
 *
 * Visual adapter that maps a Store record to EntityBanner props.
 * Receives store data via props (no data fetching).
 * Used by StoreHeaderBar which handles data fetching.
 *
 * When isOwner=true, hover overlays on the logo and cover image
 * allow inline media editing via useMediaManager + ImageEditorDialog.
 * A re-crop icon button is also shown adjacent to each image so the owner
 * can adjust the non-destructive crop coordinates without re-uploading.
 */

"use client";

import { motion, useScroll, useSpring, useTransform } from "framer-motion";
import { Crop, Store as StoreIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, useTransition } from "react";
import { toast } from "sonner";

import { Badge } from "@/features/global/components/badge/badge";
import { Button } from "@/features/global/components/button/button";
import { EntityBanner } from "@/features/global/components/entity-banner/entity-banner";
import { CameraDialog } from "@/features/global/components/media/camera/camera-dialog";
import { ImageEditorDialog } from "@/features/global/components/media/editor/image-editor-dialog";
import { Text } from "@/features/global/components/typography/text/text";
import { Title } from "@/features/global/components/typography/title/title";
import { useMediaManager } from "@/features/global/hooks/media/use-media-manager";
import { MEDIA_CONFIGS } from "@/features/global/types/media.types";
import { updateStoreMediaAction } from "@/features/stores/actions/update-store-media.action";
import { StoreHeaderToolbar } from "@/features/stores/components/store-header-toolbar";
import { StoreMediaPickerDialog } from "@/features/stores/components/store-media-picker-dialog";
import type {
  StoreHeaderVisualProps,
  StoreMediaPickerMethod,
  StoreMediaPickerType,
} from "@/features/stores/types";
import { fetchAsFile } from "@/features/stores/utils/fetch-as-file";

const LOGO_CONFIG = MEDIA_CONFIGS["store-logo"];
const BANNER_CONFIG = MEDIA_CONFIGS["store-banner"];

export function StoreHeaderVisual({
  store,
  isOwner = true,
  subdomain,
}: StoreHeaderVisualProps) {
  const pathname = usePathname();
  const productIdMatch = pathname.match(/\/products\/([^/]+)(?:\/|$)/);
  const productId = productIdMatch?.[1];
  const variantIdMatch = pathname.match(/\/variants\/([^/]+)(?:\/|$)/);
  const variantId = variantIdMatch?.[1];
  const t = useTranslations("store.header");
  const tMedia = useTranslations("store.media");
  const compactOnScrollThreshold = 48;

  const { scrollY } = useScroll();
  const rawProgress = useTransform(
    scrollY,
    [0, compactOnScrollThreshold],
    [0, 1],
    { clamp: true },
  );
  const progress = useSpring(rawProgress, {
    stiffness: 600,
    damping: 15,
    mass: 0.5,
  });

  const titleScale = useTransform(progress, [0, 1], [1, 0.85]);
  const titleY = useTransform(progress, [0, 1], [0, 5]);

  const ownerBadgeOpacity = useTransform(progress, [0, 0.55, 1], [1, 1, 0]);
  const ownerBadgeScale = useTransform(progress, [0, 1], [1, 0.85]);
  const ownerBadgeMaxWidth = useTransform(progress, [0, 1], [160, 0]);

  const descriptionOpacity = useTransform(progress, [0, 0.6, 1], [1, 1, 0]);
  const descriptionMaxHeight = useTransform(progress, [0, 1], [24, 0]);

  const initials = store.name
    .split(" ")
    .map((word) => word[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  // ── Inline media editing ───────────────────────────────────────────────────
  // Hooks are always called (React rules of hooks); isOwner gates only the UI.
  const [, startTransition] = useTransition();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerType, setPickerType] = useState<StoreMediaPickerType>("logo");
  const [pendingLogoEditFile, setPendingLogoEditFile] = useState<File | null>(
    null,
  );
  const [pendingBannerEditFile, setPendingBannerEditFile] =
    useState<File | null>(null);

  // ── Re-crop dialog state ───────────────────────────────────────────────────
  const [logoCropDialogOpen, setLogoCropDialogOpen] = useState(false);
  const [bannerCropDialogOpen, setBannerCropDialogOpen] = useState(false);

  const logoInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);

  const logoManager = useMediaManager({
    mediaConfig: LOGO_CONFIG,
    entityId: store.id,
    maxItems: 1,
    enableCamera: true,
    enableEditor: true,
    initialItems: [],
  });

  const bannerManager = useMediaManager({
    mediaConfig: BANNER_CONFIG,
    entityId: store.id,
    maxItems: 1,
    enableCamera: true,
    enableEditor: true,
    initialItems: [],
  });

  const handleLogoEditorComplete = (editedFile: File) => {
    if (logoManager.editorTarget)
      logoManager.removeItem(logoManager.editorTarget.id);
    logoManager.setEditorOpen(false);
    logoManager.addFiles([editedFile]);
  };

  const handleBannerEditorComplete = (editedFile: File) => {
    if (bannerManager.editorTarget)
      bannerManager.removeItem(bannerManager.editorTarget.id);
    bannerManager.setEditorOpen(false);
    bannerManager.addFiles([editedFile]);
  };

  const handleOpenPicker = (type: StoreMediaPickerType) => {
    setPickerType(type);
    setPickerOpen(true);
  };

  const handlePickerMethod = async (method: StoreMediaPickerMethod) => {
    const manager = pickerType === "logo" ? logoManager : bannerManager;
    const inputRef = pickerType === "logo" ? logoInputRef : bannerInputRef;
    if (method === "upload") {
      inputRef.current?.click();
    } else if (method === "camera") {
      manager.openCamera();
    } else if (method === "edit") {
      const currentUrl =
        pickerType === "logo" ? store.logoUrl : store.coverImage;
      if (!currentUrl) return;
      try {
        const filename = pickerType === "logo" ? "logo.jpg" : "cover.jpg";
        const file = await fetchAsFile(currentUrl, filename);
        if (pickerType === "logo") {
          setPendingLogoEditFile(file);
        } else {
          setPendingBannerEditFile(file);
        }
      } catch {
        toast.error(tMedia("updateError"));
      }
    }
  };

  // Watch for uploaded logo and persist via action
  const uploadedLogo = logoManager.items.find((i) => i.status === "uploaded");
  useEffect(() => {
    if (!uploadedLogo?.url) return;
    startTransition(async () => {
      const result = await updateStoreMediaAction(store.id, {
        logoUrl: uploadedLogo.url,
      });
      if (result.hasError) {
        toast.error(tMedia("updateError"));
      } else {
        toast.success(tMedia("logoUpdated"));
        logoManager.removeItem(uploadedLogo.id);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uploadedLogo?.url]);

  // Watch for uploaded banner and persist via action
  const uploadedBanner = bannerManager.items.find(
    (i) => i.status === "uploaded",
  );
  useEffect(() => {
    if (!uploadedBanner?.url) return;
    startTransition(async () => {
      const result = await updateStoreMediaAction(store.id, {
        coverImage: uploadedBanner.url,
      });
      if (result.hasError) {
        toast.error(tMedia("updateError"));
      } else {
        toast.success(tMedia("coverUpdated"));
        bannerManager.removeItem(uploadedBanner.id);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uploadedBanner?.url]);

  // ── Re-crop handlers ───────────────────────────────────────────────────────

  const handleLogoCropComplete = (coords: import("@/features/global/types/media.types").CropCoords) => {
    startTransition(async () => {
      const result = await updateStoreMediaAction(store.id, { logoCrop: coords });
      if (result.hasError) {
        toast.error(tMedia("updateError"));
      } else {
        toast.success(tMedia("logoUpdated"));
      }
    });
  };

  const handleBannerCropComplete = (coords: import("@/features/global/types/media.types").CropCoords) => {
    startTransition(async () => {
      const result = await updateStoreMediaAction(store.id, { bannerCrop: coords });
      if (result.hasError) {
        toast.error(tMedia("updateError"));
      } else {
        toast.success(tMedia("coverUpdated"));
      }
    });
  };

  // ── Title / Description nodes ──────────────────────────────────────────────
  const titleNode = (
    <div className="flex flex-wrap items-end gap-2">
      <motion.div
        className="origin-left truncate"
        style={{ scale: titleScale, y: titleY }}
      >
        <Title
          size="lg"
          className="border-none leading-tight pb-0 truncate mb-0"
        >
          {store.name}
        </Title>
      </motion.div>
      {isOwner ? (
        <motion.div
          className="overflow-hidden"
          style={{
            opacity: ownerBadgeOpacity,
            scale: ownerBadgeScale,
            maxWidth: ownerBadgeMaxWidth,
          }}
        >
          <Badge variant="outline" size="sm" tooltip={t("ownerTooltip")}>
            <Text size="xs" className="text-primary">
              {t("ownerBadge")}
            </Text>
          </Badge>
        </motion.div>
      ) : null}
    </div>
  );

  const descriptionNode = (
    <motion.div
      style={{
        opacity: descriptionOpacity,
        maxHeight: descriptionMaxHeight,
        overflow: "hidden",
      }}
    >
      <Text
        size="xs"
        className="truncate leading-snug text-muted-foreground/90"
      >
        {store.description ?? t("noDescription")}
      </Text>
    </motion.div>
  );

  return (
    <header className="sticky top-0 z-10">
      {/* Hidden file inputs for programmatic file selection */}
      {isOwner && (
        <>
          <input
            ref={logoInputRef}
            type="file"
            accept={LOGO_CONFIG.accept.join(",")}
            className="sr-only"
            aria-hidden="true"
            tabIndex={-1}
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              if (files.length > 0) logoManager.addFiles(files);
              // Reset value so the same file can be selected again
              e.target.value = "";
            }}
          />
          <input
            ref={bannerInputRef}
            type="file"
            accept={BANNER_CONFIG.accept.join(",")}
            className="sr-only"
            aria-hidden="true"
            tabIndex={-1}
            onChange={(e) => {
              const files = Array.from(e.target.files ?? []);
              if (files.length > 0) bannerManager.addFiles(files);
              e.target.value = "";
            }}
          />
        </>
      )}

      <EntityBanner
        size="base"
        avatarPosition="inside"
        avatarSrc={store.logoUrl ?? undefined}
        avatarAlt={store.name}
        avatarFallback={initials || <StoreIcon className="h-10 w-10" />}
        coverSrc={store.coverImage ?? undefined}
        coverAlt={`${store.name} cover`}
        titleNode={titleNode}
        descriptionNode={descriptionNode}
        actions={
          <StoreHeaderToolbar
            store={store}
            isOwner={isOwner}
            productId={productId}
            variantId={variantId}
            subdomain={subdomain}
            onEditCover={isOwner ? () => handleOpenPicker("cover") : undefined}
          />
        }
        autoCompactOnScroll
        compactOnScrollThreshold={compactOnScrollThreshold}
        innerClassName="container mx-auto"
        className="rounded-none group"
        bannerClassName="rounded-none border-x-0 border-t-0"
        onEditAvatar={isOwner ? () => handleOpenPicker("logo") : undefined}
      />

      {/* Re-crop buttons — shown as floating action buttons adjacent to images when owner */}
      {isOwner && store.logoUrl && (
        <Button
          variant="secondary"
          size="icon"
          className="absolute bottom-2 left-2 z-20 h-6 w-6 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
          onClick={() => setLogoCropDialogOpen(true)}
          aria-label="Recortar logo"
          tooltip="Recortar logo"
          type="button"
        >
          <Crop className="h-3 w-3" />
        </Button>
      )}

      {isOwner && store.coverImage && (
        <Button
          variant="secondary"
          size="icon"
          className="absolute top-2 left-2 z-20 h-7 w-7 rounded-full opacity-0 group-hover:opacity-100 transition-opacity"
          onClick={() => setBannerCropDialogOpen(true)}
          aria-label="Recortar portada"
          tooltip="Recortar portada"
          type="button"
        >
          <Crop className="h-3.5 w-3.5" />
        </Button>
      )}

      {/* Logo image editor dialog (destructive path — new upload) */}
      {isOwner && logoManager.editorTarget?.file && (
        <ImageEditorDialog
          open={logoManager.editorOpen}
          onOpenChange={logoManager.setEditorOpen}
          imageFile={logoManager.editorTarget.file}
          onEditComplete={handleLogoEditorComplete}
          aspectRatio={LOGO_CONFIG.aspectRatio}
          enableCrop
          enableBackgroundRemoval
        />
      )}

      {/* Logo re-crop dialog (non-destructive path — existing URL) */}
      {isOwner && store.logoUrl && (
        <ImageEditorDialog
          open={logoCropDialogOpen}
          onOpenChange={setLogoCropDialogOpen}
          imageFile={null}
          onEditComplete={() => {}}
          imageUrl={store.logoUrl}
          enableNonDestructiveCrop
          onCropCoordsComplete={handleLogoCropComplete}
          aspectRatio={LOGO_CONFIG.aspectRatio}
        />
      )}

      {/* Media method picker */}
      {isOwner && (
        <StoreMediaPickerDialog
          open={pickerOpen}
          onOpenChange={setPickerOpen}
          mediaType={pickerType}
          currentImageUrl={
            pickerType === "logo" ? store.logoUrl : store.coverImage
          }
          onMethodSelect={handlePickerMethod}
        />
      )}

      {/* Camera dialogs */}
      {isOwner && (
        <>
          <CameraDialog
            open={logoManager.cameraOpen}
            onOpenChange={logoManager.setCameraOpen}
            onCapture={(file) => logoManager.addFiles([file])}
            maxWidth={LOGO_CONFIG.maxWidth}
            maxHeight={LOGO_CONFIG.maxHeight}
            quality={LOGO_CONFIG.quality}
          />
          <CameraDialog
            open={bannerManager.cameraOpen}
            onOpenChange={bannerManager.setCameraOpen}
            onCapture={(file) => bannerManager.addFiles([file])}
            maxWidth={BANNER_CONFIG.maxWidth}
            maxHeight={BANNER_CONFIG.maxHeight}
            quality={BANNER_CONFIG.quality}
          />
        </>
      )}

      {/* Banner image editor dialog (destructive path — new upload) */}
      {isOwner && bannerManager.editorTarget?.file && (
        <ImageEditorDialog
          open={bannerManager.editorOpen}
          onOpenChange={bannerManager.setEditorOpen}
          imageFile={bannerManager.editorTarget.file}
          onEditComplete={handleBannerEditorComplete}
          aspectRatio={BANNER_CONFIG.aspectRatio}
          enableCrop
          enableBackgroundRemoval={false}
        />
      )}

      {/* Banner re-crop dialog (non-destructive path — existing URL) */}
      {isOwner && store.coverImage && (
        <ImageEditorDialog
          open={bannerCropDialogOpen}
          onOpenChange={setBannerCropDialogOpen}
          imageFile={null}
          onEditComplete={() => {}}
          imageUrl={store.coverImage}
          enableNonDestructiveCrop
          onCropCoordsComplete={handleBannerCropComplete}
          aspectRatio={BANNER_CONFIG.aspectRatio}
        />
      )}

      {/* Pending edit dialogs (edit current image flow) */}
      {isOwner && pendingLogoEditFile && (
        <ImageEditorDialog
          open={!!pendingLogoEditFile}
          onOpenChange={(open) => !open && setPendingLogoEditFile(null)}
          imageFile={pendingLogoEditFile}
          onEditComplete={(file) => {
            setPendingLogoEditFile(null);
            logoManager.addFiles([file]);
          }}
          aspectRatio={LOGO_CONFIG.aspectRatio}
          enableCrop
          enableBackgroundRemoval
        />
      )}
      {isOwner && pendingBannerEditFile && (
        <ImageEditorDialog
          open={!!pendingBannerEditFile}
          onOpenChange={(open) => !open && setPendingBannerEditFile(null)}
          imageFile={pendingBannerEditFile}
          onEditComplete={(file) => {
            setPendingBannerEditFile(null);
            bannerManager.addFiles([file]);
          }}
          aspectRatio={BANNER_CONFIG.aspectRatio}
          enableCrop
          enableBackgroundRemoval={false}
        />
      )}
    </header>
  );
}
