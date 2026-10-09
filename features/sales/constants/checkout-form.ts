import type { PosCheckoutFormState } from "@/features/sales/types/checkout-form.types";
import type { PosCheckoutMode } from "@/features/sales/types/order-creation.types";

export const CHECKOUT_TOTAL_STEPS = 1;

// PREORDER queda deliberadamente fuera de la lista de modos seleccionables en el checkout.
// Ningún tipo de fulfillment (PICKUP/DIGITAL/DELIVERY) tiene hoy un camino real para resolver
// un preorder cuando llega stock, y DELIVERY puede completarse sin descontar inventario jamás.
// El tipo `PosCheckoutMode`, `order-creation.schema.ts` y la lógica de `pos-order-transaction.service.ts`
// siguen aceptando 'PREORDER' — esto solo oculta la opción en la UI del POS, no la bloquea server-side.
// Ver docs/inventory-sale-deduction.md, hallazgo 3, antes de reactivarlo o de construir el camino de resolución.
export const ALL_CHECKOUT_MODES: PosCheckoutMode[] = [
  "PAID",
  "UNPAID",
  "RESERVED",
  "QUOTE",
];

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
