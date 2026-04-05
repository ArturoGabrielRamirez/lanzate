'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'

import { ImageEditorDialog } from '@/features/global/components/media/editor/image-editor-dialog'
import { MediaGrid } from '@/features/global/components/media/gallery/media-grid'
import { MediaUploadZone } from '@/features/global/components/media/gallery/media-upload-zone'
import { useMediaManager } from '@/features/global/hooks/media/use-media-manager'
import { useStepValidation } from '@/features/global/multi-step-form/hooks'
import { MEDIA_CONFIGS } from '@/features/global/types/media.types'
import { useCreateStoreContext } from '@/features/stores/components/create-store-form/create-store-provider'

const LOGO_CONFIG = MEDIA_CONFIGS['store-logo']
const BANNER_CONFIG = MEDIA_CONFIGS['store-banner']

/**
 * StoreMediaStep - Step 2 of store creation
 *
 * Manages store logo and cover image via two independent useMediaManager instances.
 * Uses a client-generated UUID as entityId since the store doesn't exist yet.
 * Syncs items → form context on every change.
 */
export function StoreMediaStep() {
    const tForm = useTranslations('store.create.form')
    const { setValues, setStepValid, values } = useCreateStoreContext()

    // Stable entityId for the lifetime of this component instance
    const [entityId] = useState(() => crypto.randomUUID())

    // Media step is optional — always valid
    useStepValidation(true, 2, setStepValid)

    // Restore already-uploaded items when remounting (e.g. after step navigation)
    const restoredLogo = values.media.logo.filter((i) => i.status === 'uploaded')
    const restoredBanner = values.media.banner.filter((i) => i.status === 'uploaded')

    const logoManager = useMediaManager({
        mediaConfig: LOGO_CONFIG,
        entityId,
        maxItems: 1,
        enableCamera: false,
        enableEditor: true,
        initialItems: restoredLogo,
    })

    const bannerManager = useMediaManager({
        mediaConfig: BANNER_CONFIG,
        entityId,
        maxItems: 1,
        enableCamera: false,
        enableEditor: true,
        initialItems: restoredBanner,
    })

    // Sync both managers → form context whenever items change
    useEffect(() => {
        setValues({ media: { logo: logoManager.items, banner: bannerManager.items } })
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [logoManager.items, bannerManager.items])

    const handleLogoEditorComplete = (editedFile: File) => {
        if (logoManager.editorTarget) logoManager.removeItem(logoManager.editorTarget.id)
        logoManager.setEditorOpen(false)
        logoManager.addFiles([editedFile])
    }

    const handleBannerEditorComplete = (editedFile: File) => {
        if (bannerManager.editorTarget) bannerManager.removeItem(bannerManager.editorTarget.id)
        bannerManager.setEditorOpen(false)
        bannerManager.addFiles([editedFile])
    }

    const handleOpenLogoEditor = (itemId: string) => {
        const item = logoManager.items.find((i) => i.id === itemId)
        if (item?.file) logoManager.openEditor(itemId)
    }

    const handleOpenBannerEditor = (itemId: string) => {
        const item = bannerManager.items.find((i) => i.id === itemId)
        if (item?.file) bannerManager.openEditor(itemId)
    }

    return (
        <div className="flex flex-col gap-4 p-4">
            <div className="grid grid-cols-5 gap-3">
                {/* Logo section — narrower, square ratio */}
                <div className="col-span-2 flex flex-col gap-2">
                    <div>
                        <p className="text-sm font-medium">{tForm('media.logo.label')}</p>
                        <p className="text-xs text-muted-foreground">{tForm('media.logo.description')}</p>
                    </div>
                    {logoManager.items.length > 0 ? (
                        <MediaGrid
                            items={logoManager.items}
                            onRemove={logoManager.removeItem}
                            onEdit={handleOpenLogoEditor}
                            onReorder={logoManager.reorder}
                            onSetPrimary={logoManager.setPrimary}
                            columns={1}
                            accept={LOGO_CONFIG.accept}
                            maxItems={1}
                            uploadProgress={logoManager.uploadProgress}
                        />
                    ) : (
                        <MediaUploadZone
                            onFilesSelected={logoManager.addFiles}
                            accept={LOGO_CONFIG.accept}
                            multiple={false}
                            maxItems={1}
                            currentCount={0}
                            className="min-h-32 aspect-square"
                        />
                    )}
                </div>

                {/* Banner section — wider, landscape ratio */}
                <div className="col-span-3 flex flex-col gap-2">
                    <div>
                        <p className="text-sm font-medium">{tForm('media.banner.label')}</p>
                        <p className="text-xs text-muted-foreground">{tForm('media.banner.description')}</p>
                    </div>
                    {bannerManager.items.length > 0 ? (
                        <MediaGrid
                            items={bannerManager.items}
                            onRemove={bannerManager.removeItem}
                            onEdit={handleOpenBannerEditor}
                            onReorder={bannerManager.reorder}
                            onSetPrimary={bannerManager.setPrimary}
                            columns={1}
                            accept={BANNER_CONFIG.accept}
                            maxItems={1}
                            uploadProgress={bannerManager.uploadProgress}
                        />
                    ) : (
                        <MediaUploadZone
                            onFilesSelected={bannerManager.addFiles}
                            accept={BANNER_CONFIG.accept}
                            multiple={false}
                            maxItems={1}
                            currentCount={0}
                            className="min-h-32"
                        />
                    )}
                </div>
            </div>

            {/* Logo editor */}
            {logoManager.editorTarget?.file && (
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

            {/* Banner editor */}
            {bannerManager.editorTarget?.file && (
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
        </div>
    )
}
