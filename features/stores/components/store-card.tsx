"use client";

/**
 * Store Card Component
 *
 * Individual store card with animation support.
 * Displays store name, description, and creation date.
 * When role === 'EMPLOYEE', renders an "Empleado" badge to distinguish
 * stores the user works at from stores they own.
 *
 * @example
 * ```tsx
 * <StoreCard store={store} index={0} animationDelay={0.1} />
 * ```
 */

import { motion } from "framer-motion";
import {
  ExternalLink,
  Calendar,
  MoreVertical,
  Store,
  ShoppingCart,
  Package,
  Settings,
  Tag,
  MapPin,
  Truck,
  ClipboardList,
  History,
} from "lucide-react";
import Image from "next/image";
import { useTranslations } from "next-intl";

import { Avatar } from "@/features/global/components/avatar/avatar";
import { Badge } from "@/features/global/components/badge/badge";
import {
  BaseCard,
  BaseCardFooter,
  BaseCardHeader,
} from "@/features/global/components/base-card";
import { BaseSurface } from "@/features/global/components/base-surface/base-surface";
import { Button } from "@/features/global/components/button/button";
import { IndustrialCard } from "@/features/global/components/industrial-card";
import { Item } from "@/features/global/components/item/item";
import { InlineShortcut } from "@/features/global/components/keyboard-shortcuts";
import { Text } from "@/features/global/components/typography/text/text";
import { Title } from "@/features/global/components/typography/title/title";
import { Typography } from "@/features/global/components/typography/typography/typography";
import { useIsMobile } from "@/features/global/hooks/use-mobile";
import {
  DropDrawer,
  DropDrawerContent,
  DropDrawerGroup,
  DropDrawerItem,
  DropDrawerLabel,
  DropDrawerSeparator,
  DropDrawerTrigger,
} from "@/features/shadcn/components/ui/dropdrawer";
import { getStoreSettingsPath } from "@/features/stores/constants/routes";
import type { StoreCardProps } from "@/features/stores/types";
import { formatDate } from "@/features/stores/utils";
import { Link } from "@/i18n/navigation";

const DEFAULT_ANIMATION_DELAY = 0.1;

