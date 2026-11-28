/**
 * Order Detail Component Types
 *
 * Props interfaces for all order detail page components.
 */


import type { ItemProps } from '@/features/global/types/item.types';
import type { RefundReturnBranchOptions } from '@/features/sales/types/order-management.types';
import type { OrderReopenBlocker } from '@/features/sales/types/order-reopen.types';
import type { SerializedOrderDetail } from '@/features/sales/utils/serialize-order-detail';
import type { BranchPaymentMethodRow } from '@/features/stores/types/branch-payment-methods.types';
import type { CheckoutSettingsRow } from '@/features/stores/types/checkout-settings.types';

import type { CashRegisterMode, CashShiftStatus, DigitalStatus, FulfillmentStatus, DeliveryStatus, PickupStatus, RefundCashSource } from '@prisma/client';
import type { ReactNode } from 'react';

export type Order = SerializedOrderDetail;

// ── Cash registers in the order detail (cash registers spec §6.2, stage 11) ──

/** The shift a payment belongs to, as the order detail shows it (the "Caja principal · turno de Ana" line and R6). */
export interface OrderDetailPaymentShift {
  status: CashShiftStatus;
  registerName: string;
  /** null: the cashier's account was anonymized. */
  cashierName: string | null;
  /** ISO date the shift was opened ("turno de Ana del 10/11, 09:12"). */
  openedAt: string;
  /** The viewer is the shift's own cashier. */
  isViewerShift: boolean;
}

/** What `getOrderDetailCashContextData` reads: the store's side, without the viewer's permissions. */
export interface OrderDetailCashContextRow {
  /** Effective mode: `DISABLED` for a store outside the release flag (§4.18). */
  mode: CashRegisterMode;
  /** The viewer's own open shift at this store; always null with `DISABLED`. */
  openShift: { id: string; registerName: string } | null;
  /**
   * The shift of every payment of the order that has one, by shift id. Read
   * whatever the mode: the server applies R6 to any payment of a shift (§4.9).
   */
  paymentShifts: Record<string, OrderDetailPaymentShift>;
}

/**
 * The viewer's cash-registers context in the order detail (§6.2): the mode,
 * whether they have an open shift, and what they may do with payments of a
 * shift (R6). Only hides and explains: the server always decides.
 */
export interface OrderDetailCashContext extends OrderDetailCashContextRow {
  isOwner: boolean;
  /** Owner or `can_supervise_cash_registers`. */
  isSupervisor: boolean;
}

/** What R6 lets the viewer do with one payment (`getPaymentShiftAccess`). */
export interface PaymentShiftAccess {
  /** "Cambiar método" and "Anular" may show (each still needs its own permission). */
  allowed: boolean;
  /** The payment's shift is closed: the dialog asks for a reason and warns about the adjustment. */
  closedShift: OrderDetailPaymentShift | null;
}

export interface RefundCashSourceFieldProps {
  orderId: string;
  cashContext: OrderDetailCashContext;
  value: RefundCashSource;
  onValueChange: (value: RefundCashSource) => void;
  /** What leaves the drawer, for the R4 warning. */
  amount: number | null | undefined;
  /** Which dialog asks (`getRefundCashCheckAction`'s permission). */
  source: 'REFUND' | 'CANCEL';
}

/** `useRefundCashCheck`: the R4 warning of a refund or deposit given back from the drawer (§4.10). */
export interface UseRefundCashCheckOptions {
  orderId: string;
  amount: number | null | undefined;
  /** Only when the money leaves the drawer of an open shift; otherwise nothing is asked. */
  enabled: boolean;
  source: 'REFUND' | 'CANCEL';
}

/** The "Se registra como ajuste del turno de X del 10/11" warning of a closed shift (R6, §6.2). */
export interface ClosedShiftAdjustmentNoticeProps {
  shift: OrderDetailPaymentShift;
}

