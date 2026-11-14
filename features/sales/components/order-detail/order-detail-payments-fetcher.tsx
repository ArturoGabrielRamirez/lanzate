
import { notFoundOrThrow } from '@/features/global/utils/not-found-or-throw';
import { getOrderDetailCashContextAction } from '@/features/sales/actions/get-order-detail-cash-context.action';
import { getOrderDetailAction } from '@/features/sales/actions/get-order-detail.action';
import { OrderDetailPaymentsList } from '@/features/sales/components/order-detail/order-detail-payments-list';
import { ORDER_DETAIL_NO_CASH_CONTEXT } from '@/features/sales/constants/order-detail-cash.constants';
import type { OrderDetailPaymentsFetcherProps } from '@/features/sales/types/order-detail.types';
import { getBranchPaymentMethodsAction } from '@/features/stores/actions/get-branch-payment-methods.action';
import { getMainBranchPaymentMethodsAction } from '@/features/stores/actions/get-main-branch-payment-methods.action';
import { getStoreCheckoutSettingsAction } from '@/features/stores/actions/get-store-checkout-settings.action';
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types';

export async function OrderDetailPaymentsFetcher({ orderId, storeId, canUpdateOrders, canProcessRefunds }: OrderDetailPaymentsFetcherProps) {
  const [result, settingsResult, cashResult] = await Promise.all([
    getOrderDetailAction(orderId, storeId),
    getStoreCheckoutSettingsAction(storeId),
    getOrderDetailCashContextAction(orderId, storeId),
  ]);

  if (result.hasError || !result.payload) notFoundOrThrow(result);

  const settings = !settingsResult.hasError ? settingsResult.payload : null;
  // Cash registers (§6.2): if it can't be read the list looks as with "Sin
  // cajas"; the server still applies R6 and the cash rules to every action
  const cashContext = !cashResult.hasError && cashResult.payload ? cashResult.payload : ORDER_DETAIL_NO_CASH_CONTEXT;

  let branchPaymentMethods: BranchPaymentMethodRow[] = [];
  const branchId = result.payload.branch?.id;
  if (branchId) {
    const useMainBranch = settings && !settings.perBranchPaymentMethods;
    const methodsResult = useMainBranch
      ? await getMainBranchPaymentMethodsAction(storeId)
      : await getBranchPaymentMethodsAction(branchId, storeId);
    branchPaymentMethods = methodsResult.payload ?? [];
  }

  return (
    <OrderDetailPaymentsList
      payments={result.payload.payments}
      currency={result.payload.currency}
      orderId={orderId}
      orderLifecycleStatus={result.payload.lifecycleStatus}
      orderPaymentStatus={result.payload.paymentStatus}
      total={result.payload.total}
      paidTotal={result.payload.paidTotal}
      checkoutSettings={settings}
      branchPaymentMethods={branchPaymentMethods}
      canUpdateOrders={canUpdateOrders}
      canProcessRefunds={canProcessRefunds}
      cashContext={cashContext}
    />
  );
}
