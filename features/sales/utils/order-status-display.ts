export function lifecycleBadgeVariant(
  status: string
): 'default' | 'secondary' | 'outline' | 'destructive' {
  switch (status) {
    case 'COMPLETED':
      return 'default';
    case 'OPEN':
      return 'secondary';
    case 'QUOTE':
      return 'outline';
    case 'CANCELLED':
      return 'destructive';
    default:
      return 'outline';
  }
}

export function paymentBadgeVariant(
  status: string
): 'default' | 'secondary' | 'outline' | 'destructive' {
  switch (status) {
    case 'PAID':
      return 'default';
    case 'UNPAID':
      return 'destructive';
    case 'PARTIALLY_PAID':
    case 'PARTIALLY_REFUNDED':
      return 'secondary';
    case 'REFUNDED':
      return 'outline';
    default:
      return 'outline';
  }
}
