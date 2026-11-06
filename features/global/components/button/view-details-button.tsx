"use client";

import { Eye } from "lucide-react";
import { useTranslations } from "next-intl";

import { Button } from "@/features/global/components/button/button";
import type { ViewDetailsButtonProps } from "@/features/global/types/view-details-button.types";
import { Link } from "@/i18n/navigation";

/**
 * ViewDetailsButton — the way every list opens the page of one record (product, order, branch...).
 * An eye, not an arrow: the arrow (↗) means "leaves the app", and this stays inside it.
 */
export function ViewDetailsButton({
  href,
  label,
  size = "icon-sm",
  variant = "outline",
  onClick,
  ...rest
}: ViewDetailsButtonProps) {
  const t = useTranslations("global.actions");
  const text = label ?? t("viewDetails");

  return (
    <Button size={size} variant={variant} aria-label={text} tooltip={text} asChild {...rest}>
      <Link href={href} onClick={onClick}>
        <Eye className="h-4 w-4" />
      </Link>
    </Button>
  );
}
