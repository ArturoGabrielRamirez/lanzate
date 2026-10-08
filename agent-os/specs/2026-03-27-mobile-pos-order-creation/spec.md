# Specification: Mobile POS with Order Creation

## Goal
Complete the mobile-optimized Point of Sale system by implementing order creation backend, barcode scanning integration, offline capability with service workers, and order synchronization to enable walk-in sales with reliable offline support.

## User Stories
- As a store employee, I want to quickly create walk-in orders from the POS interface so that I can serve customers efficiently without relying on constant internet connectivity
- As a store owner, I want all offline orders to sync automatically when connection is restored so that no sales are lost due to network issues

## Specific Requirements

**Order Creation Backend Infrastructure**
- Implement three-layer architecture: action (create-pos-order.action.ts) → service (create-pos-order.service.ts) → data (create-pos-order.data.ts)
- Action layer validates cart items, store ID, variant existence, and uses actionWrapper for error handling
- Service layer orchestrates transaction, generates sale number via getLastSaleNumberData, calculates totals, and handles stock deduction if trackInventory is enabled
- Data layer executes Prisma transaction to create Order record, bulk insert OrderItem records, and create Sale record with unique (storeId, number) constraint
- Validate server-side: fetch current variant prices from DB (never trust client), check stock availability before order creation, verify user has store permissions via requireAuth
- Return PosOrderResult with orderId, saleNumber, total, itemCount, and createdAt timestamp
- Handle errors: insufficient stock, invalid variants, transaction failures, duplicate sale numbers
- Use existing Sale model for sequential numbering per store with unique constraint on (storeId, number)

