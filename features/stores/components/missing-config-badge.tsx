import { useTranslations } from "next-intl";

import { Badge } from "@/features/global/components/badge/badge";
import type { MissingConfigBadgeProps } from "@/features/stores/types/branch-payment-methods.types";

/**
 * MissingConfigBadge
 *
 * Warning badge displayed when an enabled payment method is missing required
 * collection data (e.g., TRANSFER without alias, MERCADOPAGO without aliasMp/paymentLink).
 */
export function MissingConfigBadge({ className }: MissingConfigBadgeProps) {
    const t = useTranslations("store.create.branch.steps.paymentMethods.warnings");

    return (
        <Badge variant="warning" size="sm" className={className} data-testid="missing-config-badge">
            {t("missingRequired")}
        </Badge>
    );
}
