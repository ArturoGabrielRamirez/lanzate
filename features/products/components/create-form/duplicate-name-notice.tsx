"use client";

import { AlertTriangle, ExternalLink } from "lucide-react";
import { useTranslations } from "next-intl";

import { Text } from "@/features/global/components/typography/text/text";
import type { DuplicateNameNoticeProps } from "@/features/products/types/duplicate-name-notice.types";
import { Link } from "@/i18n/navigation";

/**
 * A soft hint under the name field: the store already has a product with that name. It never blocks
 * (two products can share a name), it points to the existing one — in a new tab, so the form is not
 * lost — and reminds that a different version of the same product goes as a variant.
 */
export function DuplicateNameNotice({ count, match, subdomain }: DuplicateNameNoticeProps) {
  const t = useTranslations("products.create.steps.basicInfo");

  return (
    <Text role="status" size="caption" tone="warning" className="flex items-start gap-1.5">
      <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <span>
        {t("duplicateNotice", { count })}{" "}
        <Link
          href={`/stores/${subdomain}/products/${match.id}`}
          target="_blank"
          rel="noopener"
          className="inline-flex items-center gap-0.5 font-medium underline underline-offset-2"
        >
          {match.name}
          <ExternalLink className="size-3" aria-hidden />
        </Link>
        . {t("duplicateNoticeHint")}
      </span>
    </Text>
  );
}
