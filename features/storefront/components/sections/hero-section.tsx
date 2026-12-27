/**
 * Storefront Hero Section
 *
 * Full-width hero banner for the storefront home page.
 * Settings can be customized per-store; falls back to store data.
 *
 * Two visual modes:
 * - showCoverImage=false (default) — soft brand-tinted gradient + grid pattern,
 *   echoing the private dashboard's bg-grid-pattern treatment but keyed to the
 *   store's own --sf-primary instead of the app's fixed --primary.
 * - showCoverImage=true — store.coverImage as a full-bleed background with a
 *   dark overlay for text contrast.
 *
 * Below the title/subtitle, a row of store "feature" badges (delivery, pickup,
 * 24h, free shipping threshold, multiple locations) is derived from the
 * store's branches — real, data-backed capabilities instead of a generic CTA.
 */

import { Clock, MapPinned, Store as StoreIcon, Truck } from 'lucide-react';
import Image from 'next/image';
import { getTranslations } from 'next-intl/server';

import { formatNumber } from '@/features/global/utils/format-currency';
import { HeroContent } from '@/features/storefront/components/sections/hero-content';
import { StorefrontContainer } from '@/features/storefront/components/ui/storefront-container';
import type { HeroSectionProps } from '@/features/storefront/types/storefront.types';
import { getStoreBranchesAction } from '@/features/stores/actions/get-store-branches.action';
import type { OpeningHours } from '@/features/stores/types/branch';

export async function HeroSection({ store, settings }: HeroSectionProps) {
    const t = await getTranslations('storefront.hero');
    const title = settings.title ?? t('defaultTitle', { name: store.name });
    const subtitle = settings.subtitle ?? store.description;
    const showCoverImage = settings.showCoverImage && !!store.coverImage;
    const ctaLabel = settings.ctaLabel ?? t('ctaLabel');

    const branchesResult = await getStoreBranchesAction(store.id);
    const branches = branchesResult.payload ?? [];

    const hasDelivery = branches.some((b) => b.supportsDelivery);
    const hasPickup = branches.some((b) => b.supportsPickup);
    const isOpen24h = branches.some((b) => {
        if (!b.openingHours) return false;
        return (b.openingHours as unknown as OpeningHours).isOpen24Hours;
    });
    const freeDeliveryThresholds = branches
        .filter((b) => b.supportsDelivery && b.deliveryFreeAbove !== null)
        .map((b) => b.deliveryFreeAbove as number);
    const freeDeliveryFrom = freeDeliveryThresholds.length > 0 ? Math.min(...freeDeliveryThresholds) : null;
    const branchCount = branches.length;

    const features: { icon: React.ReactNode; label: string }[] = [];
    if (hasDelivery) {
        features.push({ icon: <Truck className="h-4 w-4" />, label: t('features.delivery') });
    }
    if (freeDeliveryFrom !== null) {
        features.push({
            icon: <Truck className="h-4 w-4" />,
            label: t('features.freeShippingFrom', { amount: formatNumber(freeDeliveryFrom) }),
        });
    }
    if (hasPickup) {
        features.push({ icon: <StoreIcon className="h-4 w-4" />, label: t('features.pickup') });
    }
    if (isOpen24h) {
        features.push({ icon: <Clock className="h-4 w-4" />, label: t('features.open24h') });
    }
    if (branchCount > 1) {
        features.push({
            icon: <MapPinned className="h-4 w-4" />,
            label: t('features.multipleBranches', { count: branchCount }),
        });
    }

    return (
        <section
            className="relative overflow-hidden py-20 md:py-28"
            style={
                !showCoverImage
                    ? {
                        background: `linear-gradient(135deg, color-mix(in srgb, var(--sf-primary) 12%, transparent), color-mix(in srgb, var(--sf-primary) 4%, transparent))`,
                    }
                    : undefined
            }
        >
            {!showCoverImage && (
                <div className="absolute inset-0 bg-grid-pattern-sf mask-radial-from-20% mask-radial-to-80% pointer-events-none" />
            )}

            {showCoverImage && store.coverImage && (
                <>
                    <Image
                        src={store.coverImage}
                        alt=""
                        fill
                        priority
                        sizes="100vw"
                        className="object-cover"
                    />
                    <div className="absolute inset-0 bg-black/45" />
                </>
            )}

            <StorefrontContainer className="relative text-center">
                <HeroContent
                    title={title}
                    subtitle={subtitle}
                    showCoverImage={showCoverImage}
                    features={features}
                    ctaLabel={ctaLabel}
                    ctaHref={`/s/${store.subdomain}/products`}
                />
            </StorefrontContainer>
        </section>
    );
}
