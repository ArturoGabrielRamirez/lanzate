"use client"

import { motion, useMotionValueEvent, useScroll, useSpring, useTransform } from "framer-motion"
import { Camera, MoreHorizontal } from "lucide-react"
import Image from "next/image"
import { useTranslations } from "next-intl"
import * as React from "react"


import { Avatar } from "@/features/global/components/avatar/avatar"
import { Button } from "@/features/global/components/button/button"
import {
    entityBannerActionsVariants,
    entityBannerContentVariants,
    entityBannerShellVariants,
    entityBannerWrapperVariants,
} from "@/features/global/components/entity-banner/entity-banner-variants"
import { Text } from "@/features/global/components/typography/text/text"
import { Title } from "@/features/global/components/typography/title/title"
import { AvatarSize } from "@/features/global/types/avatar.types"
import { EntityBannerProps } from "@/features/global/types/entity-banner.types"
import {
    DrawerClose,
    Drawer,
    DrawerContent,
    DrawerHeader,
    DrawerTitle,
    DrawerTrigger,
} from "@/features/shadcn/components/ui/drawer"
import { cn } from "@/features/shadcn/utils/cn"



function EntityBanner({
    className,
    bannerClassName,
    contentClassName,
    actionsClassName,
    showAvatar = true,
    avatar,
    avatarSrc,
    avatarAlt,
    avatarFallback,
    size = "base",
    autoCompactOnScroll = false,
    compactOnScrollThreshold = 48,
    onCompactChange,
    avatarPosition = "inside",
    title,
    description,
    titleNode,
    descriptionNode,
    actionItems,
    actions,
    coverSrc,
    coverAlt,
    innerClassName,
    onEditAvatar,
    onEditCover,
    ...props
}: EntityBannerProps) {
    const t = useTranslations("global.entityBanner")
    // Scroll-linked animation
    const { scrollY } = useScroll()
    const rawProgress = useTransform(scrollY, [0, compactOnScrollThreshold], [0, 1], { clamp: true })
    const progress = useSpring(rawProgress, { stiffness: 200, damping: 25, mass: 0.5 })

    // Boolean kept only for desktop CSS class switching + onCompactChange callback
    const [isScrollCompact, setIsScrollCompact] = React.useState(false)
    useMotionValueEvent(progress, "change", (latest) => {
        if (!autoCompactOnScroll) return
        const compact = latest > 0.5
        if (compact !== isScrollCompact) {
            setIsScrollCompact(compact)
            onCompactChange?.(compact)
        }
    })

    // Shell min-height: base 160→112, lg 192→144
    const [expandedMinH, compactMinH] = size === "base" ? [180, 112] : [192, 144]
    const shellMinHeight = useTransform(progress, [0, 1], [expandedMinH, compactMinH])

    // Mobile avatar px: 56→32
    const mobileAvatarPx = useTransform(progress, [0, 1], [56, 32])

    // Desktop avatar px — matches the Tailwind class sizes in desktopAvatarSizeClassMap / compactDesktopAvatarSizeClassMap
    const desktopSizePxMap: Record<AvatarSize, number> = { sm: 40, md: 56, lg: 80, xl: 128 }
    const desktopCompactSizePxMap: Record<AvatarSize, number> = { sm: 24, md: 40, lg: 56, xl: 80 }

    const hasAvatar = showAvatar && (!!avatar || !!avatarSrc || !!avatarFallback)
    const isAvatarOverlap = hasAvatar && avatarPosition === "overlap-bottom"
    const resolvedAvatarPosition = isAvatarOverlap ? "overlap-bottom" : "inside"

    const avatarSizeByBanner = size === "base" ? "lg" : "xl"
    const overlapOffsetClass =
        size === "base"
            ? isScrollCompact
                ? "md:pl-[5.5rem]"
                : "md:pl-[7rem]"
            : isScrollCompact
                ? "md:pl-[7rem]"
                : "md:pl-[9.5rem]"
    const desktopAvatarSizeClassMap: Record<AvatarSize, string> = {
        sm: "md:h-10 md:w-10 md:min-h-10 md:min-w-10",
        md: "md:h-14 md:w-14 md:min-h-14 md:min-w-14",
        lg: "md:h-20 md:w-20 md:min-h-20 md:min-w-20",
        xl: "md:h-32 md:w-32 md:min-h-32 md:min-w-32",
    }
    const resolvedDesktopAvatarSize = avatar?.size ?? avatarSizeByBanner
    const desktopAvatarPx = useTransform(
        progress,
        [0, 1],
        [desktopSizePxMap[resolvedDesktopAvatarSize], desktopCompactSizePxMap[resolvedDesktopAvatarSize]]
    )
    const compactDesktopAvatarSizeClassMap: Record<AvatarSize, string> = {
        sm: "md:h-6 md:w-6 md:min-h-6 md:min-w-6",
        md: "md:h-10 md:w-10 md:min-h-10 md:min-w-10",
        lg: "md:h-14 md:w-14 md:min-h-14 md:min-w-14",
        xl: "md:h-20 md:w-20 md:min-h-20 md:min-w-20",
    }
    const hasActionItems = !!actionItems?.length
    const hasActions = hasActionItems || !!actions

    const avatarEl = hasAvatar ? (
        <Avatar
            shape="square"
            {...avatar}
            src={avatarSrc ?? avatar?.src}
            alt={avatarAlt ?? avatar?.alt}
            fallback={avatarFallback ?? avatar?.fallback}
            size={resolvedDesktopAvatarSize}
            className={cn(
                "shadow-[0_8px_20px_-4px_rgba(0,0,0,0.18)]",
                avatar?.className,
                // When autoCompactOnScroll, size is driven by motion wrappers (not classes)
                autoCompactOnScroll
                    ? "w-full h-full min-w-full min-h-full"
                    : cn(
                        isScrollCompact
                            ? compactDesktopAvatarSizeClassMap[resolvedDesktopAvatarSize]
                            : desktopAvatarSizeClassMap[resolvedDesktopAvatarSize],
                        isScrollCompact ? "h-8 w-8 min-h-8 min-w-8" : "h-14 w-14 min-h-14 min-w-14"
                    )
            )}
        />
    ) : null

    const resolvedAvatar = hasAvatar ? (
        autoCompactOnScroll ? (
            <>
                {/* Mobile: width/height layout animation */}
                <motion.div
                    className="md:hidden shrink-0 origin-bottom-left overflow-hidden"
                    style={{
                        width: mobileAvatarPx,
                        height: mobileAvatarPx,
                        minWidth: mobileAvatarPx,
                        minHeight: mobileAvatarPx,
                    }}
                >
                    {avatarEl}
                </motion.div>
                {/* Desktop: smooth width/height layout animation (replaces class switching) */}
                <motion.div
                    className="hidden md:flex shrink-0 origin-bottom-left"
                    style={{
                        width: desktopAvatarPx,
                        height: desktopAvatarPx,
                        minWidth: desktopAvatarPx,
                        minHeight: desktopAvatarPx,
                    }}
                >
                    {avatarEl}
                </motion.div>
            </>
        ) : (
            avatarEl
        )
    ) : null

    // Wrap avatar with edit overlay when onEditAvatar is provided
    const avatarWithEditOverlay = onEditAvatar ? (
        <div className="relative group/avatar shrink-0">
            {resolvedAvatar}
            {/* Desktop: full hover overlay */}
            <button
                type="button"
                onClick={onEditAvatar}
                className="hidden md:flex absolute inset-0 items-center justify-center rounded-lg bg-black/0 transition-colors group-hover/avatar:bg-black/40"
                aria-label={t("editAvatar")}
            >
                <Camera className="h-4 w-4 text-white opacity-0 transition-opacity group-hover/avatar:opacity-100" />
            </button>
            {/* Mobile: tappable area + camera badge indicator at corner */}
            <button
                type="button"
                onClick={onEditAvatar}
                className="md:hidden absolute inset-0 rounded-lg"
                aria-label={t("editAvatar")}
            />
            <div className="md:hidden pointer-events-none absolute -bottom-1 -right-1 z-10 flex h-5 w-5 items-center justify-center rounded-full bg-foreground text-background shadow ring-2 ring-background">
                <Camera className="h-2.5 w-2.5" />
            </div>
        </div>
    ) : resolvedAvatar

    return (
        <div
            className={cn(
                "backdrop-blur-xs",
                entityBannerWrapperVariants({ size, avatarPosition: resolvedAvatarPosition }),
                isScrollCompact && isAvatarOverlap && "md:pb-8",
                className
            )}
            {...props}
        >
            <motion.div
                style={autoCompactOnScroll ? { minHeight: shellMinHeight } : undefined}
                className={cn(
                    entityBannerShellVariants({ size, compact: isScrollCompact }),
                    bannerClassName,
                    "overflow-hidden rounded-b-2xl",
                    onEditCover && "group/cover"
                )}
            >
                <span
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 z-0 rounded-[inherit] opacity-[0.65] mix-blend-overlay dark:opacity-[0.12] dark:mix-blend-normal"
                    style={{
                        backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='300' height='300'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='300' height='300' filter='url(%23n)'/%3E%3C/svg%3E")`,
                        backgroundRepeat: 'repeat',
                        backgroundSize: '200px 200px',
                    }}
                />
                {coverSrc ? (
                    <div className="pointer-events-none absolute inset-0">
                        <Image
                            src={coverSrc}
                            alt={coverAlt ?? ""}
                            fill
                            className="object-cover opacity-40"
                            priority
                        />
                        <div className="absolute inset-0 bg-linear-to-t from-background/80 via-background/20 to-transparent" />
                    </div>
                ) : null}

                {onEditCover && (
                    <>
                        {/* Mobile: circular camera button, always visible */}
                        <button
                            type="button"
                            onClick={onEditCover}
                            className="md:hidden absolute top-2 right-2 z-20 flex h-8 w-8 items-center justify-center rounded-full bg-black/60 text-white backdrop-blur-sm"
                            aria-label={t("editCover")}
                        >
                            <Camera className="h-4 w-4" />
                        </button>
                        {/* Desktop: text pill on hover */}
                        <button
                            type="button"
                            onClick={onEditCover}
                            className="hidden md:flex absolute top-2 right-2 z-20 items-center gap-1.5 rounded-md bg-black/60 px-3 py-1.5 text-xs text-white opacity-0 transition-opacity group-hover/cover:opacity-100"
                            aria-label={t("editCover")}
                        >
                            <Camera className="h-3.5 w-3.5" />
                            {t("editCover")}
                        </button>
                    </>
                )}

                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top_right,hsl(var(--primary)/0.18),transparent_45%)]"
                />

                <div className={cn("relative z-10 flex w-full items-end justify-between gap-3", innerClassName)}>
                    {isAvatarOverlap ? (
                        <div className="absolute left-0 bottom-0 z-20 hidden translate-y-1/2 md:block">
                            {avatarWithEditOverlay}
                        </div>
                    ) : null}

                    <div
                        className={cn(
                            "flex min-w-0 flex-1 items-end gap-3 sm:gap-4",
                            isAvatarOverlap && overlapOffsetClass
                        )}
                    >
                        {hasAvatar && resolvedAvatarPosition === "inside" ? avatarWithEditOverlay : null}
                        {hasAvatar && resolvedAvatarPosition === "overlap-bottom" ? (
                            <div className="md:hidden">{avatarWithEditOverlay}</div>
                        ) : null}

                        <div
                            className={cn(
                                entityBannerContentVariants({ size }),
                                isAvatarOverlap && "md:translate-y-1",
                                contentClassName
                            )}
                        >
                            {titleNode ??
                                (title ? (
                                    <Title
                                        size="md"
                                        className="truncate border-b-0 pb-0 leading-tight text-red-500"
                                    >
                                        {title}
                                    </Title>
                                ) : null)}

                            {descriptionNode ??
                                (description ? (
                                    <Text
                                        size="base"
                                        className="truncate not-first:mt-0 leading-snug text-muted-foreground/90"
                                    >
                                        {description}
                                    </Text>
                                ) : null)}
                        </div>
                    </div>

                    {hasActions ? (
                        <>
                            {hasActionItems ? (
                                <>
                                    <div
                                        className={cn("hidden md:flex", entityBannerActionsVariants(), actionsClassName)}
                                    >
                                        {actionItems.map((item) => (
                                            <Button
                                                key={item.label}
                                                variant={item.buttonProps?.variant ?? "outline"}
                                                size="icon"
                                                rounded
                                                tooltip={item.tooltip ?? item.label}
                                                aria-label={item.label}
                                                {...item.buttonProps}
                                            >
                                                {item.icon}
                                            </Button>
                                        ))}
                                    </div>

                                    <div className="md:hidden">
                                        <Drawer>
                                            <DrawerTrigger asChild>
                                                <Button
                                                    variant="outline"
                                                    size="icon"
                                                    rounded
                                                    noTooltip
                                                    aria-label={t("openActions")}
                                                >
                                                    <MoreHorizontal className="h-4 w-4" />
                                                </Button>
                                            </DrawerTrigger>
                                            <DrawerContent className="px-4 pb-4">
                                                <DrawerHeader className="px-0">
                                                    <DrawerTitle>{t("actions")}</DrawerTitle>
                                                </DrawerHeader>
                                                <div className="flex flex-col gap-2">
                                                    {actionItems.map((item) => (
                                                        <DrawerClose asChild key={`drawer-${item.label}`}>
                                                            <Button
                                                                variant={item.buttonProps?.variant ?? "outline"}
                                                                className={cn("w-full justify-start", item.buttonProps?.className)}
                                                                startIcon={item.icon}
                                                                noTooltip
                                                                {...item.buttonProps}
                                                            >
                                                                {item.label}
                                                            </Button>
                                                        </DrawerClose>
                                                    ))}
                                                </div>
                                            </DrawerContent>
                                        </Drawer>
                                    </div>
                                </>
                            ) : (
                                <div
                                    className={cn(entityBannerActionsVariants(), actionsClassName)}
                                >
                                    {actions}
                                </div>
                            )}
                        </>
                    ) : null}
                </div>

            </motion.div>
        </div>
    )
}

EntityBanner.displayName = "EntityBanner"

export { EntityBanner }
