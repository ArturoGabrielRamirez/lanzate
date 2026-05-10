import { Badge } from "@/features/global/components/badge/badge";
import type { AliasPillProps } from "@/features/stores/types/branch-payment-methods.types";

/**
 * AliasPill
 *
 * Displays a muted badge chip with a truncated alias string (max 24 chars).
 * Used inline next to the method name in payment method rows.
 */
export function AliasPill({ alias, className }: AliasPillProps) {
    const displayText = alias.length > 24 ? `${alias.slice(0, 24)}…` : alias;

    return (
        <Badge variant="muted" size="sm" className={className} data-testid="alias-pill">
            {displayText}
        </Badge>
    );
}
