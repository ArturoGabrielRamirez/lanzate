import { Badge } from "@/features/global/components/badge/badge";
import { METHOD_META } from "@/features/stores/constants/branch-payment-methods.constants";
import type { PaymentMethodBadgeProps } from "@/features/stores/types/branch-payment-methods.types";

export function PaymentMethodBadge({
  method,
  tMethods,
}: PaymentMethodBadgeProps) {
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

  return (
    <Badge
      variant="muted"
      size="md"
      shape="circle"
      tooltip={tooltipLabel}
      className="p-1"
    >
      <Icon className={`size-3.5 shrink-0 ${className}`} />
    </Badge>
  );
}
