'use client';

import * as React from 'react';

import { Item } from '@/features/global/components/item/item';
import { Text } from '@/features/global/components/typography/text/text';
import type { OrderDetailRowShellProps } from '@/features/sales/types/order-detail.types';
import { cn } from '@/features/shadcn/utils/cn';


export function OrderDetailRowShell({
  icon,
  title,
  subtitle,
  description,
  right,
  className,
  itemProps,
}: OrderDetailRowShellProps) {
  const renderedTitle = React.isValidElement(title) ? (
    <Text asChild>
      {title}
    </Text>
  ) : (
    <Text>{title}</Text>
  );

  const renderedSubtitle = subtitle
    ? React.isValidElement(subtitle)
      ? (
        <Text asChild size="xs" className="font-mono text-muted-foreground hidden sm:block">
          {subtitle}
        </Text>
      )
      : (
        <Text size="xs" className="font-mono text-muted-foreground hidden sm:block">
          {subtitle}
        </Text>
      )
    : null;

  return (
    <Item
      layout="horizontal"
      size="sm"
      padding="sm"
      rounded="md"
      variant="ghost"
      hover="primary"
      grainy
      icon={icon}
      iconVariant="default"
      iconSize="md"
      label={
        <div>
          {renderedTitle}
          {renderedSubtitle}
        </div>
      }
      description={description}
      suffix={right}
      className={cn(className)}
      {...itemProps}
    />
  );
}

