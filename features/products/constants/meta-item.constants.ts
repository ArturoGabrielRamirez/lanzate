import type { DotColor } from '@/features/products/types/components';

export const DOT_COLOR_CLASS: Record<DotColor, string> = {
  success: 'bg-green-500',
  warning: 'bg-yellow-500',
  info:    'bg-blue-500',
  error:   'bg-destructive',
};
