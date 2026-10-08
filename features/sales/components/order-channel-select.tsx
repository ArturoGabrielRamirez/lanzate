'use client';

import { ChevronDown } from 'lucide-react';
import { useTranslations } from 'next-intl';

import { Button } from '@/features/global/components/button/button';
import type { OrderChannelSelectProps } from '@/features/sales/types/components';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/features/shadcn/components/ui/dropdown-menu';
import { cn } from '@/features/shadcn/utils/cn';

export function OrderChannelSelect({
  value,
  onChange,
  className = '',
  open,
  onOpenChange,
}: OrderChannelSelectProps) {
  const t = useTranslations();
  const channelOptions = [
    { value: '', label: t('orders.filters.channelAll') },
    { value: 'POS', label: t('orders.channel.POS') },
    { value: 'STOREFRONT', label: t('orders.channel.STOREFRONT') },
  ];

  const currentOption = channelOptions.find((o) => o.value === value) ?? channelOptions[0];

  return (
    <DropdownMenu open={open} onOpenChange={onOpenChange}>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" className={cn('justify-between w-full md:w-44', className)}>
          <span className="truncate">{currentOption.label}</span>
          <ChevronDown className="h-4 w-4 shrink-0 opacity-50" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-44">
        {channelOptions.map((option) => (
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
