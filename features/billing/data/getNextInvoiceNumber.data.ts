/**
 * Get Next Invoice Number Data Function
 *
 * Pure database operation to generate the next sequential invoice number.
 * Format: INV-YYYY-NNNN (e.g., INV-2026-0001)
 * Does NOT contain business logic - only database interaction.
 *
 * @param _subscriptionId - The subscription ID (reserved for future scoping)
 * @returns The next invoice number string
 *
 * @example
 * const invoiceNumber = await getNextInvoiceNumberData('sub-123');
 * // Returns: 'INV-2026-0001'
 */

import {
  INVOICE_NUMBER_PADDING,
  INVOICE_NUMBER_PREFIX,
} from '@/features/billing/constants/invoice.constants';
import { prisma } from '@/lib/prisma';

export async function getNextInvoiceNumberData(
  _subscriptionId: string
): Promise<string> {
  const currentYear = new Date().getFullYear();

  // Find the highest invoice number for the current year
  const lastInvoice = await prisma.invoice.findFirst({
    where: {
      invoiceNumber: {
        startsWith: `${INVOICE_NUMBER_PREFIX}${currentYear}-`,
      },
    },
    orderBy: {
      invoiceNumber: 'desc',
    },
  });

  let nextSequence = 1;

  if (lastInvoice) {
    // Extract the sequence number from the last invoice
    const parts = lastInvoice.invoiceNumber.split('-');
    const lastSequence = parseInt(parts[2], 10);
    nextSequence = lastSequence + 1;
  }

  // Format with leading zeros
  const sequenceStr = nextSequence.toString().padStart(INVOICE_NUMBER_PADDING, '0');

  return `${INVOICE_NUMBER_PREFIX}${currentYear}-${sequenceStr}`;
}
