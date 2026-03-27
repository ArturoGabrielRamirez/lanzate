# Mobile POS with Order Creation - Requirements

## Context

This feature implements a comprehensive mobile-optimized Point of Sale (POS) system for walk-in sales. The POS UI foundation already exists in the `feature/pos` branch with components for cart management, product search, and basic scanning functionality. This spec focuses on completing the feature by adding:

1. **Order Creation Backend** - Server actions, services, and data layer for creating orders from POS cart
2. **Enhanced Barcode Scanning** - Camera-based barcode/QR scanning integrated with product lookup
3. **Offline Capability** - Service worker implementation for offline order creation with background sync
4. **Order Synchronization** - Queue management and conflict resolution for offline orders

## Current State

### Existing Implementation (feature/pos branch)
- ✅ POS UI with cart management (`features/sales/components/pos-*`)
- ✅ Product search with debouncing (`use-pos-product-search.ts`)
- ✅ Cart state management (add, increase, decrease, remove, void)
- ✅ Fullscreen mode toggle
- ✅ Store selector
- ✅ Sale number generation (`get-last-sale-number` action)
- ✅ Basic barcode scanner FAB (placeholder implementation)
- ✅ Barcode scanner dialog in media system (`features/global/components/media/camera/`)

### Existing Database Schema
```prisma
model Order {
  id      String      @id @default(cuid())
  userId  String
  storeId String
  total   Decimal     @db.Decimal(10, 2)
  status  OrderStatus @default(PENDING)
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
  user    User        @relation(...)
  store   Store       @relation(...)
  items   OrderItem[]
}

model OrderItem {
  id        String  @id @default(cuid())
  orderId   String
  productId String
  variantId String?
  quantity  Int
  price     Decimal @db.Decimal(10, 2)
  order   Order
  product Product
  variant ProductVariant?
}
```

## Requirements

### 1. Order Creation Foundation (Critical Priority)

#### 1.1 Backend Architecture
- **Server Action**: `create-pos-order.action.ts`
  - Input: cart items (variant IDs, quantities), store ID, user ID
  - Validation: stock availability, price verification, store ownership
  - Output: created order with sale number
  - Error handling: insufficient stock, invalid variants, transaction failures

- **Service Layer**: `create-pos-order.service.ts`
  - Orchestrate order creation transaction
  - Generate sale number (sequential per store)
  - Calculate order totals
  - Create order + order items atomically
  - Handle stock deduction (if inventory tracking enabled)

- **Data Layer**: `create-pos-order.data.ts`
  - Prisma transaction wrapper
  - Insert order record
  - Bulk insert order items
  - Update sale number counter
  - Query variant prices and stock levels

#### 1.2 Type Definitions
```typescript
// features/sales/types/order-creation.types.ts

export interface PosOrderInput {
  storeId: string
  items: PosOrderItemInput[]
}

export interface PosOrderItemInput {
  variantId: string
  quantity: number
  price: Decimal // Captured at sale time
}

export interface PosOrderResult {
  orderId: string
  saleNumber: number
  total: Decimal
  itemCount: number
  createdAt: Date
}
```

#### 1.3 Integration with POS UI
- Connect `PosCheckoutFooter` checkout button to order creation action
- Show loading state during order creation
- Display success toast with sale number
- Clear cart after successful order
- Handle errors with user-friendly messages
- Add order confirmation dialog (optional)

### 2. Enhanced Barcode Scanning Integration

