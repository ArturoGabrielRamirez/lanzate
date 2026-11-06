'use server';

import { revalidatePath } from 'next/cache';

import { requireAuth } from '@/features/auth/utils';
import { actionWrapper } from '@/features/global/utils/action-wrapper';
import { formatSuccess } from '@/features/global/utils/format-response';
import {
    CHECKOUT_SETTINGS_ERROR_MESSAGES,
    CHECKOUT_SETTINGS_SUCCESS_MESSAGES,
    STORE_ERROR_MESSAGES,
    STORES_REVALIDATE_DASHBOARD_PATH,
} from '@/features/stores/constants';
import {
    RESERVATION_HOURS_OTHER_RANGE,
    RESERVATION_MINUTES_MP_RANGE,
} from '@/features/stores/constants/reservation-deadlines.constants';
import { getOwnedStoreByIdData } from '@/features/stores/data/get-owned-store-by-id.data';
import { updateReservationDeadlinesData } from '@/features/stores/data/update-reservation-deadlines.data';
import type { UpdateReservationDeadlinesInput } from '@/features/stores/types/checkout-settings.types';

const inRange = (value: number, range: { min: number; max: number }) =>
    Number.isInteger(value) && value >= range.min && value <= range.max;

/** "Plazo de reserva" (block 3): only the owner, like the other checkout settings. */
export async function updateStoreReservationDeadlinesAction(input: UpdateReservationDeadlinesInput) {
    return actionWrapper(async () => {
        const { dbUser } = await requireAuth(STORE_ERROR_MESSAGES.NOT_AUTHENTICATED);

        const ownedStore = await getOwnedStoreByIdData(input.storeId, dbUser.id);
        if (!ownedStore) throw new Error(CHECKOUT_SETTINGS_ERROR_MESSAGES.UPDATE_FAILED);

        if (
            !inRange(input.reservationMinutesMercadoPago, RESERVATION_MINUTES_MP_RANGE) ||
            !inRange(input.reservationHoursOther, RESERVATION_HOURS_OTHER_RANGE)
        ) {
            throw new Error(CHECKOUT_SETTINGS_ERROR_MESSAGES.UPDATE_FAILED);
        }

        await updateReservationDeadlinesData(input);
        revalidatePath(STORES_REVALIDATE_DASHBOARD_PATH);

        return formatSuccess(CHECKOUT_SETTINGS_SUCCESS_MESSAGES.UPDATED, null);
    });
}
