"use client";

import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";

import { getDeleteSaleEventNamesAction } from "@/features/products/actions/get-delete-sale-event-names.action";
import { VARIANT_DETAIL_MESSAGES } from "@/features/products/constants";
import type { DeleteSaleEventNoticeTarget } from "@/features/products/data/get-delete-sale-event-names.data";

interface UseDeleteSaleEventNoticeOptions {
  storeId: string | undefined;
  /** null when the dialog doesn't delete anything (e.g. converting the last variant to simple) */
  target: DeleteSaleEventNoticeTarget | null;
  /** Fetches only while the dialog is open */
  open: boolean;
}

function targetKey(storeId: string, target: DeleteSaleEventNoticeTarget): string {
  return "variantId" in target ? `${storeId}:v:${target.variantId}` : `${storeId}:p:${target.productId}`;
}

/**
 * "Esta variante está en la promo «X» y va a salir de ella." — the campaigns a
 * delete takes the variant or product out of (sales-bajo-variant-hard-delete-history.md).
 * Asks the server each time the dialog opens; returns null while loading, on
 * error, or when it isn't in any campaign, so the dialog just shows its usual text.
 */
export function useDeleteSaleEventNotice({ storeId, target, open }: UseDeleteSaleEventNoticeOptions): string | null {
  const t = useTranslations();
  const [result, setResult] = useState<{ key: string; names: string[] } | null>(null);

  const key = storeId && target ? targetKey(storeId, target) : null;
  const isVariant = target !== null && "variantId" in target;

  useEffect(() => {
    if (!open || !key || !storeId || !target) return;
    let cancelled = false;
    getDeleteSaleEventNamesAction(storeId, target).then((response) => {
      if (cancelled || response.hasError) return;
      setResult({ key, names: response.payload ?? [] });
    });
    return () => {
      cancelled = true;
    };
    // `target` is an object literal at every caller; `key` identifies it
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, key]);

  if (!open || !key || result?.key !== key || result.names.length === 0) return null;

  return t(isVariant ? VARIANT_DETAIL_MESSAGES.SALE_EVENTS_NOTICE_VARIANT : VARIANT_DETAIL_MESSAGES.SALE_EVENTS_NOTICE_PRODUCT, {
    count: result.names.length,
    names: result.names.map((name) => `«${name}»`).join(", "),
  });
}

/** The dialog's description with the campaign notice appended, when there is one. */
export function withSaleEventNotice(description: string, notice: string | null): string {
  return notice ? `${description} ${notice}` : description;
}
