/**
 * Buyer Orders Types
 *
 * Type definitions for the buyer-facing order history feature.
 * Covers data shapes, component props, and pagination results.
 */

// ── Data types ────────────────────────────────────────────────────────────────

/**
 * Minimal order shape returned for the buyer's order history list.
 * Contains only buyer-safe fields and the branch contact for WhatsApp.
 */
export type BuyerOrder = {
  id: string
  saleNumber: number
  createdAt: string
  total: number
  currency: string
  lifecycleStatus: string
  branch: {
    phone: string | null
    name: string
  }
}

/**
 * Paginated result returned by getBuyerOrdersData.
 * total is the full count across all pages so the client can
 * show or hide the "Cargar más" button.
 */
export type BuyerOrdersResult = {
  orders: BuyerOrder[]
  total: number
}

// ── Component prop types ──────────────────────────────────────────────────────

/**
 * Props for StorefrontOrderCard
 *
 * The subdomain is needed to build the "Ver pedido" link pointing to
 * /s/[subdomain]/orders/[orderId].
 */
export type StorefrontOrderCardProps = {
  order: BuyerOrder
  subdomain: string
}

/**
 * Props for BuyerOrdersList (client component with load-more pagination).
 *
 * Receives the first page from the server and fetches subsequent pages
 * via getBuyerOrdersAction when the buyer clicks "Cargar más".
 */
export type BuyerOrdersListProps = {
  initialOrders: BuyerOrder[]
  total: number
  userId: string
  storeId: string
  subdomain: string
}

/**
 * Props for BuyerOrdersContainer (server component).
 *
 * Fetches the first page of orders and delegates rendering to BuyerOrdersList.
 */
export type BuyerOrdersContainerProps = {
  storeId: string
  subdomain: string
  userId: string
}

/**
 * Props for PostCheckoutBanner (client component).
 *
 * Rendered on the anonymous order tracking page to invite guest buyers to
 * create an account with their email pre-filled.
 */
export type GetBuyerOrdersInput = {
  userId: string
  storeId: string
  page?: number
}

export type MyOrdersPageParams = {
  params: Promise<{ locale: string; subdomain: string }>
  searchParams?: Promise<{ claimed?: string }>
}

export type PostCheckoutBannerProps = {
  orderId: string
  customerEmail: string
  subdomain: string
}
