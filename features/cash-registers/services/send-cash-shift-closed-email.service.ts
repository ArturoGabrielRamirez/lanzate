import React from 'react';

import { getCashAlertContextData } from '@/features/cash-registers/data/get-cash-alert-context.data';
import { getCashShiftReceiptData } from '@/features/cash-registers/data/get-cash-shift-receipt.data';
import { listCashAlertEmailRecipientsData } from '@/features/cash-registers/data/list-cash-alert-email-recipients.data';
import type { CashAlertContext } from '@/features/cash-registers/types/cash-registers.types';
import { buildCashShiftClosedEmailProps } from '@/features/cash-registers/utils/build-cash-shift-closed-email-props';
import { CashShiftClosedEmail } from '@/features/global/components/email-templates/CashShiftClosedEmail';
import { sendEmail } from '@/features/global/services/email.service';

/**
 * Send Cash Shift Closed Email Service
 *
 * The closing receipt by mail (requirements S12, spec §4.13) to the owner and
 * the active supervisors of the store, one mail each, fire-and-forget like
 * the removal mail of `removeEmployeeService`: a send that fails is logged and
 * never reaches the close. The content is what the close froze (the same
 * data as the printed ticket), so the mail says what the ticket says.
 *
 * `context` is optional: `notifyCashEvent` already read it for the difference
 * alert and passes it along; without it, it is read here. Does nothing for a
 * shift that is not closed.
 */
export async function sendCashShiftClosedEmailService(
  storeId: string,
  shiftId: string,
  context?: CashAlertContext | null,
): Promise<void> {
  const [receipt, recipients, alertContext] = await Promise.all([
    getCashShiftReceiptData(shiftId, storeId),
    listCashAlertEmailRecipientsData(storeId),
    context ? Promise.resolve(context) : getCashAlertContextData(storeId, { shiftId }),
  ]);
  if (!receipt || !receipt.closedAt || !alertContext || recipients.length === 0) return;

  const subject = `Cierre de ${receipt.registerName} (${receipt.branchName}) en ${alertContext.storeName}`;

  for (const recipient of recipients) {
    sendEmail({
      to: recipient.email,
      subject,
      react: React.createElement(CashShiftClosedEmail, buildCashShiftClosedEmailProps(receipt, alertContext, recipient.name)),
    }).catch((e) => console.error('[sendCashShiftClosedEmailService] Email error:', e));
  }
}
