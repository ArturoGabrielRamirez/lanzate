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
): 'default' | 'secondary' | 'outline' | 'destructive' {
  switch (status) {
    case 'CAPTURED':
      return 'default';
    case 'AUTHORIZED':
      return 'secondary';
    case 'PENDING':
      return 'outline';
    case 'FAILED':
    case 'CANCELLED':
      return 'destructive';
    default:
      return 'outline';
  }
}
