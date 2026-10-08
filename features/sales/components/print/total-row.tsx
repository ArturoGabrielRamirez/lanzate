import type { TotalRowProps } from '@/features/sales/types/order-detail.types';

export function TotalRow({ label, value, className }: TotalRowProps) {
  return (
    <div className={`flex justify-between items-center text-[12px] ${className ?? ''}`}>
      <span className="text-black/60">{label}</span>
      <span className="font-mono">{value}</span>
    </div>
  );
}
