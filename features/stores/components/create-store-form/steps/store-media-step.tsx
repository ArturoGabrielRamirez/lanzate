'use client'

import { useTranslations } from 'next-intl'
import { useEffect, useState } from 'react'

import { MediaGrid } from '@/features/global/components/media/gallery/media-grid'
import { MediaUploadZone } from '@/features/global/components/media/gallery/media-upload-zone'
import { MediaManagerDialogs } from '@/features/global/components/media/media-manager-dialogs'
import { Text } from '@/features/global/components/typography/text/text'
import { useMediaManager } from '@/features/global/hooks/media/use-media-manager'
import { useStepValidation } from '@/features/global/multi-step-form/hooks'
import { MEDIA_CONFIGS } from '@/features/global/types/media.types'
import { useCreateStoreContext } from '@/features/stores/components/create-store-form/create-store-provider'
import { StoreStepHint } from "@/features/stores/components/create-store-form/store-step-hint";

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

    return (
        <div className="flex flex-col gap-4 p-4">
            <StoreStepHint stepKey="media" />
            <div className="grid grid-cols-2 gap-3">
                {/* Logo section */}
                <div className="flex flex-col gap-2">
                    <div>
                        <Text size="xs" tone="inherit" weight="medium">{tForm('media.logo.label')}</Text>
                        <Text size="caption">{tForm('media.logo.description')}</Text>
                    </div>
                    {logoManager.items.length > 0 ? (
                        <MediaGrid
                            items={logoManager.items}
                            onRemove={logoManager.removeItem}
                            onEdit={(itemId) => void logoManager.openEditor(itemId)}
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
                            className="min-h-32 flex-1"
                        />
                    )}
                </div>

                {/* Banner section */}
                <div className="flex flex-col gap-2">
                    <div>
                        <Text size="xs" tone="inherit" weight="medium">{tForm('media.banner.label')}</Text>
                        <Text size="caption">{tForm('media.banner.description')}</Text>
                    </div>
                    {bannerManager.items.length > 0 ? (
                        <MediaGrid
                            items={bannerManager.items}
                            onRemove={bannerManager.removeItem}
                            onEdit={(itemId) => void bannerManager.openEditor(itemId)}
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
                            className="min-h-32 flex-1"
                        />
                    )}
                </div>
            </div>

            {/* Editors: the logo can have its background removed, the banner cannot */}
            <MediaManagerDialogs manager={logoManager} mediaConfig={LOGO_CONFIG} />
            <MediaManagerDialogs manager={bannerManager} mediaConfig={BANNER_CONFIG} enableBackgroundRemoval={false} />
        </div>
    )
}
