'use server';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import { getStoreMpConnectionData } from '@/features/marketplace/data/get-store-mp-connection.data';
import {
    BRANCH_PAYMENT_METHODS_SUCCESS_MESSAGES,
    STORE_ERROR_MESSAGES,
} from '@/features/stores/constants/messages';
import { requireStoreAccessForAction } from '@/features/stores/services/require-store-access.service';

/**
 * Whether the store has Mercado Pago connected, for the payment methods form
 * (M21): it warns, and blocks an MP method with no manual data, the same way
 * updateBranchPaymentMethodsAction does. Same permission as saving the methods
 * — getMercadoPagoConnectionStatusAction is owner-only and refreshes tokens.
 */
export async function getStoreMpConnectedAction(storeId: string) {
    return actionWrapper<boolean>(async () => {
        const { dbUser } = await requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED);

        await requireStoreAccessForAction(storeId, dbUser.id, 'can_manage_branches');

        const connection = await getStoreMpConnectionData(storeId);

        return formatSuccess(BRANCH_PAYMENT_METHODS_SUCCESS_MESSAGES.FETCHED, connection?.status === 'CONNECTED');
    });
}
