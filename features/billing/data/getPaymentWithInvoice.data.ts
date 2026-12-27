/**
 * Get Payment With Invoice Data Function
 *
 * Pure database operation to retrieve a payment by its ID along with
 * its associated invoice data, only if the payment belongs to the
 * subscription of the given user.
 * Does NOT contain business logic - only database interaction.
 *
 * A payment that does not exist and a payment of another user both
 * return null, so callers cannot tell them apart.
 *
 * @param paymentId - The payment ID
 * @param userId - The owner of the subscription the payment belongs to
 * @returns The payment record with invoice or null if not found or not owned
 *
 * @example
 * const paymentWithInvoice = await getPaymentWithInvoiceData('payment-123', 'user-456');
 */

import { type PaymentWithInvoice } from '@/features/billing/types/billing';
import { prisma } from '@/lib/prisma';


export async function getPaymentWithInvoiceData(
  paymentId: string,
  userId: string
): Promise<PaymentWithInvoice | null> {
  const payment = await prisma.payment.findFirst({
    where: { id: paymentId, subscription: { userId } },
    include: {
      invoice: true,
    },
  });

  return payment;
}
