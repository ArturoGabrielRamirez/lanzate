import { Banknote, CreditCard, DollarSign, Smartphone, Wallet } from 'lucide-react';

import type { Variants } from 'framer-motion';

export const containerVariants: Variants = {
  hidden: { opacity: 0 },
  visible: { opacity: 1, transition: { staggerChildren: 0.04 } },
};

export const itemVariants: Variants = {
  hidden: { opacity: 0, y: 8 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.25, ease: [0.4, 0, 0.2, 1] } },
};

export function paymentMethodIcon(method: string) {
  switch (method) {
    case 'CASH':
      return <Banknote className="h-4 w-4" />;
    case 'CARD':
      return <CreditCard className="h-4 w-4" />;
    case 'TRANSFER':
      return <Wallet className="h-4 w-4" />;
    case 'MERCADOPAGO':
      return <Smartphone className="h-4 w-4" />;
    default:
      return <DollarSign className="h-4 w-4" />;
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
