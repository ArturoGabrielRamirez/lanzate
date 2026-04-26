import {
  BookMarked,
  CalendarDays,
  CheckCircle2,
  Clock,
  FileText,
} from "lucide-react";

import type { PosCheckoutFormState } from "@/features/sales/types/checkout-form.types";
import type { PosCheckoutMode } from "@/features/sales/types/order-creation.types";

export const CHECKOUT_TOTAL_STEPS = 1;

export const ALL_CHECKOUT_MODES: PosCheckoutMode[] = [
  "PAID",
  "UNPAID",
  "RESERVED",
  "PREORDER",
  "QUOTE",
];

export const CHECKOUT_MODE_ICONS: Record<PosCheckoutMode, React.ElementType> = {
  PAID: CheckCircle2,
  UNPAID: Clock,
  RESERVED: BookMarked,
  PREORDER: CalendarDays,
  QUOTE: FileText,
};

export const MODES_WITHOUT_PAYMENT = ["UNPAID", "QUOTE"] as const;
export const MODES_ALLOW_PARTIAL = ["RESERVED", "PREORDER"] as const;
export const BAR_SEGMENTS = 14;

export const CHECKOUT_INITIAL_VALUES: PosCheckoutFormState = {
  // Step 1 — Orden
  checkoutMode: "PAID",
  customerName: "",
  customerEmail: "",
  customerPhone: "",
  notes: "",
  quoteExpiresAt: "",

  // Step 2 — Pago
  // Initialized dynamically by CheckoutPaymentStep based on cart total
  payments: [],

  // Step 3 — Entrega
  fulfillmentType: "PICKUP",
  scheduledFor: "",
  pickupBranchId: "",
  deliveryAddress: {
    street: "",
    city: "",
    state: "",
    zipCode: "",
    country: "",
    notes: "",
  },
};
