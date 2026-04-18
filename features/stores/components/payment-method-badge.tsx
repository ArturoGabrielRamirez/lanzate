import { Badge } from '@/features/global/components/badge/badge';
import { METHOD_META } from '@/features/stores/constants/branch-payment-methods.constants';
import type { PaymentMethodBadgeProps } from '@/features/stores/types/branch-payment-methods.types';

export function PaymentMethodBadge({ method, tMethods }: PaymentMethodBadgeProps) {
    const isCustom = !!method.customKey;
    const { Icon, className } = METHOD_META[method.method];
    const name = method.label ?? tMethods(`methods.${isCustom ? 'OTHER' : method.method}`);
    const surcharge = method.surchargeValue > 0
        ? (method.surchargeType === 'PERCENTAGE' ? `+${method.surchargeValue}%` : `+$${method.surchargeValue}`)
        : null;

    return (
        <Badge variant="muted" size="lg" className="gap-1.5 font-normal">
            <Icon className={`size-4 shrink-0 ${className}`} />
            <span className="font-medium">{name}</span>
            {surcharge && (
                <span className="text-xs opacity-60">{surcharge}</span>
            )}
        </Badge>
    );
}
