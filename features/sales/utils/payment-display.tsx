import { Banknote, CreditCard, DollarSign, Smartphone, Wallet } from 'lucide-react';

export function paymentMethodIcon(method: string) {
  switch (method) {
    case 'CASH':
      return <Banknote className="size-4" />;
    case 'CARD':
      return <CreditCard className="size-4" />;
    case 'TRANSFER':
      return <Wallet className="size-4" />;
    case 'MERCADOPAGO':
      return <Smartphone className="size-4" />;
    default:
      return <DollarSign className="size-4" />;
  }
}

export function paymentStatusVariant(
  status: string
): 'success' | 'info' | 'warning' | 'danger' | 'muted' {
  switch (status) {
    case 'CAPTURED':
      return 'success';
    case 'AUTHORIZED':
      return 'warning';
    case 'PENDING':
      return 'info';
    case 'FAILED':
    case 'CANCELLED':
      return 'danger';
    default:
      return 'muted';
  }
}
