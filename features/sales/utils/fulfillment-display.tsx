import { Building2, Download, Package, Truck } from 'lucide-react';

export function fulfillmentStatusVariant(
  status: string
): 'success' | 'info' | 'warning' | 'danger' | 'muted' {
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

export function fulfillmentTypeIcon(type: string) {
  switch (type) {
    case 'DELIVERY':
      return <Truck className="h-4 w-4" />;
    case 'PICKUP':
      return <Building2 className="h-4 w-4" />;
    case 'DIGITAL':
      return <Download className="h-4 w-4" />;
    default:
      return <Package className="h-4 w-4" />;
  }
}
