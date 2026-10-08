import { Text } from '@/features/global/components/typography/text/text';
import type { PricingRowProps } from '@/features/products/types/components';

export function PricingRow({ label, value, muted }: PricingRowProps) {
  return (
    <div className="flex items-center justify-between">
      <Text size="xs" className={muted ? 'text-muted-foreground' : 'text-foreground'}>
        {label}
      </Text>
      <Text size="xs" weight="semibold" as="span" className={`font-mono tabular-nums ${muted ? 'text-muted-foreground' : 'text-foreground'}`}>
        {value}
      </Text>
    </div>
  );
}
