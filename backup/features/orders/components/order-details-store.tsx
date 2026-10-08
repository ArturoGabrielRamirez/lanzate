import { MapPin, Phone, StoreIcon } from "lucide-react"

import { OpenChatButton } from "@/features/orders/components/open-chat-button"
import { type OrderDetailsStoreProps } from "@/features/orders/types"
import { Card, CardHeader, CardTitle, CardContent, CardFooter } from "@/features/shadcn/components/ui/card"
import { cn } from "@/lib/utils"

function OrderDetailsStore({ order }: OrderDetailsStoreProps) {

    return (
        <Card>
            <CardHeader>
                <CardTitle className="flex items-center gap-2 justify-between">
                    <h3 className="text-xl font-medium">
                        Tienda
                    </h3>
                    <StoreIcon />
                </CardTitle>
            </CardHeader>
            <CardContent className="grow">
                <p className="text-muted-foreground mb-4">¿Necesitas ayuda? Contacta con la tienda.</p>
                <div className="flex items-center gap-2">
                    <Phone className="size-4" />
                    <p className="text-muted-foreground">{order.branch.phone || "Teléfono no disponible"}</p>
                </div>
                <div className="flex items-center gap-2">
                    <MapPin className="size-4" />
                    <p className="text-muted-foreground">{order.branch.address || "Dirección no disponible"}</p>
                </div>
            </CardContent>
            <CardFooter className="flex justify-end">
                <div className={cn(order.status === "COMPLETED" && "opacity-50 pointer-events-none cursor-not-allowed")}>
                    <OpenChatButton
                        roomId={String(order.id)}
                        username="Customer"
                        messageType="CUSTOMER_TO_STORE"
                    />
                </div>
            </CardFooter>
        </Card>
    )
}
export { OrderDetailsStore }