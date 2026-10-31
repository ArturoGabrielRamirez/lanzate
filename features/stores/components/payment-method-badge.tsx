import { Badge } from "@/features/global/components/badge/badge";
import { ACCOUNT_PAYMENT_AVAILABLE } from "@/features/sales/constants/payment-methods";
import { MissingConfigBadge } from "@/features/stores/components/missing-config-badge";
import { METHOD_META } from "@/features/stores/constants/branch-payment-methods.constants";
import type { PaymentMethodBadgeProps } from "@/features/stores/types/branch-payment-methods.types";
import { isMissingRequired } from "@/features/stores/utils/branch-payment-methods.utils";

export function PaymentMethodBadge({
  method,
  tMethods,
  showWarning = false,
}: PaymentMethodBadgeProps) {
  // A saved cuenta corriente row stays in the DB but isn't shown while paused
  if (method.method === "ACCOUNT" && !ACCOUNT_PAYMENT_AVAILABLE) return null;

  const isCustom = !!method.customKey;
  const { Icon, className } = METHOD_META[method.method];
  const name =
    method.label ?? tMethods(`methods.${isCustom ? "OTHER" : method.method}`);
  const surcharge =
    method.surchargeValue > 0
      ? method.surchargeType === "PERCENTAGE"
        ? `+${method.surchargeValue}%`
        : `+$${method.surchargeValue}`
      : null;

  const tooltipLabel = surcharge ? `${name} ${surcharge}` : name;
  const isMissing = showWarning && method.isEnabled && !isCustom && isMissingRequired(method);

  return (
    <div className="relative inline-flex items-center">
      <Badge
        variant="muted"
        size="md"
        shape="circle"
        tooltip={tooltipLabel}
        className="p-1"
      >
        <Icon className={`size-3.5 shrink-0 ${className}`} />
      </Badge>
      {isMissing && (
        <span
          className="absolute -right-0.5 -top-0.5 flex h-2 w-2 rounded-full bg-yellow-500"
          aria-label="Falta configurar"
          data-testid="payment-badge-warning-dot"
        />
      )}
    </div>
  );
}
