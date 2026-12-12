"use client";

import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/features/global/components/button/button";
import { Item } from "@/features/global/components/item/item";
import { Text } from "@/features/global/components/typography/text/text";
import type { ListBannerProps } from "@/features/global/types/list-banner.types";
import { Link } from "@/i18n/navigation";

const VARIANT_ICONS = {
  info: Info,
  warning: AlertTriangle,
  success: CheckCircle2,
  destructive: XCircle,
} as const;

/**
 * ListBanner — the short notice above a list (stock, missing schedule...). The global `Item` in its
 * small size (same look as the other notices of the app) with the matching variant, icon and `Text`
 * tone. Errors are announced as an alert, the rest as a status. The caller passes translated texts
 * (a `ListBannerSpec` can be spread in).
 */
export function ListBanner({ variant, icon, title, message, children, action, onDismiss }: ListBannerProps) {
  const t = useTranslations("global.listBanner");
  const Icon = VARIANT_ICONS[variant];
  const body = children ?? message;

  const actionButton =
    action &&
    (action.href ? (
      <Button variant="link" size="xs" noTooltip asChild>
        <Link href={action.href} onClick={action.onClick}>
          {action.label}
        </Link>
      </Button>
    ) : (
      <Button type="button" variant="link" size="xs" noTooltip onClick={action.onClick}>
        {action.label}
      </Button>
    ));

  const dismissButton = onDismiss && (
    <Button type="button" variant="ghost" size="icon-xs" noTooltip onClick={onDismiss} aria-label={t("dismiss")}>
      <X aria-hidden="true" />
    </Button>
  );

  return (
    <Item
      role={variant === "destructive" ? "alert" : "status"}
      layout="horizontal"
      size="sm"
      padding="sm"
      rounded="none"
      iconRounded="none"
      variant={variant}
      icon={icon ?? <Icon aria-hidden="true" className="size-4" />}
      iconVariant={variant}
      label={
        title && (
          <Text tone={variant} size="inherit" weight="semibold" flush asChild>
            <span>{title}</span>
          </Text>
        )
      }
      description={
        body && (
          <Text tone={variant} size="inherit" flush asChild>
            <span>{body}</span>
          </Text>
        )
      }
      descriptionClassName="whitespace-normal overflow-visible"
      suffix={
        actionButton || dismissButton ? (
          <div className="flex items-center gap-1">
            {actionButton}
            {dismissButton}
          </div>
        ) : undefined
      }
    />
  );
}
