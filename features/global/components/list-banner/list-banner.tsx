"use client";

import { AlertTriangle, CheckCircle2, Info, X, XCircle } from "lucide-react";
import { useTranslations } from "next-intl";

import { BaseSurface } from "@/features/global/components/base-surface/base-surface";
import { Button } from "@/features/global/components/button/button";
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
 * ListBanner — the short notice above a list (stock, missing schedule...). Plain boxed notice:
 * `BaseSurface` plus an icon and `Text` with the matching tone. Errors are announced as an alert,
 * the rest as a status. The caller passes translated texts (a `ListBannerSpec` can be spread in).
 */
export function ListBanner({ variant, icon, title, message, children, action, onDismiss }: ListBannerProps) {
  const t = useTranslations("global.listBanner");
  const Icon = VARIANT_ICONS[variant];
  const body = children ?? message;

  return (
    <BaseSurface
      variant={variant}
      role={variant === "destructive" ? "alert" : "status"}
      padding="sm"
      rounded="sm"
      className="flex items-start gap-2"
    >
      <Text tone={variant} size="inherit" asChild>
        <span className="mt-0.5 shrink-0">{icon ?? <Icon aria-hidden="true" className="size-4" />}</span>
      </Text>
      <div className="min-w-0 flex-1">
        {title && (
          <Text tone={variant} size="sm" weight="semibold" flush>
            {title}
          </Text>
        )}
        {body && (
          <Text tone={variant} size="sm" flush>
            {body}
          </Text>
        )}
      </div>
      {action &&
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
        ))}
      {onDismiss && (
        <Button
          type="button"
          variant="ghost"
          size="icon-xs"
          noTooltip
          onClick={onDismiss}
          aria-label={t("dismiss")}
        >
          <X aria-hidden="true" />
        </Button>
      )}
    </BaseSurface>
  );
}
