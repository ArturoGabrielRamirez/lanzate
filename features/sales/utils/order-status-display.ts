type BadgeVariant = 'default' | 'secondary' | 'destructive' | 'outline' | 'success' | 'info' | 'warning' | 'muted' | 'danger';

export function lifecycleBadgeVariant(status: string): BadgeVariant {
  switch (status) {
    case 'COMPLETED': return 'success';
    case 'OPEN':      return 'info';
    case 'QUOTE':     return 'muted';
    case 'CANCELLED': return 'danger';
    default:          return 'muted';
  }
}

export function paymentBadgeVariant(status: string): BadgeVariant {
  switch (status) {
    case 'PAID':               return 'success';
    case 'UNPAID':             return 'danger';
    case 'PARTIALLY_PAID':
    case 'PARTIALLY_REFUNDED': return 'warning';
    case 'REFUNDED':           return 'muted';
    default:                   return 'muted';
  }
}

export function fulfillmentStatusVariant(status: string): BadgeVariant {
  switch (status) {
    case 'COMPLETED':      return 'success';
    case 'IN_PROGRESS':    return 'info';
    case 'PENDING':        return 'info';
    case 'AWAITING_STOCK': return 'warning';
    case 'CANCELLED':
    case 'FAILED':         return 'danger';
    default:               return 'muted';
  }
}
