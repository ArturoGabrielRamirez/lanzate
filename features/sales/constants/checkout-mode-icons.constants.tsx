import { BookMarked, CalendarDays, CheckCircle2, Clock, FileText } from 'lucide-react'

import type { PosCheckoutMode } from '@/features/sales/types/order-creation.types'

export const CHECKOUT_MODE_ICONS: Record<PosCheckoutMode, React.ElementType> = {
    PAID: CheckCircle2,
    UNPAID: Clock,
    RESERVED: BookMarked,
    PREORDER: CalendarDays,
    QUOTE: FileText,
}
