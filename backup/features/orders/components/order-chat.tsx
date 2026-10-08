import { Suspense } from "react"

import { getUserInfo } from "@/features/global/actions/get-user-info.action"
import { getMessagesFromOrderAction } from "@/features/orders/actions/get-messages-from-order.action"
import { OrderChatWrapper } from "@/features/orders/components/order-chat-wrapper"
import { type OrderChatProps } from "@/features/orders/types"

async function OrderChat({ storeSlug, orderId }: OrderChatProps) {
    const { payload: user } = await getUserInfo()
    const { payload: messages } = await getMessagesFromOrderAction({ storeSlug, orderId })

    return (
        <Suspense fallback={<div className="flex-1 flex items-center justify-center">Cargando mensajes...</div>}>
            <OrderChatWrapper 
                messages={messages || []} 
                currentUser={user} 
                orderId={orderId} 
            />
        </Suspense>
    )
}
export { OrderChat }