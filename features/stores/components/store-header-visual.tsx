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
import { usePathname, useRouter } from "next/navigation";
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
import type { CropCoords } from "@/features/global/types/media.types";
import { updateStoreMediaAction } from "@/features/stores/actions/update-store-media.action";
import { StoreHeaderToolbar } from "@/features/stores/components/store-header-toolbar";
import { StoreMediaPickerDialog } from "@/features/stores/components/store-media-picker-dialog";
import type {
  StoreHeaderVisualProps,
  StoreMediaPickerMethod,
  StoreMediaPickerType,
} from "@/features/stores/types";
import { deleteReplacedStoreImage } from "@/features/stores/utils/delete-replaced-store-image";

const LOGO_CONFIG = MEDIA_CONFIGS["store-logo"];
const BANNER_CONFIG = MEDIA_CONFIGS["store-banner"];

function parseCropCoords(value: unknown): CropCoords | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  if (typeof v.x !== "number" || typeof v.y !== "number" || typeof v.width !== "number" || typeof v.height !== "number" || typeof v.scale !== "number") return null;
  return { x: v.x, y: v.y, width: v.width, height: v.height, scale: v.scale };
}

export function StoreHeaderVisual({
  store,
  isOwner = true,
  subdomain,
  notificationsData,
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
  const router = useRouter();
  const [pickerOpen, setPickerOpen] = useState(false);
  const [pickerType, setPickerType] = useState<StoreMediaPickerType>("logo");

  // ── Re-crop dialog state ───────────────────────────────────────────────────
  // pendingCropUrl holds a freshly uploaded URL before the store prop refreshes,
  // so the non-destructive crop dialog opens immediately after upload.
  const [logoCropDialogOpen, setLogoCropDialogOpen] = useState(false);
  const [bannerCropDialogOpen, setBannerCropDialogOpen] = useState(false);
  const [pendingLogoCropUrl, setPendingLogoCropUrl] = useState<string | null>(null);
  const [pendingBannerCropUrl, setPendingBannerCropUrl] = useState<string | null>(null);

  const logoInputRef = useRef<HTMLInputElement>(null);
  const bannerInputRef = useRef<HTMLInputElement>(null);

  // enableEditor: false — original file uploads directly so the URL is preserved.
  // The non-destructive crop dialog opens automatically after the upload is saved.
  const logoManager = useMediaManager({
    mediaConfig: LOGO_CONFIG,
    entityId: store.id,
    maxItems: 1,
    enableCamera: true,
    enableEditor: false,
    initialItems: [],
  });

  const bannerManager = useMediaManager({
    mediaConfig: BANNER_CONFIG,
    entityId: store.id,
    maxItems: 1,
    enableCamera: true,
    enableEditor: false,
    initialItems: [],
  });

  const handleOpenPicker = (type: StoreMediaPickerType) => {
    setPickerType(type);
    setPickerOpen(true);
  };

  const handlePickerMethod = (method: StoreMediaPickerMethod) => {
    const manager = pickerType === "logo" ? logoManager : bannerManager;
    const inputRef = pickerType === "logo" ? logoInputRef : bannerInputRef;
    if (method === "upload") {
      inputRef.current?.click();
    } else if (method === "camera") {
      manager.openCamera();
    } else if (method === "edit") {
      // Open non-destructive crop directly — no need to fetch the file
      if (pickerType === "logo") {
        setLogoCropDialogOpen(true);
      } else {
        setBannerCropDialogOpen(true);
      }
      setPickerOpen(false);
    }
  };

  // Watch for uploaded logo and persist via action, then open non-destructive crop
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
        // The new logo is the store's now: out of the list without deleting it, and the old one goes
        logoManager.discardItem(uploadedLogo.id);
        void deleteReplacedStoreImage(store.logoUrl, uploadedLogo.url, "store-logo");
        setPendingLogoCropUrl(uploadedLogo.url);
        setLogoCropDialogOpen(true);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uploadedLogo?.url]);

  // Watch for uploaded banner and persist via action, then open non-destructive crop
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
        bannerManager.discardItem(uploadedBanner.id);
        void deleteReplacedStoreImage(store.coverImage, uploadedBanner.url, "store-banner");
        setPendingBannerCropUrl(uploadedBanner.url);
        setBannerCropDialogOpen(true);
      }
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [uploadedBanner?.url]);

  // ── Re-crop handlers ───────────────────────────────────────────────────────

  const handleLogoCropComplete = (coords: import("@/features/global/types/media.types").CropCoords) => {
    setLogoCropDialogOpen(false);
    setPendingLogoCropUrl(null);
    startTransition(async () => {
      const result = await updateStoreMediaAction(store.id, { logoCrop: coords });
      if (result.hasError) toast.error(tMedia("updateError"));
      else { toast.success(tMedia("logoUpdated")); router.refresh(); }
    });
  };

  const handleBannerCropComplete = (coords: import("@/features/global/types/media.types").CropCoords) => {
    setBannerCropDialogOpen(false);
    setPendingBannerCropUrl(null);
    startTransition(async () => {
      const result = await updateStoreMediaAction(store.id, { bannerCrop: coords });
      if (result.hasError) toast.error(tMedia("updateError"));
      else { toast.success(tMedia("coverUpdated")); router.refresh(); }
    });
  };

  // ── Title / Description nodes ──────────────────────────────────────────────
  const titleNode = (
    // One row that never wraps: when the toolbar leaves little room, the name is cut with an
    // ellipsis (min-w-0) and the badges keep their size (shrink-0) instead of dropping under it
    <div className="flex items-end gap-2">
      <motion.div
        className="min-w-0 origin-left truncate"
        style={{ scale: titleScale, y: titleY }}
      >
        <Title
          size="lg"
          className="border-none leading-none pb-0 truncate mb-0"
        >
          {store.name}
        </Title>
      </motion.div>
      {isOwner ? (
        <motion.div
          className="shrink-0 overflow-hidden"
          style={{
            opacity: ownerBadgeOpacity,
            scale: ownerBadgeScale,
            maxWidth: ownerBadgeMaxWidth,
          }}
        >
          <Badge variant="outline" size="sm" tooltip={t("ownerTooltip")}>
            {t("ownerBadge")}
          </Badge>
        </motion.div>
      ) : null}
      {isOwner && !store.isEnabled ? (
        <Badge variant="destructive" size="sm" tooltip={t("disabledTooltip")} className="shrink-0">
          {t("disabledBadge")}
        </Badge>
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
        bannerClassName="rounded-none"
        className="rounded-none group"
        innerClassName="rounded-none mx-auto container border-x border-border sm:px-4"
        contentClassName="rounded-none"
        grainy={false}
        titleNode={titleNode}
        descriptionNode={descriptionNode}
        avatarSrc={store.logoUrl ?? undefined}
        avatarAlt={store.name}
        avatarFallback={initials || <StoreIcon className="h-10 w-10" />}
        actions={
          <StoreHeaderToolbar
            store={store}
            isOwner={isOwner}
            productId={productId}
            variantId={variantId}
            subdomain={subdomain}
            onEditCover={isOwner ? () => handleOpenPicker("cover") : undefined}
            notificationsData={notificationsData}
          />
        }
        autoCompactOnScroll
        coverSrc={store.coverImage ?? undefined}
        coverAlt={`${store.name} cover`}
        coverCropCoords={parseCropCoords(store.bannerCrop) ?? undefined}
        avatarCropCoords={parseCropCoords(store.logoCrop) ?? undefined}
        avatarPosition="inside"
        size="base"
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

      {/* Logo crop dialog — non-destructive, used both for new uploads and re-crops */}
      {isOwner && (pendingLogoCropUrl ?? store.logoUrl) && (
        <ImageEditorDialog
          open={logoCropDialogOpen}
          onOpenChange={(open) => { setLogoCropDialogOpen(open); if (!open) setPendingLogoCropUrl(null); }}
          imageFile={null}
          onEditComplete={() => { }}
          imageUrl={pendingLogoCropUrl ?? store.logoUrl ?? ""}
          enableNonDestructiveCrop
          initialCropCoords={pendingLogoCropUrl ? null : parseCropCoords(store.logoCrop)}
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

      {/* Banner crop dialog — non-destructive, used both for new uploads and re-crops */}
      {isOwner && (pendingBannerCropUrl ?? store.coverImage) && (
        <ImageEditorDialog
          open={bannerCropDialogOpen}
          onOpenChange={(open) => { setBannerCropDialogOpen(open); if (!open) setPendingBannerCropUrl(null); }}
          imageFile={null}
          onEditComplete={() => { }}
          imageUrl={pendingBannerCropUrl ?? store.coverImage ?? ""}
          enableNonDestructiveCrop
          initialCropCoords={pendingBannerCropUrl ? null : parseCropCoords(store.bannerCrop)}
          onCropCoordsComplete={handleBannerCropComplete}
          aspectRatio={BANNER_CONFIG.aspectRatio}
        />
      )}
    </header>
  );
}
