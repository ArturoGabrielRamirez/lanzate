'use client';


import { Title } from '@/features/global/components/typography/title/title';
import type { OrderDetailStackSectionProps } from '@/features/sales/types/order-detail.types';
import { cn } from '@/features/shadcn/utils/cn';


export function OrderDetailStackSection({ title, children, className }: OrderDetailStackSectionProps) {
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <Title size="xs" className="text-muted-foreground">
        {title}
      </Title>
      {children}
    </div>
  );
}

