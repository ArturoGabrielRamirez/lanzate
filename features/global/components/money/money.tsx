import { Text } from "@/features/global/components/typography/text/text"
import { type MoneyProps } from "@/features/global/types/money.types"
import { formatMoney } from "@/features/global/utils/format-money"

/** An amount of money: mono, equal-width digits, aligned to the right. */
export function Money({ amount, currency, tone }: MoneyProps) {
    return (
        <Text size="inherit" tone={tone} mono tabular align="right">
            {formatMoney(amount, currency)}
        </Text>
    )
}