#### 2.1 Product Lookup by Barcode
- **Server Action**: `get-product-by-barcode.action.ts`
  - Input: barcode string, store ID
  - Query products where `variant.barcode === scanned_code`
  - Return full product with matching variant
  - Handle multiple matches (shouldn't happen, but validate unique constraint)

- **Hook**: Update `usePosProductSearch` or create `useBarcodeProductLookup`
  - Trigger product lookup on successful scan
  - Auto-add to cart if single match found
  - Show disambiguation dialog if multiple matches
  - Show "not found" toast if no match

#### 2.2 Scanner Integration
- Replace placeholder `handleScan` in `pos-page-content.tsx`
- Connect `PosScanFab` to barcode scanner dialog
- Reuse existing `BarcodeScanner` components from media system
- Add camera permission handling
- Implement scanner feedback (beep, vibration on successful scan)

#### 2.3 Barcode Data Validation
- Validate barcode format (EAN-13, UPC-A, Code128, QR)
- Sanitize scanned data (trim whitespace, validate characters)
- Add barcode format detector utility

### 3. Offline Capability

#### 3.1 Service Worker Setup
- Create `public/sw.js` for offline support
- Register service worker in Next.js app
- Cache POS page and critical assets
- Implement background sync API for order queue

#### 3.2 Local Order Queue
- **IndexedDB Schema**:
  - `pending_orders` table with order data + timestamp + retry_count
  - Store complete order payload (items, totals, metadata)

- **Hook**: `use-offline-order-queue.ts`
  - `addToQueue(orderData)` - save order locally
  - `syncQueue()` - attempt to sync all pending orders
  - `getPendingCount()` - show pending orders count in UI
  - `clearQueue()` - remove synced orders

#### 3.3 Online/Offline Detection
- **Hook**: `use-online-status.ts`
  - Listen to `online`/`offline` events
  - Show connection status indicator in POS header
  - Auto-trigger sync when connection restored

#### 3.4 Order Creation Flow with Offline Support
```typescript
// Unified order creation that handles online/offline

async function createOrder(orderData: PosOrderInput) {
  if (navigator.onLine) {
    // Try online creation first
    try {
      return await createPosOrderAction(orderData)
    } catch (error) {
      // If network fails, fallback to queue
      await addToQueue(orderData)
      return { queued: true, localId: generateLocalId() }
    }
  } else {
    // Offline: queue immediately
    await addToQueue(orderData)
    return { queued: true, localId: generateLocalId() }
  }
}
```

### 4. Order Synchronization

#### 4.1 Background Sync
- Register sync event in service worker: `sync-orders`
- Trigger sync on:
  - Connection restored
  - Manual refresh button
  - Periodic retry (every 5 minutes)

#### 4.2 Sync Logic
- Fetch pending orders from IndexedDB
- Attempt to create each order via API
- On success: remove from queue, show success notification
- On failure: increment retry count, log error
- Max retries: 3 attempts, then mark as failed (manual intervention needed)

#### 4.3 Conflict Resolution
- **Optimistic UI**: Show orders as "pending sync" in local state
- **Sale Number Conflicts**: Server generates sale number, not client
- **Stock Conflicts**: Backend validates stock at sync time
  - If insufficient stock, mark order as "requires review"
  - Notify user to manually adjust order

#### 4.4 Sync UI
- Add "Pending Orders" indicator in POS header
- Show badge count of unsynced orders
- Add sync status modal:
  - List pending orders
  - Show sync progress
  - Manual retry button
  - View failed orders with error details

### 5. Mobile Optimization

#### 5.1 Responsive Design
- ✅ Already implemented (POS UI is mobile-first)
- Ensure touch targets are ≥44px
- Optimize for one-handed operation
- Test on various screen sizes (320px - 768px)

#### 5.2 Performance
- Lazy load scanner camera stream
- Optimize cart re-renders (already using `useCallback`)
- Implement virtual scrolling if cart > 50 items
- Debounce search input (already implemented)

#### 5.3 PWA Enhancements
- Add Web App Manifest (`manifest.json`)
- Configure app icons (192x192, 512x512)
- Set display mode: `standalone`
- Add iOS-specific meta tags for home screen

### 6. Security & Validation

#### 6.1 Server-Side Validation
- **Price Verification**: Always fetch current variant price from DB, never trust client
- **Stock Verification**: Check available stock before order creation
- **Store Ownership**: Verify user has permission to create orders for selected store
- **Variant Existence**: Validate all variant IDs exist and belong to store's products

#### 6.2 Rate Limiting
- Limit order creation: 10 orders per minute per user
- Limit barcode lookups: 30 requests per minute

#### 6.3 Error Handling
- Graceful degradation if scanner unavailable
- Clear error messages for stock issues
- Retry logic for transient failures
- Fallback to manual entry if barcode scanning fails

## Non-Requirements (Out of Scope)

- ❌ Payment processing integration (MercadoPago) - Future feature
- ❌ Receipt printing - Future feature
- ❌ Customer management integration - Future feature
- ❌ Discount/promotion application - Future feature
- ❌ Multi-payment methods (split payments) - Future feature
- ❌ Cash drawer integration - Future feature
- ❌ Order editing/refunds - Separate feature
- ❌ Analytics dashboard for POS sales - Part of broader analytics feature

## Success Criteria

1. ✅ Employee can create walk-in orders from POS with 2-3 taps
2. ✅ Orders are saved correctly with all items and accurate totals
3. ✅ Barcode scanning successfully adds products to cart
4. ✅ POS works offline and syncs orders when connection restored
5. ✅ No orders are lost due to network issues
6. ✅ Sale numbers are sequential and unique per store
7. ✅ Stock levels are validated and updated correctly
8. ✅ UI is responsive and performant on mobile devices

## Technical Constraints

- Must use existing Prisma schema (no migrations for MVP)
- Must integrate with existing POS UI components
- Must follow project architecture (actions → services → data)
- Service worker must be compatible with Next.js 15
- IndexedDB must work on iOS Safari 14+

## Dependencies

- Existing POS UI (feature/pos branch)
- Barcode scanner components (features/global/media/camera)
- Product catalog with barcodes populated
- Store multi-branch support (for store-specific sale numbers)

## Risks & Mitigations

| Risk | Mitigation |
|------|------------|
| Service worker conflicts with Next.js | Use workbox with Next.js plugin, extensive testing |
| IndexedDB quota limits | Monitor storage usage, purge synced orders, max 100 pending |
| Concurrent order creation causing duplicate sale numbers | Use DB-level locking or unique constraint on (storeId, saleNumber) |
| Offline orders with stale pricing | Display warning if order queued for >24 hours |
| iOS Safari service worker limitations | Test thoroughly on iOS, provide fallback degraded experience |

## Future Enhancements (Post-MVP)

- Order editing and refunds
- Receipt generation and printing
- Payment integration (cash, card, QR)
- Customer association with orders
- Discount and promotion application
- Multi-location inventory sync
- Order analytics and reporting
- Cash drawer management
- Shift management (opening/closing balance)