export function StoreCard({
  store,
  index = 0,
  animationDelay = DEFAULT_ANIMATION_DELAY,
  role,
}: StoreCardProps) {
  const isMobile = useIsMobile();
  const t = useTranslations("store.storeCard");

  const isEmployee = role === 'EMPLOYEE';

  const storeMenuContent = (
    <DropDrawerContent>
      <DropDrawerLabel className="flex flex-col">
        <Typography as="span" variant="small" weight="semibold" className="font-mono text-lg">{store.name}</Typography>
        <Typography as="span" variant="muted" className="font-mono text-xs">{store.description || "No description yet"}</Typography>
      </DropDrawerLabel>
      <DropDrawerSeparator />
      <DropDrawerGroup>
        <DropDrawerItem asChild>
          <Link href={`/stores/${store.subdomain}/products`} className="flex items-center gap-2">
            <Package className="h-4 w-4" />
            {t("goToProducts")}
          </Link>
        </DropDrawerItem>
        <DropDrawerItem asChild>
          <Link href={`/stores/${store.subdomain}/categories`} className="flex items-center gap-2">
            <Tag className="h-4 w-4" />
            {t("goToCategories")}
          </Link>
        </DropDrawerItem>
      </DropDrawerGroup>
      <DropDrawerSeparator />
      <DropDrawerGroup>
        <DropDrawerItem asChild>
          <Link href={`/stores/${store.subdomain}/orders`} className="flex items-center gap-2">
            <ShoppingCart className="h-4 w-4" />
            {t("goToSales")}
          </Link>
        </DropDrawerItem>
      </DropDrawerGroup>
      <DropDrawerSeparator />
      <DropDrawerGroup>
        <DropDrawerItem asChild>
          <Link href={`/stores/${store.subdomain}/branches`} className="flex items-center gap-2">
            <MapPin className="h-4 w-4" />
            {t("goToBranches")}
          </Link>
        </DropDrawerItem>
        <DropDrawerItem asChild>
          <Link href={`/stores/${store.subdomain}/suppliers`} className="flex items-center gap-2">
            <Truck className="h-4 w-4" />
            {t("goToSuppliers")}
          </Link>
        </DropDrawerItem>
        <DropDrawerItem asChild>
          <Link href={`/stores/${store.subdomain}/supplier-orders`} className="flex items-center gap-2">
            <ClipboardList className="h-4 w-4" />
            {t("goToSupplierOrders")}
          </Link>
        </DropDrawerItem>
      </DropDrawerGroup>
      <DropDrawerSeparator />
      <DropDrawerGroup>
        <DropDrawerItem asChild>
          <Link href={getStoreSettingsPath(store.subdomain)} className="flex items-center gap-2">
            <Settings className="h-4 w-4" />
            {t("goToSettings")}
          </Link>
        </DropDrawerItem>
      </DropDrawerGroup>
      <DropDrawerSeparator />
      <DropDrawerGroup>
        <DropDrawerItem asChild>
          <Link href={`/stores/${store.subdomain}/history`} className="flex items-center gap-2">
            <History className="h-4 w-4" />
            {t("goToHistory")}
          </Link>
        </DropDrawerItem>
      </DropDrawerGroup>
    </DropDrawerContent>
  );

  return (
    <motion.article
      initial={{ opacity: 0, scale: 0.95 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.3, delay: index * animationDelay }}
      className="flex"
    >
      {isMobile ? (
        <>
          {false && (
            <DropDrawer>
              <BaseSurface
                className="group h-full min-h-30 flex flex-col items-center justify-center gap-3 w-full relative overflow-hidden"
                padding="sm"
                rounded="sm"
                grainy
                interactive
              >
                {store.coverImage ? (
                  <div className="pointer-events-none absolute inset-0">
                    <Image
                      src={store.coverImage!}
                      alt=""
                      fill
                      className="object-cover opacity-50"
                    />
                    <div className="absolute inset-0 bg-linear-to-b from-transparent to-background" />
                  </div>
                ) : null}
                <Item
                  rounded="md"
                  layout="vertical"
                  variant="ghost"
                  className="bg-transparent"
                  padding={"none"}
                  icon={
                    <Avatar
                      size="sm"
                      src={store.logoUrl ?? undefined}
                      alt={store.name}
                      shape="square"
                      className="dark:shadow-[2px_2px_5px_rgba(0,0,0,0.5)]"
                    >
                      <Store className="text-primary" />
                    </Avatar>
                  }
                  size="lg"
                  label={store.name}
                  description={
                    <div className="flex gap-2 flex-col relative z-10 items-center">
                      <Typography variant="muted" className="line-clamp-1">
                        {store.description || "No description available"}
                      </Typography>
                      {isEmployee && (
                        <Badge variant="info" size="sm">
                          Empleado
                        </Badge>
                      )}
                      {!store.isEnabled && (
                        <Badge variant="destructive" size="sm">
                          {t("disabledBadge")}
                        </Badge>
                      )}
                      <DropDrawerTrigger asChild>
                        <Button startIcon={<MoreVertical className="h-4 w-4" />}>
                          {t("options")}
                        </Button>
                      </DropDrawerTrigger>
                    </div>
                  }
                />
                <Link
                  href={`/stores/${store.subdomain}`}
                  className="absolute inset-0 z-1"
                  aria-label={store.name}
                />
              </BaseSurface>
              {storeMenuContent}
            </DropDrawer>
          )}

          <DropDrawer>
            <IndustrialCard
              tag={`${t("tag")} — ${String(index + 1).padStart(2, '0')}`}
              rev={formatDate(store.createdAt)}
              hover
              className="w-full"
            >
              <div className="relative flex flex-1 flex-col items-center gap-2 p-4 text-center">
                {store.coverImage ? (
                  <div className="pointer-events-none absolute inset-0">
                    <Image
                      src={store.coverImage!}
                      alt=""
                      fill
                      className="object-cover opacity-30"
                    />
                    <div className="absolute inset-0 bg-linear-to-b from-transparent to-background/90" />
                  </div>
                ) : null}

                <DropDrawerTrigger asChild>
                  <Button
                    size="icon-xs"
                    variant="outline"
                    className="absolute right-2 top-2 z-20"
                    aria-label={t("options")}
                  >
                    <MoreVertical className="h-4 w-4" />
                  </Button>
                </DropDrawerTrigger>
                <Item
                  rounded="sm"
                  layout="vertical"
                  variant="ghost"
                  icon={<Store />}
                  iconSize={isMobile ? "lg" : "2xl"}
                  iconVariant="primary"
                  size={isMobile ? "sm" : "lg"}
                  label={(
                    <div className="flex items-center justify-center gap-1.5 min-w-0">
                      <Typography variant="small" weight="semibold" className="font-mono truncate">{store.name}</Typography>
                      {isEmployee && (
                        <Badge variant="info" shape="circle" size="sm" tooltip={t("employeeBadge")}>
                          {t("employeeBadge").charAt(0).toUpperCase()}
                        </Badge>
                      )}
                      {!store.isEnabled && (
                        <Badge variant="destructive" shape="circle" size="sm" tooltip={t("disabledBadge")}>
                          {t("disabledBadge").charAt(0).toUpperCase()}
                        </Badge>
                      )}
                    </div>
                  )}
                  description={store.description || t("noDescription")}
                  className="opacity-50 group-hover:opacity-100 bg-transparent grow w-full h-full"
                />
                {/* <Avatar
                size="md"
                src={store.logoUrl ?? undefined}
                alt={store.name}
                shape="square"
                className="relative z-10 shadow-sm"
              >
                <Store className="text-primary" />
              </Avatar>

              <div className="relative z-10 flex min-w-0 flex-col items-center gap-1">
                <div className="flex min-w-0 flex-wrap items-center justify-center gap-2">
                  <Title size="sm" className="truncate">{store.name}</Title>
                  {isEmployee && (
                    <Badge variant="info" size="sm">
                      Empleado
                    </Badge>
                  )}
                  {!store.isEnabled && (
                    <Badge variant="destructive" size="sm">
                      {t("disabledBadge")}
                    </Badge>
                  )}
                </div>
                {store.description && (
                  <Text size="xs" className="line-clamp-1 text-muted-foreground">
                    {store.description}
                  </Text>
                )}
              </div> */}

              </div>

              <Link
                href={`/stores/${store.subdomain}`}
                className="absolute inset-0 z-1"
                aria-label={store.name}
              />
            </IndustrialCard>
            {storeMenuContent}
          </DropDrawer>
        </>
      ) : (
        <>
          {false && (
            <BaseCard
              size="sm"
              hover="default"
              rounded="sm"
              grainy
              className="group grow justify-between dark:shadow-2xl cursor-pointer select-none active:scale-[0.98]"
              padding="none"
            >
              <BaseCardHeader
                title={
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <Title size="sm" className="min-w-0 truncate">{store.name}</Title>
                    {isEmployee && (
                      <Badge variant="info" size="sm">
                        Empleado
                      </Badge>
                    )}
                    {!store.isEnabled && (
                      <Badge variant="destructive" size="sm">
                        {t("disabledBadge")}
                      </Badge>
                    )}
                    {!isEmployee && index < 5 && (
                      <InlineShortcut
                        keys={[String(index + 1)]}
                        className="pointer-events-none"
                      />
                    )}
                  </div>
                }
                description={store.description}
                actionClassName="absolute right-3 top-1 z-20"
                action={
                  <div className="hidden md:block relative">
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -left-14 inset-y-0 right-0 opacity-0 transition-opacity duration-200 ease-out group-hover:opacity-100 group-focus-within:opacity-100"
                    >
                      <div className="absolute inset-0 bg-accent mask-l-from-65%" />
                      <div
                        className="absolute inset-0 opacity-[0.65] mix-blend-overlay mask-l-from-65% dark:opacity-[0.12] dark:mix-blend-normal"
                        style={{
                          backgroundImage: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='300' height='300'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='300' height='300' filter='url(%23n)'/%3E%3C/svg%3E")`,
                          backgroundRepeat: "repeat",
                          backgroundSize: "200px 200px",
                        }}
                      />
                    </div>
                    <div className="relative flex gap-1">
                      <span className="inline-flex opacity-0 -translate-y-1 scale-90 pointer-events-none transition-all duration-200 ease-out delay-[180ms] group-hover:opacity-100 group-hover:translate-y-0 group-hover:scale-100 group-hover:pointer-events-auto group-hover:delay-[0ms] group-focus-within:opacity-100 group-focus-within:translate-y-0 group-focus-within:scale-100 group-focus-within:pointer-events-auto group-focus-within:delay-[0ms]">
                        <Button
                          size="icon-xs"
                          variant="outline"
                          asChild
                          tooltip={t("goToStorefront")}
                        >
                          <Link
                            href={`/s/${store.subdomain}`}
                            aria-label={t("goToStorefront")}
                          >
                            <ExternalLink className="h-4 w-4" />
                          </Link>
                        </Button>
                      </span>
                      <span className="inline-flex opacity-0 -translate-y-1 scale-90 pointer-events-none transition-all duration-200 ease-out delay-[120ms] group-hover:opacity-100 group-hover:translate-y-0 group-hover:scale-100 group-hover:pointer-events-auto group-hover:delay-[60ms] group-focus-within:opacity-100 group-focus-within:translate-y-0 group-focus-within:scale-100 group-focus-within:pointer-events-auto group-focus-within:delay-[0ms]">
                        <Button
                          size="icon-xs"
                          variant="outline"
                          asChild
                          tooltip={t("goToSales")}
                        >
                          <Link
                            href={`/stores/${store.subdomain}/orders`}
                            aria-label={t("goToSales")}
                          >
                            <ShoppingCart className="h-4 w-4" />
                          </Link>
                        </Button>
                      </span>
                      <span className="inline-flex opacity-0 -translate-y-1 scale-90 pointer-events-none transition-all duration-200 ease-out delay-[60ms] group-hover:opacity-100 group-hover:translate-y-0 group-hover:scale-100 group-hover:pointer-events-auto group-hover:delay-[120ms] group-focus-within:opacity-100 group-focus-within:translate-y-0 group-focus-within:scale-100 group-focus-within:pointer-events-auto group-focus-within:delay-[0ms]">
                        <Button
                          size="icon-xs"
                          variant="outline"
                          asChild
                          tooltip={t("goToProducts")}
                        >
                          <Link
                            href={`/stores/${store.subdomain}/products`}
                            aria-label={t("goToProducts")}
                          >
                            <Package className="h-4 w-4" />
                          </Link>
                        </Button>
                      </span>
                      <span className="inline-flex opacity-0 -translate-y-1 scale-90 pointer-events-none transition-all duration-200 ease-out delay-[0ms] group-hover:opacity-100 group-hover:translate-y-0 group-hover:scale-100 group-hover:pointer-events-auto group-hover:delay-[180ms] group-focus-within:opacity-100 group-focus-within:translate-y-0 group-focus-within:scale-100 group-focus-within:pointer-events-auto group-focus-within:delay-[0ms]">
                        <Button
                          size="icon-xs"
                          variant="outline"
                          asChild
                          tooltip={t("goToSettings")}
                        >
                          <Link
                            href={getStoreSettingsPath(store.subdomain)}
                            aria-label={t("goToSettings")}
                          >
                            <Settings className="h-4 w-4" />
                          </Link>
                        </Button>
                      </span>
                    </div>
                  </div>
                }
                icon={
                  <Avatar
                    className="max-md:size-16! dark:shadow-[2px_2px_10px_rgba(0,0,0,0.6)] shadow-2xl"
                    size="lg"
                    src={store.logoUrl ?? undefined}
                    alt={store.name}
                    shape="square"
                  >
                    <Store className="size-8 text-primary" />
                  </Avatar>
                }
              />
              {store.coverImage ? (
                <div className="pointer-events-none absolute inset-x-0 top-0 h-full mask-b-from-60% mask-r-from-60% mask-l-from-60% mask-t-from-60% overflow-hidden">
                  <Image
                    src={store.coverImage!}
                    alt=""
                    fill
                    className="object-cover opacity-50"
                  />
                  <div className="absolute inset-0 bg-linear-to-b from-transparent to-background/90" />
                </div>
              ) : null}
              <Link
                href={`/stores/${store.subdomain}`}
                className="absolute inset-0 z-[1]"
                aria-label={store.name}
                onMouseDown={(e) => e.preventDefault()}
              />
              <BaseCardFooter>
                <div className="flex items-center gap-1 text-muted-foreground">
                  <Calendar className="size-3 text-primary" />
                  <Text size="xs">{formatDate(store.createdAt)}</Text>
                </div>
              </BaseCardFooter>
            </BaseCard>
          )}

          <IndustrialCard
            tag={`${t("tag")} — ${String(index + 1).padStart(2, '0')}`}
            rev={formatDate(store.createdAt)}
            hover
            interactive
            className="group grow"
          >
            <div className="relative flex flex-1 flex-col justify-between gap-3 p-3">
              {store.coverImage ? (
                <div className="pointer-events-none absolute inset-0 mask-b-from-60% overflow-hidden">
                  <Image
                    src={store.coverImage!}
                    alt=""
                    fill
                    className="object-cover opacity-30"
                  />
                  <div className="absolute inset-0 bg-linear-to-b from-transparent to-background/90" />
                </div>
              ) : null}

              <div className="relative z-10 flex items-start gap-3">
                <Avatar
                  className="shadow-sm"
                  size="lg"
                  src={store.logoUrl ?? undefined}
                  alt={store.name}
                  shape="square"
                >
                  <Store className="size-8 text-primary" />
                </Avatar>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 min-w-0">
                    <Title size="sm" className="min-w-0 truncate">{store.name}</Title>
                    {isEmployee && (
                      <Badge variant="info" size="sm">
                        Empleado
                      </Badge>
                    )}
                    {!store.isEnabled && (
                      <Badge variant="destructive" size="sm">
                        {t("disabledBadge")}
                      </Badge>
                    )}
                    {!isEmployee && index < 5 && (
                      <InlineShortcut
                        keys={[String(index + 1)]}
                        className="pointer-events-none"
                      />
                    )}
                  </div>
                  {store.description && (
                    <Text size="xs" className="mt-0.5 truncate text-muted-foreground">
                      {store.description}
                    </Text>
                  )}
                </div>
              </div>

              <div className="relative z-10 hidden items-center gap-1 self-end opacity-0 transition-opacity duration-200 ease-out group-hover:opacity-100 group-focus-within:opacity-100 md:flex">
                <Button size="icon-xs" variant="outline" asChild tooltip={t("goToStorefront")}>
                  <Link href={`/s/${store.subdomain}`} aria-label={t("goToStorefront")}>
                    <ExternalLink className="h-4 w-4" />
                  </Link>
                </Button>
                <Button size="icon-xs" variant="outline" asChild tooltip={t("goToSales")}>
                  <Link href={`/stores/${store.subdomain}/orders`} aria-label={t("goToSales")}>
                    <ShoppingCart className="h-4 w-4" />
                  </Link>
                </Button>
                <Button size="icon-xs" variant="outline" asChild tooltip={t("goToProducts")}>
                  <Link href={`/stores/${store.subdomain}/products`} aria-label={t("goToProducts")}>
                    <Package className="h-4 w-4" />
                  </Link>
                </Button>
                <Button size="icon-xs" variant="outline" asChild tooltip={t("goToSettings")}>
                  <Link href={getStoreSettingsPath(store.subdomain)} aria-label={t("goToSettings")}>
                    <Settings className="h-4 w-4" />
                  </Link>
                </Button>
              </div>
            </div>

            <Link
              href={`/stores/${store.subdomain}`}
              className="absolute inset-0 z-1"
              aria-label={store.name}
              onMouseDown={(e) => e.preventDefault()}
            />
          </IndustrialCard>
        </>
      )}
    </motion.article>
  );
}
