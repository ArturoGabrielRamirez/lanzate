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
        <DropDrawer>
          <IndustrialCard
            tag={`${t("tag")} — ${String(index + 1).padStart(2, '0')}`}
            rev={formatDate(store.createdAt)}
            hover
            grainy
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
      ) : (

        <IndustrialCard
          tag={`${t("tag")} — ${String(index + 1).padStart(2, '0')}`}
          rev={formatDate(store.createdAt)}
          hover
          interactive
          grainy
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
      )}
    </motion.article>
  );
}
