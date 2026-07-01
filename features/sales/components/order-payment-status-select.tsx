'use client';

import { ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/features/global/components/button/button';
import type { OrderPaymentStatusSelectProps } from '@/features/sales/types/components';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/features/shadcn/components/ui/dropdown-menu';
import { cn } from '@/features/shadcn/utils/cn';

export function OrderPaymentStatusSelect({
  value,
  onChange,
  className = '',
  open,
  onOpenChange,
}: OrderPaymentStatusSelectProps) {
  const t = useTranslations();
  const statusOptions = [
    { value: '', label: t('orders.filters.paymentStatusAll') },
    { value: 'UNPAID', label: t('orders.paymentStatus.UNPAID') },
    { value: 'PARTIALLY_PAID', label: t('orders.paymentStatus.PARTIALLY_PAID') },
    { value: 'PAID', label: t('orders.paymentStatus.PAID') },
    { value: 'PARTIALLY_REFUNDED', label: t('orders.paymentStatus.PARTIALLY_REFUNDED') },
    { value: 'REFUNDED', label: t('orders.paymentStatus.REFUNDED') },
  ];

  const currentOption = statusOptions.find((o) => o.value === value) ?? statusOptions[0];

  return (
    <DropdownMenu open={open} onOpenChange={onOpenChange}>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className={cn('justify-between w-full md:w-44', className)}>
          <span className="truncate">{currentOption.label}</span>
          <ChevronDown className="h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        {statusOptions.map((option) => (
          <DropdownMenuItem
            key={option.value}
            onClick={() => onChange(option.value)}
            className={value === option.value ? 'bg-accent text-accent-foreground' : ''}
          >
            {option.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