export interface VoidPaymentReasonDialogProps {
  orderId: string;
  paymentId: string;
  closedShift: OrderDetailPaymentShift;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export interface OrderDetailEmptyStateProps {
  icon: ReactNode;
  text: ReactNode;
  className?: string;
}

export interface OrderDetailRowShellProps {
  icon: ReactNode;
  title: ReactNode;
  subtitle?: ReactNode;
  description?: ReactNode;
  right?: ReactNode;
  className?: string;
  itemProps?: Omit<ItemProps, 'icon' | 'label' | 'description' | 'suffix' | 'children'>;
}

export interface OrderDetailStackSectionProps {
  title: ReactNode;
  children: ReactNode;
  className?: string;
}



export interface OrderDetailPageProps {
  params: Promise<{ subdomain: string; orderId: string; locale: string }>
}

export interface OrderPrintPageProps {
  params: Promise<{ subdomain: string; orderId: string; locale: string }>
}

export interface OrderDetailContentProps {
  orderId: string;
  storeId: string;
  subdomain: string;
  canProcessRefunds: boolean;
  canUpdateOrders: boolean;
  /** Owner or can_process_refunds/can_manage_store — "Deshacer retiro/entrega" (M29 resto). */
  canUndoHandoverPermission: boolean;
}

export interface OrderDetailInfoFetcherProps {
  orderId: string;
  storeId: string;
}

export interface OrderDetailsCardProps {
  order: Order;
}

export interface GetPaymentActionFlagsInput {
  payment: {
    method: string;
    status: string;
    cashShiftId: string | null;
    mpPaymentId?: string | null;
    mpExternalReference?: string | null;
    mpPreferenceId?: string | null;
  };
  orderLifecycleStatus: string;
  canUpdateOrders: boolean;
  canProcessRefunds: boolean;
  cashContext: OrderDetailCashContext;
}

/** What a payment can do: change its method, be voided, and the access to its cash shift (R6). */
export interface PaymentActionFlags {
  canChange: boolean;
  canVoid: boolean;
  shiftAccess: PaymentShiftAccess;
}

/** A "when" row of a fulfillment card (picked up, dispatched, delivered). */
export interface OrderTimeRow {
  key: string;
  label: string;
  value: string;
}

/** A line of the order as a row of the details card: product and variant, quantity and line total. */
export interface OrderItemRow {
  key: string;
  label: string;
  value: string;
}

export interface OrderFulfillmentWidgetProps {
  fulfillments: Order['fulfillments'];
  channel: Order['channel'];
  branchName: string | null;
}

export interface OrderDetailActionsCardProps {
  orderId: string;
  lifecycleStatus: Order['lifecycleStatus'];
  refundableAmount: number;
  currency: string;
  canProcessRefunds: boolean;
  refundableEntries: OrderRefundableEntry[];
  refundLines: OrderRefundLine[];
  /** Any successful refund, by hand or MercadoPago — shows the refund receipt. */
  hasSucceededRefund: boolean;
  /** Refunds made in the MercadoPago panel that still have to say which products came back (A1-MP, phase 3). */
  panelRefunds: PanelRefundAwaitingItems[];
  /** Some goods were already picked up or delivered: cancelling doesn't restock them (D7). */
  hasHandedOverGoods: boolean;
  /** Cancelled order: whether this person sees "Reactivar pedido" and why it's off, if it is (M23). */
  reopen: { blocker: OrderReopenBlocker | null } | null;
  /** Where a local refund or the deposit comes from (cash registers §6.2). Absent = "Sin cajas". */
  cashContext?: OrderDetailCashContext;
}

/** A refund the webhook recorded from the MercadoPago panel, with no products marked yet. */
export interface PanelRefundAwaitingItems {
  id: string;
  amount: number;
  processedAt: string | null;
}

export interface PanelRefundItemsDialogProps {
  orderId: string;
  refund: PanelRefundAwaitingItems;
  currency: string;
  lines: OrderRefundLine[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export interface ReturnToStoreDialogProps {
  orderId: string;
  fulfillmentId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export interface UndoHandoverDialogProps {
  orderId: string;
  fulfillmentId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export interface OrderDetailActionsFetcherProps {
  orderId: string;
  storeId: string;
  canProcessRefunds: boolean;
  canUpdateOrders: boolean;
}

export interface OrderDetailCustomerFetcherProps {
  orderId: string;
  storeId: string;
  subdomain: string;
}

export interface OrderDetailCustomerProps {
  order: Order;
}

export interface OrderDetailItemsFetcherProps {
  orderId: string;
  storeId: string;
  subdomain: string;
}

export interface OrderDetailItemsListProps {
  items: Order['items'];
  currency: string;
  subdomain: string;
  /** orderItemId → campaign name saved at sale time (see getLineCampaigns). */
  campaignNames: Record<string, string>;
}

export interface OrderItemCardRowProps {
  item: Order['items'][number];
  currency: string;
  subdomain: string;
  gridCols: string;
  /** Campaign that gave this line its discount, or null. */
  campaignName: string | null;
}

export interface OrderDetailPaymentsFetcherProps {
  orderId: string;
  storeId: string;
  canUpdateOrders: boolean;
  /** Voiding a payment needs "Procesar reembolsos" (point 13). */
  canProcessRefunds: boolean;
}

export type Payment = Order['payments'][number];

export interface PaymentCardRowProps {
  payment: Payment;
  currency: string;
  /** The payment's register line (cash registers §6.2). Absent = "Sin cajas". */
  cashContext?: OrderDetailCashContext;
}

export interface PaymentActionsProps {
  payment: Payment;
  currency: string;
  orderId: string;
  branchPaymentMethods?: BranchPaymentMethodRow[];
  flags: PaymentActionFlags;
  /** Method name added to the buttons when the card has several payments with actions. */
  methodLabel?: string;
}

export interface OrderDetailPaymentsListProps {
  payments: Order['payments'];
  currency: string;
  orderId: string;
  orderLifecycleStatus: string;
  orderPaymentStatus: string;
  total: number;
  paidTotal: number;
  checkoutSettings?: CheckoutSettingsRow | null;
  branchPaymentMethods?: BranchPaymentMethodRow[];
  canUpdateOrders: boolean;
  canProcessRefunds: boolean;
  /** Cash registers (§6.2). Absent = "Sin cajas": the list looks as before. */
  cashContext?: OrderDetailCashContext;
}

export interface ChangePaymentMethodDialogProps {
  orderId: string;
  payment: Payment;
  currency: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  branchPaymentMethods?: BranchPaymentMethodRow[];
  /** The payment's shift is closed (R6, §4.9): asks for a reason and warns about the adjustment. */
  closedShift?: OrderDetailPaymentShift | null;
}

export interface OrderDetailFulfillmentFetcherProps {
  orderId: string;
  storeId: string;
  subdomain: string;
  canUndoHandoverPermission: boolean;
}

export type Fulfillment = Order['fulfillments'][number];

export interface FulfillmentCardProps {
  fulfillment: Fulfillment;
  subdomain: string;
  hideHeader?: boolean;
  /** The order's buyer email — where the download links go (fase 6 of sales-digital-delivery-plan.md). */
  customerEmail?: string | null;
  /**
   * This fulfillment's own action buttons, when the order has more than one
   * (a mixed physical + digital order, or several physical groups): the outer
   * card's footer can only act on one of them (sales-digital-delivery-plan.md, pendientes).
   */
  actions?: ReactNode;
}

export interface DigitalDownloadsPanelProps {
  orderId: string;
  fulfillment: Fulfillment;
  customerEmail: string | null;
}

export interface ResendDigitalLinkDialogProps {
  orderId: string;
  customerEmail: string | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export interface OrderDetailFulfillmentProps {
  fulfillments: Order['fulfillments'];
  subdomain: string;
  /** For the digital delivery's "Reenviar link" (fase 6). */
  customerEmail?: string | null;
  /**
   * The fulfillments whose handover can be undone: owner/admin, and within the
   * 48h window from that fulfillment's own completedAt (M29 resto). Per
   * fulfillment, so a mixed order never offers "deshacer entrega" on the wrong one.
   */
  undoableFulfillmentIds: string[];
}

export interface OrderDetailTimelineFetcherProps {
  orderId: string;
  storeId: string;
}

export interface AddPaymentDialogProps {
  orderId: string;
  total: number;
  paidTotal: number;
  currency: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
  branchPaymentMethods?: BranchPaymentMethodRow[];
  lockAmount?: boolean;
  /**
   * An employee without an open shift in "Obligatorio" can't take cash here
   * (P3 (b)): "Efectivo" is left out and explained. Off by default.
   */
  cashBlocked?: boolean;
}

export interface DispatchDialogProps {
  orderId: string;
  fulfillmentId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSuccess?: () => void;
}

export interface CancelOrderDialogProps {
  orderId: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  hasMercadoPagoPayment?: boolean;
  /** Some goods were already picked up or delivered: cancelling doesn't restock them (D7). */
  hasHandedOverGoods?: boolean;
  /** Money charged in person (not MercadoPago) still owed back, if any (the "seña al cancelar" bajo). */
  localRefundableAmount: number;
  canProcessRefunds: boolean;
  currency: string;
  /** Where the refunded deposit comes from (cash registers §6.2). Absent = "Sin cajas". */
  cashContext?: OrderDetailCashContext;
  /** The toggle's starting choice when it shows. */
  defaultCashSource?: RefundCashSource;
}

/** A question the server asks before the goods leave the store (M10, D7). */
export type HandoverPrompt =
  | { kind: 'expired'; products: string }
  | { kind: 'unpaid'; amount: number; step: string };

/** The handover questions already answered, sent again with the retry. */
export interface HandoverConfirmations {
  confirmExpiredHandover?: boolean;
  confirmUnpaidHandover?: boolean;
}

export interface FulfillmentActionButtonsProps {
  orderId: string;
  fulfillment: {
    id: string;
    type: string;
    status: FulfillmentStatus;
    deliveryStatus: DeliveryStatus | null;
    pickupStatus: PickupStatus | null;
    digitalStatus: DigitalStatus | null;
    /** Set the instant it became PICKED_UP/DELIVERED — the 48h undo window runs from here (M29 resto). */
    completedAt: Date | string | null;
  };
  /** Owner or can_process_refunds/can_manage_store, and within the 48h window (M29 resto). */
  canUndoHandover: boolean;
  /**
   * Whether this instance opens its dispatch dialog on the "E" shortcut
   * (default true). With several fulfillments only one listens, so one key
   * press never opens two dialogs.
   */
  listenDispatchShortcut?: boolean;
}

export interface OfflineSaleFetcherProps {
  orderId: string;
  storeId: string;
}

export interface OfflineSaleAlertProps {
  info: import('@/features/sales/types/offline-queue.types').OfflineSaleInfo;
  currency: string;
}

export interface OrderStockAlertFetcherProps {
  orderId: string;
  storeId: string;
}

export interface OrderStockAlertProps {
  warnings: import('@/features/sales/types/order-stock.types').StockWarning[];
}

export interface OrderMpPaymentIssuesAlertProps {
  issues: import('@/features/sales/types/webhook.types').MpPaymentIssue[];
  currency: string;
}

export interface VerifyMpPaymentButtonProps {
  orderId: string;
}

export interface OrderReservationFetcherProps {
  orderId: string;
  storeId: string;
  canUpdateOrders: boolean;
}

export interface OrderReservationCardProps {
  orderId: string;
  /** ISO date the reservation holds stock until. */
  expiresAt: string;
  expired: boolean;
  canUpdateOrders: boolean;
}

export interface OrderStatusTimelineProps {
  events: Order['events'];
  lifecycleStatus: Order['lifecycleStatus'];
  paymentStatus: Order['paymentStatus'];
  channel: Order['channel'];
  /** ISO string — converted from Date in the fetcher */
  createdAt: string;
  completedAt: string | null;
  fulfillments: Array<{
    type: string;
    status: string;
    completedAt: string | null;
  }>;
  expandable?: boolean;
  defaultExpanded?: boolean;
}

export interface MpChargebackFetcherProps {
  orderId: string;
  storeId: string;
}

export interface MpChargebackAlertProps {
  amount: number;
  currency: string;
  chargebackDate: string;
}

// ── Print types ──────────────────────────────────────────────────────────────

export interface OrderReceiptStore {
  name: string;
  logoUrl: string | null;
  description: string | null;
}

export interface OrderReceiptProps {
  order: SerializedOrderDetail;
  store: OrderReceiptStore;
}

export interface PrintPageShellProps {
  children: React.ReactNode;
  /** The order receipts: the toolbar reads "Comprobante #<number>". */
  orderNumber?: number;
  /** Any other receipt (the cash closing ticket): the toolbar reads this instead. */
  title?: string;
}

export interface OrderRefundReceiptProps {
  order: SerializedOrderDetail;
  store: OrderReceiptStore;
}

export interface TotalRowProps {
  label: string;
  value: string;
  className?: string;
}


/** One refundable entry per captured payment — drives the unified OrderRefundDialog. */
export interface OrderRefundableEntry {
  orderPaymentId: string
  method: string
  amount: number
  mpPaymentId: string | null
  /** What's left to refund of this payment: its amount minus SUCCEEDED and PENDING refunds (A1-MP). */
  remainingAmount: number
  /** Nothing left to refund of this payment. */
  alreadyRefunded: boolean
  /** A MercadoPago refund asked for and not confirmed yet (timeout): its amount. */
  pendingRefundAmount: number | null
}

/** An order line as the refund dialog lists it (audit A1). */
export interface OrderRefundLine {
  orderItemId: string
  productId: string
  productName: string
  /** Variant attribute values ("Negra / M"), or null for a product without options. */
  variantLabel: string | null
  sku: string | null
  quantity: number
  returnedQuantity: number
  lineTotal: number
  /** Its units can go back to stock: tracked inventory and not digital. */
  canReturnToStock: boolean
}

/** Picked lines → raw quantity text of their stepper (empty or half-typed while editing). */
export type RefundSelection = Record<string, string>

export interface RefundItemsPickerProps {
  lines: OrderRefundLine[]
  selection: RefundSelection
  onSelectionChange: (selection: RefundSelection) => void
  currency: string
  disabled?: boolean
}

export interface OrderRefundDialogProps {
  orderId: string
  currency: string
  refundableAmount: number
  entries: OrderRefundableEntry[]
  refundLines: OrderRefundLine[]
  canProcessRefunds: boolean
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
  /** Where a local refund comes from (cash registers §6.2). Absent = "Sin cajas". */
  cashContext?: OrderDetailCashContext
}

export interface OrderDetailKeyboardShortcutsProviderProps {
  ordersHref: string;
  orderReference: string;
  onOpenAddPayment?: () => void;
  onOpenDispatch?: () => void;
  onOpenRefund?: () => void;
  onOpenPrint?: () => void;
}

/** Where returned units go when the sale's branch is closed (M12): asked, with a suggestion picked. */
export interface ReturnBranchState {
  options: RefundReturnBranchOptions | null
  value: string
  setValue: (branchId: string) => void
}