**Barcode Scanning Integration**
- Create get-product-by-barcode.action.ts that queries ProductVariant.barcode field and returns full product with matching variant
- Integrate BarcodeScannerDialog from features/global/components/media/camera in continuous mode for POS
- Replace placeholder handleScan in pos-page-content.tsx to trigger product lookup and auto-add to cart on successful scan
- Implement camera permission handling, scanner feedback (toast notifications), and "not found" messaging
- Validate and sanitize barcode data: trim whitespace, support EAN-13, UPC-A, Code128, QR formats
- Handle edge cases: multiple matches (shouldn't happen but validate), scanner unavailable (fallback to manual search), duplicate scans within 500ms

**Offline Capability with Service Worker**
- Create service worker at public/sw.js using Workbox for Next.js 15 compatibility
- Register service worker in app layout with proper scope and update detection
- Cache POS page (/s/[subdomain]/pos), critical assets, and static resources using cache-first strategy
- Implement Background Sync API for order queue management
- Create use-offline-order-queue.ts hook with IndexedDB for pending_orders table storing complete order payloads with timestamp and retry_count
- Build use-online-status.ts hook listening to online/offline events to display connection indicator in POS header
- Unified order creation flow: attempt online creation first, fallback to queue on network failure or when offline
- Queue orders locally with generated localId, display "queued" status in UI

**Order Synchronization Strategy**
- Register 'sync-orders' event in service worker triggered on connection restored, manual refresh, or periodic retry (5 min intervals)
- Sync logic: fetch pending orders from IndexedDB, attempt server creation for each, remove from queue on success, increment retry_count on failure
- Implement max 3 retry attempts, mark as "requires manual review" after exhaustion
- Conflict resolution: server generates sale number (not client), backend validates stock at sync time, mark orders as "requires review" if insufficient stock
- Show "Pending Orders" badge count in POS header, create sync status modal listing pending orders with progress, retry button, and failed order details
- Handle stale pricing: display warning if queued order >24 hours old
- Monitor IndexedDB quota, purge synced orders, max 100 pending orders to prevent quota issues

**POS UI Integration and State Management**
- Connect PosCheckoutFooter checkout button to unified order creation function handling online/offline scenarios
- Show loading state during order creation, success toast with sale number, clear cart after successful order
- Display error messages for stock issues, validation failures, network errors with user-friendly translations
- Add pending sync indicator to PosHeader showing badge count of unsynced orders
- Implement optimistic UI showing orders as "pending sync" while in queue
- Cart state remains local (useState) in pos-page-content.tsx, no global state management needed for MVP
- Integrate sync status modal accessible from header indicator

**Mobile Optimization and PWA**
- Ensure touch targets ≥44px, test on 320px-768px viewports, optimize for one-handed operation
- Lazy load scanner camera stream to reduce initial bundle, optimize cart re-renders with existing useCallback patterns
- Create Web App Manifest (manifest.json) with app icons (192x192, 512x512), display mode 'standalone'
- Add iOS-specific meta tags for home screen installation, test thoroughly on iOS Safari 14+ for service worker limitations
- Implement virtual scrolling if cart exceeds 50 items to maintain performance

**Security and Validation**
- Server-side price verification: always fetch current variant price from DB, never trust client-provided prices
- Stock verification: check available stock before order creation using VariantInventory records per branch
- Store ownership: verify user has permission to create orders for selected store via requireAuth in action layer
- Variant existence validation: confirm all variant IDs exist and belong to store's products
- Rate limiting: 10 orders per minute per user, 30 barcode lookup requests per minute
- Graceful error handling with clear messages, retry logic for transient failures

**Type Definitions and Data Structures**
- Create features/sales/types/order-creation.types.ts with PosOrderInput, PosOrderItemInput, PosOrderResult interfaces
- PosOrderInput contains storeId and items array
- PosOrderItemInput contains variantId, quantity, and price (Decimal captured at sale time)
- PosOrderResult returns orderId, saleNumber, total, itemCount, createdAt
- IndexedDB schema for pending_orders: id, orderData (JSON), timestamp, retryCount, status, error

**Error Handling and User Feedback**
- Use actionWrapper for consistent error responses across all server actions
- Map Prisma errors to user-friendly messages: P2002 for unique constraint, P2025 for not found
- Display toast notifications for successful operations, errors, and sync status updates
- Show inline validation errors for insufficient stock during sync
- Provide manual retry mechanism in sync modal for failed orders
- Log errors to console for debugging while showing simplified messages to users

**Testing Strategy**
- Test online order creation flow: add items, checkout, verify Order and OrderItem records created
- Test offline order creation: simulate offline mode, create orders, verify queued in IndexedDB
- Test sync after reconnection: queue orders offline, go online, verify sync completes and records created
- Test barcode scanning: scan valid barcode, verify product added to cart with correct variant
- Test stock validation: attempt order with insufficient stock, verify error message
- Test concurrent sale number generation: create multiple orders simultaneously, verify unique sequential numbers
- Test service worker installation, activation, and cache strategy
- Test iOS Safari compatibility for service worker and IndexedDB
- Test PWA installation on Android and iOS devices

## Visual Design
No visual mockups provided in planning/visuals folder. Existing POS UI components will be enhanced with new features.

## Existing Code to Leverage

**POS UI Components (features/sales/components)**
- pos-page-content.tsx provides cart state management (add, increase, decrease, remove, void), search integration, and layout structure
- usePosProductSearch hook implements debounced product search with 300ms delay using getProductsAction
- PosCheckoutFooter has placeholder handleCheckout function ready for order creation integration
- PosScanFab has placeholder handleScan function ready for barcode scanner dialog integration
- PosHeader, PosToolbar, and cart components are mobile-optimized and ready for pending orders indicator

**Barcode Scanner System (features/global/components/media/camera)**
- BarcodeScannerDialog supports continuous mode for POS scanning, auto-closes after scan in form mode
- useBarcodeScanner hook implements native BarcodeDetector API with @zxing/library fallback for cross-browser support
- Supports EAN-13, UPC-A, Code128, QR formats with debounced detection (500ms)
- Provides camera switching, error handling, and permission management

**Sale Number Generation (features/sales)**
- get-last-sale-number.action.ts and getLastSaleNumberData function fetch next sequential number per store
- Sale model has unique constraint on (storeId, number) preventing duplicates
- Pattern can be extended to create Sale record atomically with Order in transaction

**Three-Layer Architecture Pattern (features/products)**
- create-full-product.data.ts demonstrates Prisma transaction pattern for complex multi-record creation
- actionWrapper utility provides consistent error handling for Yup validation and Prisma errors
- Service layer orchestration pattern separates business logic from data access

**Authentication and Authorization (features/auth/utils)**
- requireAuth function verifies authenticated user and throws error if not authenticated
- Used in all server actions to ensure user has permission before proceeding

## Out of Scope
- Payment processing integration (MercadoPago, card readers, cash handling) - future feature
- Receipt generation and printing (PDF, thermal printer support) - future feature
- Customer management integration (associate customers with orders, customer history) - future feature
- Discount and promotion application (percentage off, buy-one-get-one, coupons) - future feature
- Multi-payment methods and split payments (cash + card) - future feature
- Cash drawer integration and hardware peripherals - future feature
- Order editing, refunds, and cancellations after creation - separate feature
- Analytics dashboard for POS sales reporting - part of broader analytics feature
- Shift management (opening/closing balance, cash reconciliation) - future feature
- Multi-location inventory sync in real-time - future enhancement
