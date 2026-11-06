import type { UpdateReservationDeadlinesInput } from '@/features/stores/types/checkout-settings.types'
import { prisma } from '@/lib/prisma'

/** Saves how long unpaid online orders hold their stock (block 3); new reservations use it. */
export async function updateReservationDeadlinesData(input: UpdateReservationDeadlinesInput): Promise<void> {
  const data = {
    reservationMinutesMercadoPago: input.reservationMinutesMercadoPago,
    reservationHoursOther: input.reservationHoursOther,
  }
  await prisma.storeCheckoutSettings.upsert({
    where: { storeId: input.storeId },
    create: { storeId: input.storeId, ...data },
    update: data,
  })
}
