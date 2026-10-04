import { type Prisma } from '@prisma/client'

import type { ExtendedOrderEventPayload } from '@/features/sales/types/order-event-payloads.types'

export function createOrderEventData(
  orderId: string,
  actorId: string | null,
  payload: ExtendedOrderEventPayload
) {
  return {
    orderId,
    actorUserId: actorId,
    type: payload.eventType,
    from: ('from' in payload ? payload.from : undefined) as Prisma.InputJsonValue | undefined,
    to: ('to' in payload ? payload.to : undefined) as Prisma.InputJsonValue | undefined,
    metadata: ('metadata' in payload ? payload.metadata : undefined) as Prisma.InputJsonValue | undefined,
    message: ('message' in payload ? payload.message : undefined) as string | undefined,
  }
}
