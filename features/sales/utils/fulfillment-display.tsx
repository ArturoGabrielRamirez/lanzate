import { Building2, Download, Package, Truck } from 'lucide-react';

export function fulfillmentStatusVariant(
  status: string
): 'default' | 'secondary' | 'outline' | 'destructive' {
  switch (status) {
    case 'COMPLETED':
      return 'default';
    case 'IN_PROGRESS':
      return 'secondary';
    case 'PENDING':
    case 'AWAITING_STOCK':
      return 'outline';
    case 'CANCELLED':
    case 'FAILED':
      return 'destructive';
    default:
      return 'outline';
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
