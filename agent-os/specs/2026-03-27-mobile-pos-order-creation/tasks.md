# Task Breakdown: Mobile POS with Order Creation

## Overview
Total Task Groups: 6
Estimated Total Tasks: ~50 subtasks

This breakdown follows the project's features-based architecture pattern (action → service → data) and builds on existing POS UI in the feature/pos branch. Implementation follows a critical-path-first approach, starting with core order creation, then enhancing with barcode scanning, offline capability, and synchronization.

## Task List

### Phase 1: Order Creation Foundation (Critical Path)

#### Task Group 1: Type Definitions and Data Models
**Dependencies:** None
**Complexity:** Low
**Estimated Effort:** 1-2 hours

- [ ] 1.0 Create type definitions for order creation
  - [ ] 1.1 Create `features/sales/types/order-creation.types.ts`
    - Define `PosOrderInput` interface with storeId and items array
    - Define `PosOrderItemInput` interface with variantId, quantity, price (Decimal)
    - Define `PosOrderResult` interface with orderId, saleNumber, total, itemCount, createdAt
    - Export validation schemas for use in action layer
  - [ ] 1.2 Create `features/sales/types/offline-queue.types.ts`
    - Define `PendingOrder` interface for IndexedDB storage
    - Define `SyncStatus` type union ('pending' | 'syncing' | 'failed' | 'requires_review')
    - Define `QueuedOrderMetadata` with timestamp, retryCount, status, error
  - [ ] 1.3 Update cart types if needed
    - Review existing `CartItem` type in `features/sales/types/index.ts`
    - Ensure compatibility with `PosOrderItemInput` for mapping

**Acceptance Criteria:**
- All type definitions compile without errors
- Interfaces align with Prisma schema (Order, OrderItem, Sale models)
- Types are reusable across action, service, and data layers
- No breaking changes to existing POS cart types

---

#### Task Group 2: Order Creation Data Layer
**Dependencies:** Task Group 1
**Complexity:** Medium
**Estimated Effort:** 3-4 hours

- [ ] 2.0 Implement data layer for order creation
  - [ ] 2.1 Write 2-6 focused tests for data layer operations
    - Test successful order creation with multiple items in transaction
    - Test sale number uniqueness constraint (storeId, number)
    - Test stock deduction when inventory tracking enabled
    - Test rollback on transaction failure
    - Skip exhaustive edge case testing at this stage
  - [ ] 2.2 Create `features/sales/data/create-pos-order.data.ts`
    - Implement `createPosOrderData(userId, storeId, items)` function
    - Use Prisma transaction to atomically create Order + OrderItems + Sale
    - Query current variant prices from ProductVariant table (never trust client)
    - Check stock availability via VariantInventory records per branch
    - Generate sale number using existing `getLastSaleNumberData` pattern
    - Insert Order record with calculated total
    - Bulk insert OrderItem records with captured prices
    - Create Sale record with unique (storeId, number) constraint
    - Deduct stock if `trackInventory` is enabled on variant
    - Return complete order data with sale number
  - [ ] 2.3 Create helper queries in data layer
    - `validateVariantAvailability(variantId, quantity, storeId)` - check stock
    - `getVariantPricesData(variantIds: string[])` - fetch current prices
    - `updateVariantStockData(variantId, quantity, storeId)` - deduct inventory
  - [ ] 2.4 Add error handling for data layer
    - Handle P2002 Prisma error for duplicate sale numbers (retry with new number)
    - Handle P2025 for variant not found
    - Handle insufficient stock errors with clear messaging
    - Ensure proper transaction rollback on any failure
  - [ ] 2.5 Ensure data layer tests pass
    - Run ONLY the 2-6 tests written in 2.1
    - Verify transaction atomicity
    - Verify sale number generation is sequential and unique
    - Do NOT run entire test suite at this stage

**Acceptance Criteria:**
- The 2-6 tests written in 2.1 pass
- Prisma transaction creates Order, OrderItems, and Sale atomically
- Sale numbers are sequential per store with no duplicates
- Current prices fetched from DB, not client
- Stock deduction works correctly when inventory tracking enabled
- Proper rollback on any transaction failure

---

#### Task Group 3: Order Creation Service Layer
**Dependencies:** Task Group 2
**Complexity:** Medium
**Estimated Effort:** 2-3 hours

- [ ] 3.0 Implement service layer orchestration
  - [ ] 3.1 Write 2-5 focused tests for service layer logic
    - Test order total calculation from items
    - Test business logic for stock validation
    - Test service error handling and mapping
    - Skip exhaustive validation tests
  - [ ] 3.2 Create `features/sales/services/create-pos-order.service.ts`
    - Implement `createPosOrderService(userId, orderInput)` function
    - Orchestrate data layer calls: validate variants, check stock, create order
    - Calculate order totals from validated prices (sum of item.price * item.quantity)
    - Map domain errors to user-friendly messages
    - Return `PosOrderResult` with formatted response data
  - [ ] 3.3 Add business validation logic
    - Validate minimum order requirements (at least 1 item)
    - Validate quantity constraints (positive integers)
    - Validate store exists and user has permission
    - Check all variants belong to store's products
  - [ ] 3.4 Implement error mapping utility
    - Map Prisma errors to domain errors (insufficient stock, not found, etc.)
    - Create user-friendly error messages for common scenarios
    - Log detailed errors for debugging while showing simplified messages to users
  - [ ] 3.5 Ensure service layer tests pass
    - Run ONLY the 2-5 tests written in 3.1
    - Verify business logic validation works
    - Verify error mapping is correct
    - Do NOT run entire test suite at this stage

**Acceptance Criteria:**
- The 2-5 tests written in 3.1 pass
- Service orchestrates data layer correctly
- Order totals calculated accurately
- Business validation rules enforced
- Clear error messages for all failure scenarios

---

#### Task Group 4: Order Creation Action Layer
**Dependencies:** Task Group 3
**Complexity:** Low-Medium
**Estimated Effort:** 2-3 hours

- [ ] 4.0 Implement server action for order creation
  - [ ] 4.1 Write 2-5 focused tests for action layer
    - Test authentication requirement with `requireAuth`
    - Test input validation with Yup schema
    - Test successful action response format
    - Test error handling via `actionWrapper`
  - [ ] 4.2 Create `features/sales/actions/create-pos-order.action.ts`
    - Implement `createPosOrderAction(orderInput)` server action
    - Use `actionWrapper` for consistent error handling
    - Use `requireAuth` to verify authenticated user
    - Validate input with Yup schema matching `PosOrderInput` type
    - Call `createPosOrderService` with authenticated userId
    - Return formatted success response with `PosOrderResult`
  - [ ] 4.3 Create validation schema
    - Create `features/sales/schemas/pos-order.schema.ts`
    - Define Yup schema for `PosOrderInput` validation
    - Validate storeId is required CUID
    - Validate items array has at least 1 item
    - Validate each item has valid variantId, positive quantity, valid decimal price
  - [ ] 4.4 Add action-level security checks
    - Verify user has permission to create orders for selected store
    - Rate limiting check (10 orders per minute per user)
    - Log order creation attempts for audit trail
  - [ ] 4.5 Ensure action layer tests pass
    - Run ONLY the 2-5 tests written in 4.1
    - Verify authentication works
    - Verify validation schema catches invalid inputs
    - Do NOT run entire test suite at this stage

**Acceptance Criteria:**
- The 2-5 tests written in 4.1 pass
- Action uses `actionWrapper` and `requireAuth` patterns
- Input validation catches invalid data
- Proper authorization for store access
- Formatted success/error responses

---

#### Task Group 5: POS UI Integration for Order Creation
**Dependencies:** Task Group 4
**Complexity:** Medium
**Estimated Effort:** 3-4 hours

- [ ] 5.0 Integrate order creation into POS UI
  - [ ] 5.1 Write 2-5 focused tests for UI integration
    - Test order creation flow from cart to checkout
    - Test cart clearing after successful order
    - Test error display for failed orders
    - Skip comprehensive UI interaction tests
  - [ ] 5.2 Create hook `features/sales/hooks/use-pos-checkout.ts`
    - Implement `usePosCheckout(storeId, cartItems)` hook
    - Map `CartItem[]` to `PosOrderInput` format
    - Call `createPosOrderAction` with loading state
    - Handle success: show toast with sale number, clear cart
    - Handle errors: show user-friendly error messages
    - Return `{ checkout, isLoading, error }` interface
  - [ ] 5.3 Update `pos-page-content.tsx`
    - Import and use `usePosCheckout` hook
    - Pass hook's `checkout` function to `handleCheckout` callback
    - Add loading state display during order creation
    - Implement cart clearing on successful order
  - [ ] 5.4 Update `pos-checkout-footer.tsx`
    - Accept `isLoading` prop and disable checkout button during submission
    - Show loading spinner on checkout button when processing
    - Ensure touch target remains ≥44px for mobile
  - [ ] 5.5 Add success/error feedback
    - Success toast: "Order #[saleNumber] created successfully"
    - Error toast with specific messages: "Insufficient stock for [product]", "Network error, please try again"
    - Use existing toast component from global features
  - [ ] 5.6 Create utility for cart mapping
    - Create `features/sales/utils/map-cart-to-order-input.ts`
    - Map `CartItem[]` to `PosOrderItemInput[]`
    - Extract variantId, quantity, price from cart items
    - Validate cart is not empty before mapping
  - [ ] 5.7 Ensure UI integration tests pass
    - Run ONLY the 2-5 tests written in 5.1
    - Verify checkout flow works end-to-end
    - Verify cart clears after success
    - Do NOT run entire test suite at this stage

**Acceptance Criteria:**
- The 2-5 tests written in 5.1 pass
- Checkout button triggers order creation
- Loading state displayed during submission
- Cart clears after successful order
- Success toast shows sale number
- Error messages are user-friendly and actionable
- Mobile touch targets maintained

---

### Phase 2: Barcode Scanning Integration

#### Task Group 6: Product Lookup by Barcode
**Dependencies:** Task Group 5 (Phase 1 complete)
**Complexity:** Low-Medium
**Estimated Effort:** 2-3 hours

- [ ] 6.0 Implement barcode product lookup
  - [ ] 6.1 Write 2-4 focused tests for barcode lookup
    - Test successful product lookup by barcode
    - Test "not found" scenario
    - Test barcode validation
    - Skip multiple match scenarios (shouldn't happen with unique constraint)
  - [ ] 6.2 Create data layer query
    - Create `features/products/data/get-product-by-barcode.data.ts`
    - Query `ProductVariant` where `barcode === scannedCode`
    - Include full product with all variants using `ProductWithAllRelations` pattern
    - Filter by storeId to ensure product belongs to selected store
    - Return null if not found
  - [ ] 6.3 Create server action
    - Create `features/products/actions/get-product-by-barcode.action.ts`
    - Accept barcode string and storeId as parameters
    - Use `actionWrapper` and `requireAuth` pattern
    - Validate and sanitize barcode (trim whitespace, uppercase if needed)
    - Call data layer query
    - Return product with matching variant highlighted
  - [ ] 6.4 Add barcode validation utility
    - Create `features/sales/utils/validate-barcode.ts`
    - Support formats: EAN-13, UPC-A, Code128, QR codes
    - Validate barcode format and length
    - Sanitize input (trim whitespace, remove special characters)
  - [ ] 6.5 Ensure barcode lookup tests pass
    - Run ONLY the 2-4 tests written in 6.1
    - Verify successful lookups return correct product
    - Verify not found returns appropriate response
    - Do NOT run entire test suite at this stage

**Acceptance Criteria:**
- The 2-4 tests written in 6.1 pass
- Barcode lookup finds products by variant barcode
- Returns full product with matching variant
- Handles "not found" gracefully
- Barcode validation works for supported formats

---

#### Task Group 7: Scanner UI Integration
**Dependencies:** Task Group 6
**Complexity:** Medium
**Estimated Effort:** 3-4 hours

- [ ] 7.0 Integrate barcode scanner into POS
  - [ ] 7.1 Write 2-4 focused tests for scanner integration
    - Test scanner dialog opens and closes
    - Test successful scan adds product to cart
    - Test "not found" shows appropriate message
    - Skip comprehensive scanner interaction tests
  - [ ] 7.2 Create hook `features/sales/hooks/use-barcode-product-lookup.ts`
    - Accept storeId parameter
    - Call `getProductByBarcodeAction` with barcode
    - Handle loading state during lookup
    - Return `{ lookupProduct, isLoading, error }` interface
  - [ ] 7.3 Update `pos-page-content.tsx` handleScan
    - Replace placeholder implementation with actual lookup
    - Call `lookupProduct(barcode)` from hook
    - Auto-add product to cart if found (using existing `handleAddToCart`)
    - Show success toast: "Product added to cart"
    - Show error toast: "Product not found for barcode [code]"
    - Prevent duplicate scans within 500ms (debounce)
  - [ ] 7.4 Update `pos-scan-fab.tsx`
    - Import `BarcodeScannerDialog` from `features/global/components/media/camera`
    - Configure scanner in continuous mode for POS use
    - Pass `onScan` callback to trigger product lookup
    - Handle camera permissions gracefully
    - Show fallback message if camera unavailable
  - [ ] 7.5 Add scanner feedback
    - Vibration on successful scan (if supported)
    - Audio beep on successful scan (optional)
    - Visual feedback in scanner UI (green flash)
    - Error feedback for failed lookups (red flash + toast)
  - [ ] 7.6 Handle edge cases
    - Scanner unavailable: show message to use manual search
    - Camera permission denied: show instructions to enable
    - Multiple rapid scans: debounce to prevent duplicate additions
    - Scanner already open: prevent multiple dialog instances
  - [ ] 7.7 Ensure scanner integration tests pass
    - Run ONLY the 2-4 tests written in 7.1
    - Verify scanner adds products to cart
    - Verify error handling works
    - Do NOT run entire test suite at this stage

**Acceptance Criteria:**
- The 2-4 tests written in 7.1 pass
- Scanner FAB opens barcode scanner dialog
- Successful scan adds product to cart automatically
- Appropriate feedback for success and failure
- Camera permission handling works
- Debouncing prevents duplicate scans
- Graceful fallback when camera unavailable

---

### Phase 3: Offline Capability

#### Task Group 8: Service Worker Setup
**Dependencies:** Task Group 5 (Phase 1 complete)
**Complexity:** High
**Estimated Effort:** 4-5 hours

- [ ] 8.0 Implement service worker for offline support
  - [ ] 8.1 Install Workbox dependencies
    - Run `npm install workbox-webpack-plugin workbox-window --save`
    - Verify Next.js 15 compatibility
  - [ ] 8.2 Create `public/sw.js` service worker
    - Use Workbox for Next.js compatibility
    - Implement install event: cache POS page and critical assets
    - Implement activate event: clean up old caches
    - Implement fetch event: cache-first strategy for POS assets
    - Register Background Sync API for 'sync-orders' event
  - [ ] 8.3 Configure caching strategies
    - Cache-first for static assets (JS, CSS, images)
    - Network-first for API calls with fallback
    - Cache POS route: `/s/[subdomain]/pos`
    - Cache product images with size limit (50MB max)
    - Set cache expiration (7 days for assets, 1 day for API)
  - [ ] 8.4 Create service worker registration
    - Create `features/global/utils/register-service-worker.ts`
    - Register service worker with proper scope
    - Handle service worker updates (prompt user to reload)
    - Check for updates on page focus
    - Handle registration errors gracefully
  - [ ] 8.5 Integrate service worker in app layout
    - Update root layout to register service worker on mount
    - Add update notification UI component
    - Handle iOS Safari limitations (service worker support varies)
  - [ ] 8.6 Test service worker installation
    - Verify service worker installs successfully in Chrome DevTools
    - Verify caching works (check Application > Cache Storage)
    - Verify offline page loads after initial visit
    - Test on iOS Safari 14+ for compatibility

**Acceptance Criteria:**
- Service worker installs without errors
- POS page loads offline after initial visit
- Static assets cached correctly
- Cache-first strategy working for assets
- Update notification shows when new version available
- Works on Chrome, Firefox, Safari (with limitations noted)

---

#### Task Group 9: IndexedDB Order Queue
**Dependencies:** Task Group 8
**Complexity:** Medium-High
**Estimated Effort:** 3-4 hours

- [ ] 9.0 Implement offline order queue with IndexedDB
  - [ ] 9.1 Write 2-6 focused tests for IndexedDB operations
    - Test adding order to queue
    - Test retrieving pending orders
    - Test removing order from queue
    - Test updating retry count
    - Skip exhaustive edge cases
  - [ ] 9.2 Create IndexedDB utility
    - Create `features/sales/utils/indexed-db.ts`
    - Initialize database with `pending_orders` object store
    - Schema: `{ id, orderData, timestamp, retryCount, status, error }`
    - Indexes on: status, timestamp
    - Handle version upgrades
    - Implement error handling for quota exceeded
  - [ ] 9.3 Create hook `features/sales/hooks/use-offline-order-queue.ts`
    - Implement `addToQueue(orderData: PosOrderInput): Promise<string>` - returns localId
    - Implement `getQueuedOrders(): Promise<PendingOrder[]>` - fetch all pending
    - Implement `removeFromQueue(localId: string): Promise<void>` - delete order
    - Implement `updateOrderStatus(localId, status, error?): Promise<void>` - update sync status
    - Implement `getPendingCount(): Promise<number>` - for badge counter
    - Implement `clearSyncedOrders(): Promise<void>` - purge successful syncs
  - [ ] 9.4 Add quota management
    - Monitor IndexedDB storage usage
    - Limit max pending orders to 100
    - Show warning when approaching limit (80+ pending)
    - Purge orders older than 7 days with status 'synced'
    - Handle quota exceeded errors gracefully
  - [ ] 9.5 Create utility for local ID generation
    - Create `features/sales/utils/generate-local-id.ts`
    - Generate unique local IDs for queued orders (UUID v4)
    - Prefix with 'local_' to distinguish from server IDs
  - [ ] 9.6 Ensure IndexedDB tests pass
    - Run ONLY the 2-6 tests written in 9.1
    - Verify CRUD operations work
    - Verify quota management logic
    - Do NOT run entire test suite at this stage

**Acceptance Criteria:**
- The 2-6 tests written in 9.1 pass
- IndexedDB database initializes successfully
- Orders can be added, retrieved, updated, and removed
- Local ID generation is unique
- Quota management prevents storage overflow
- Error handling works for all operations

---

#### Task Group 10: Online/Offline Status Detection
**Dependencies:** Task Group 8
**Complexity:** Low
**Estimated Effort:** 1-2 hours

- [ ] 10.0 Implement online/offline status detection
  - [ ] 10.1 Create hook `features/global/hooks/use-online-status.ts`
    - Listen to `window.online` and `window.offline` events
    - Return `isOnline: boolean` state
    - Handle initial status on mount
    - Clean up event listeners on unmount
  - [ ] 10.2 Create connection indicator component
    - Create `features/sales/components/pos-connection-indicator.tsx`
    - Show green indicator when online
    - Show red/orange indicator when offline
    - Animate transition between states
    - Position in POS header
  - [ ] 10.3 Integrate indicator in POS header
    - Update `pos-header.tsx` to include connection indicator
    - Show indicator in top-right corner
    - Make indicator clickable to show sync status modal (Phase 4)
    - Ensure indicator is visible in fullscreen mode
  - [ ] 10.4 Add offline mode banner (optional)
    - Show dismissible banner when offline: "You're offline. Orders will sync when connection is restored."
    - Auto-dismiss when connection restored
    - Use existing banner/alert component pattern

**Acceptance Criteria:**
- Hook correctly detects online/offline status
- Connection indicator shows current status
- Indicator updates in real-time when status changes
- Visual feedback is clear for users
- Works across browsers (Chrome, Firefox, Safari)

---

#### Task Group 11: Unified Order Creation Flow
**Dependencies:** Task Groups 5, 9, 10
**Complexity:** Medium-High
**Estimated Effort:** 3-4 hours

- [ ] 11.0 Implement unified online/offline order creation
  - [ ] 11.1 Write 3-6 focused tests for unified flow
    - Test online order creation (direct to server)
    - Test offline order creation (queued to IndexedDB)
    - Test fallback from online to queue on network error
    - Skip exhaustive error scenarios
  - [ ] 11.2 Update `use-pos-checkout.ts` hook
    - Check `isOnline` status from `useOnlineStatus` hook
    - If online: attempt server action first
    - On network error: fallback to queue
    - If offline: queue immediately
    - Show appropriate feedback based on path taken
  - [ ] 11.3 Implement queue fallback logic
    - Wrap `createPosOrderAction` in try-catch
    - On network error (not validation error): add to queue
    - Generate local ID for queued order
    - Show success toast: "Order queued (you're offline)"
    - Add queued order to local UI with "pending sync" badge
  - [ ] 11.4 Add optimistic UI for queued orders
    - Keep queued orders visible in cart with special indicator
    - Show "Pending Sync" badge on queued orders
    - Prevent editing queued orders
    - Allow viewing queued order details
  - [ ] 11.5 Update cart clearing logic
    - Clear cart immediately for successful online orders
    - Clear cart immediately for queued offline orders
    - Don't clear if validation error occurs
  - [ ] 11.6 Ensure unified flow tests pass
    - Run ONLY the 3-6 tests written in 11.1
    - Verify online path works
    - Verify offline path queues orders
    - Verify fallback from online to queue
    - Do NOT run entire test suite at this stage

**Acceptance Criteria:**
- The 3-6 tests written in 11.1 pass
- Online orders create immediately via server
- Offline orders queue to IndexedDB
- Network errors fallback to queue gracefully
- User feedback clear for both paths
- Cart clears after order (online or queued)
- Optimistic UI shows pending orders

---

### Phase 4: Order Synchronization

#### Task Group 12: Background Sync Implementation
**Dependencies:** Task Group 11
**Complexity:** High
**Estimated Effort:** 4-5 hours

- [ ] 12.0 Implement background synchronization
  - [ ] 12.1 Write 3-6 focused tests for sync logic
    - Test sync event triggered on connection restored
    - Test pending orders synced successfully
    - Test failed order retry with incremented count
    - Skip exhaustive retry scenarios
  - [ ] 12.2 Add sync event handler to service worker
    - Register 'sync-orders' event in `sw.js`
    - Fetch pending orders from IndexedDB
    - Attempt to create each order via API
    - Update order status based on result
    - Remove from queue on success
    - Increment retry count on failure
  - [ ] 12.3 Create sync utility
    - Create `features/sales/utils/sync-pending-orders.ts`
    - Implement `syncPendingOrders(): Promise<SyncResult>` function
    - Iterate through pending orders from queue
    - Call `createPosOrderAction` for each
    - Handle success: remove from queue, increment success count
    - Handle failure: update retry count, log error
    - Return summary: `{ synced: number, failed: number, pending: number }`
  - [ ] 12.4 Implement retry logic
    - Max 3 retry attempts per order
    - Exponential backoff between retries (1min, 5min, 15min)
    - Mark as 'requires_review' after max retries exhausted
    - Allow manual retry from UI (resets retry count)
  - [ ] 12.5 Create hook `features/sales/hooks/use-order-sync.ts`
    - Wrap `syncPendingOrders` utility
    - Trigger sync on connection restored (listen to online event)
    - Trigger sync on manual button click
    - Periodic sync every 5 minutes when online (optional)
    - Return `{ syncNow, isSyncing, lastSyncTime, syncResult }` interface
  - [ ] 12.6 Add sync triggers
    - Connection restored: auto-trigger sync
    - Page focus: check for pending orders and sync
    - Manual sync button in header (shows while pending orders exist)
    - Periodic background sync (every 5 minutes when online)
  - [ ] 12.7 Ensure sync tests pass
    - Run ONLY the 3-6 tests written in 12.1
    - Verify sync creates orders on server
    - Verify retry logic works
    - Do NOT run entire test suite at this stage

**Acceptance Criteria:**
- The 3-6 tests written in 12.1 pass
- Sync event registered in service worker
- Pending orders sync when connection restored
- Retry logic implements exponential backoff
- Max 3 retries before marking 'requires_review'
- Manual sync button works
- Sync progress tracked and reported

---

#### Task Group 13: Conflict Resolution
**Dependencies:** Task Group 12
**Complexity:** Medium
**Estimated Effort:** 2-3 hours

- [ ] 13.0 Implement conflict resolution for synced orders
  - [ ] 13.1 Server-side validation at sync time
    - Validate stock availability at sync time (not creation time)
    - If insufficient stock: return specific error code
    - Backend generates sale number (never client)
    - Validate variant prices haven't changed drastically (>20% change)
  - [ ] 13.2 Handle stock conflicts
    - On insufficient stock error: mark order as 'requires_review'
    - Store error details in IndexedDB for user review
    - Show order in sync modal with "Insufficient Stock" badge
    - Allow manual adjustment: reduce quantity or remove item
    - Allow manual retry after adjustment
  - [ ] 13.3 Handle stale pricing conflicts
    - Detect if queued order is >24 hours old
    - Show warning in sync modal: "Prices may have changed"
    - Fetch current prices before sync
    - Prompt user to confirm if price difference >10%
    - Allow user to accept new prices or cancel sync
  - [ ] 13.4 Add conflict resolution UI
    - Create `features/sales/components/order-conflict-dialog.tsx`
    - Show order details with conflicts highlighted
    - Allow user to adjust quantities or remove items
    - Show current vs. original prices for comparison
    - Confirm button to retry sync with adjustments
  - [ ] 13.5 Update sync logic to handle conflicts
    - Check for conflict error codes from server
    - Mark order as 'requires_review' on conflict
    - Store conflict details in IndexedDB
    - Show conflict count in sync modal
    - Allow user to resolve conflicts manually

**Acceptance Criteria:**
- Stock conflicts detected and marked for review
- Stale pricing warnings shown for old orders
- Conflict resolution UI allows manual adjustment
- User can retry after resolving conflicts
- Sale numbers generated by server (no client-side generation)
- Clear feedback for all conflict types

---

#### Task Group 14: Sync Status UI
**Dependencies:** Task Groups 12, 13
**Complexity:** Medium
**Estimated Effort:** 3-4 hours

- [ ] 14.0 Create sync status UI components
  - [ ] 14.1 Add pending orders badge to header
    - Update `pos-header.tsx` to show badge count
    - Badge shows count of pending orders from queue
    - Badge visible only when count > 0
    - Badge updates in real-time as orders sync
    - Make badge clickable to open sync modal
  - [ ] 14.2 Create sync status modal
    - Create `features/sales/components/pos-sync-modal.tsx`
    - List all pending orders with status indicators
    - Show order details: items, total, timestamp
    - Show sync status: pending, syncing, failed, requires_review
    - Show progress bar during active sync
    - Show last sync time
    - Manual "Sync Now" button
  - [ ] 14.3 Add order status indicators
    - Pending: clock icon, gray color
    - Syncing: spinner icon, blue color
    - Failed: error icon, red color, with retry button
    - Requires Review: warning icon, orange color, with resolve button
    - Synced: checkmark icon, green color (removed from list after 5 seconds)
  - [ ] 14.4 Implement failed orders section
    - Group failed orders separately in modal
    - Show error message for each failed order
    - Show retry count (attempt X of 3)
    - Manual retry button for each failed order
    - "Retry All Failed" button at bottom
  - [ ] 14.5 Add conflict resolution section
    - Group orders requiring review separately
    - Show conflict details for each order
    - "Resolve" button opens conflict resolution dialog
    - Show count of conflicts in modal header
  - [ ] 14.6 Implement sync progress feedback
    - Show progress: "Syncing 2 of 5 orders..."
    - Show estimated time remaining (optional)
    - Show success notification on completion: "5 orders synced successfully"
    - Show partial success: "3 of 5 orders synced, 2 require review"
  - [ ] 14.7 Add queue management actions
    - "Clear Synced" button to purge successfully synced orders
    - "Delete Order" option for individual pending orders (with confirmation)
    - "View Details" to expand order information

**Acceptance Criteria:**
- Badge in header shows pending order count
- Sync modal displays all pending orders with status
- Status indicators are clear and color-coded
- Failed orders show error details and retry option
- Conflicts show resolution option
- Progress feedback during sync is informative
- Queue management actions work correctly

---

### Phase 5: Mobile Optimization & PWA

#### Task Group 15: PWA Configuration
**Dependencies:** Task Group 8 (Service Worker)
**Complexity:** Low-Medium
**Estimated Effort:** 2-3 hours

- [ ] 15.0 Configure Progressive Web App features
  - [ ] 15.1 Create Web App Manifest
    - Create `public/manifest.json`
    - Define app name: "Lanzate POS"
    - Define short_name: "POS"
    - Define description
    - Set display mode: "standalone"
    - Set theme_color and background_color
    - Define start_url: "/s/[subdomain]/pos" (or root)
    - Set orientation: "any" (support both portrait/landscape)
  - [ ] 15.2 Create app icons
    - Generate or use existing icons at 192x192 and 512x512
    - Save to `public/icons/` directory
    - Add maskable icon variant for Android
    - Reference icons in manifest.json
  - [ ] 15.3 Add iOS-specific meta tags
    - Add to app layout or POS page layout
    - `<meta name="apple-mobile-web-app-capable" content="yes">`
    - `<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">`
    - `<link rel="apple-touch-icon" href="/icons/icon-192x192.png">`
    - Apple touch startup images (optional)
  - [ ] 15.4 Link manifest in app layout
    - Add `<link rel="manifest" href="/manifest.json">` to root layout
    - Add theme-color meta tag matching manifest
  - [ ] 15.5 Test PWA installation
    - Test "Add to Home Screen" on Android Chrome
    - Test "Add to Home Screen" on iOS Safari
    - Verify app opens in standalone mode (no browser UI)
    - Test app icon appears correctly on home screen
    - Verify splash screen on launch (Android)

**Acceptance Criteria:**
- Manifest.json is valid and properly configured
- App icons render correctly at all sizes
- iOS meta tags enable home screen installation
- PWA installs successfully on Android and iOS
- App launches in standalone mode without browser chrome
- App icon and name appear correctly on home screen

---

#### Task Group 16: Mobile Performance Optimization
**Dependencies:** All previous task groups (Phase 1-4 complete)
**Complexity:** Medium
**Estimated Effort:** 2-3 hours

- [ ] 16.0 Optimize POS for mobile performance
  - [ ] 16.1 Implement lazy loading for scanner
    - Dynamically import `BarcodeScannerDialog` only when FAB clicked
    - Use `React.lazy` or `next/dynamic`
    - Show loading spinner while camera initializes
    - Reduce initial bundle size
  - [ ] 16.2 Optimize cart re-renders
    - Verify existing `useCallback` hooks are memoized correctly
    - Use `React.memo` for `PosCartItem` component if needed
    - Prevent unnecessary re-renders on cart state changes
    - Profile with React DevTools to identify bottlenecks
  - [ ] 16.3 Implement virtual scrolling for large carts
    - Install `react-window` or similar library if not already present
    - Apply virtual scrolling to cart items list if >50 items
    - Maintain scroll position on updates
    - Test with cart of 100+ items
  - [ ] 16.4 Optimize product search results
    - Limit search results to 20 items max
    - Use existing debouncing (300ms already implemented)
    - Consider pagination or "load more" for large result sets
  - [ ] 16.5 Optimize image loading
    - Use Next.js Image component for product images in cart
    - Lazy load images below the fold
    - Use placeholder blur effect
    - Optimize image sizes (thumbnail for cart, full for search)
  - [ ] 16.6 Add loading skeletons
    - Show skeleton loaders for search results while loading
    - Show skeleton for cart items during initial load
    - Improve perceived performance

**Acceptance Criteria:**
- Scanner loads dynamically when needed
- Cart renders remain smooth with 50+ items
- Virtual scrolling works for large carts
- Search results load quickly with debouncing
- Images load optimally with Next.js Image
- Loading skeletons improve perceived performance
- No performance regressions on mobile devices

---

#### Task Group 17: Mobile UX Polish
**Dependencies:** Task Group 16
**Complexity:** Low-Medium
**Estimated Effort:** 2-3 hours

- [ ] 17.0 Polish mobile user experience
  - [ ] 17.1 Verify touch target sizes
    - Audit all interactive elements in POS (buttons, FAB, cart items)
    - Ensure all touch targets ≥44px (iOS HIG recommendation)
    - Increase padding if needed for smaller buttons
    - Test with finger taps on physical device
  - [ ] 17.2 Optimize for one-handed operation
    - Position frequently used actions in bottom half of screen
    - Ensure FAB is reachable with thumb (bottom-right corner)
    - Keep checkout button at bottom (already implemented)
    - Test on various phone sizes (small, medium, large)
  - [ ] 17.3 Test responsive breakpoints
    - Test on 320px width (iPhone SE)
    - Test on 375px width (iPhone standard)
    - Test on 414px width (iPhone Plus)
    - Test on 768px width (tablet)
    - Ensure layout adapts gracefully at all breakpoints
  - [ ] 17.4 Add haptic feedback (optional)
    - Add vibration on barcode scan success (if supported)
    - Add subtle vibration on cart item added
    - Add vibration on order creation success
    - Use `navigator.vibrate([duration])` API
    - Make haptics optional user preference (future enhancement)
  - [ ] 17.5 Improve fullscreen mode
    - Verify fullscreen toggle works on mobile
    - Ensure all UI remains accessible in fullscreen
    - Test on iOS Safari (fullscreen limitations)
    - Add exit fullscreen hint for users
  - [ ] 17.6 Test offline indicator visibility
    - Ensure offline indicator is visible in all states
    - Test in portrait and landscape orientations
    - Verify indicator doesn't obstruct important UI
    - Test color contrast for accessibility

**Acceptance Criteria:**
- All touch targets meet ≥44px requirement
- POS operable with one hand on most phones
- Responsive design works at all tested breakpoints
- Haptic feedback enhances user experience (if implemented)
- Fullscreen mode works correctly on mobile
- Offline indicator is always visible and clear

---

### Phase 6: Testing & Polish

#### Task Group 18: Integration Testing & Bug Fixes
**Dependencies:** All previous task groups (Phases 1-5 complete)
**Complexity:** Medium
**Estimated Effort:** 3-5 hours

- [ ] 18.0 Comprehensive testing and bug fixing
  - [ ] 18.1 Review all existing tests from previous groups
    - Review database layer tests (2-6 tests from Task 2.1)
    - Review service layer tests (2-5 tests from Task 3.1)
    - Review action layer tests (2-5 tests from Task 4.1)
    - Review UI integration tests (2-5 tests from Task 5.1)
    - Review barcode tests (2-4 tests from Task 6.1)
    - Review scanner tests (2-4 tests from Task 7.1)
    - Review IndexedDB tests (2-6 tests from Task 9.1)
    - Review sync tests (3-6 tests from Task 12.1)
    - Total existing tests: approximately 18-46 tests
  - [ ] 18.2 Analyze test coverage gaps for this feature only
    - Identify critical user workflows lacking coverage
    - Focus ONLY on POS order creation feature gaps
    - DO NOT assess entire application test coverage
    - Prioritize end-to-end workflows over isolated unit tests
  - [ ] 18.3 Write up to 10 additional strategic tests maximum
    - Test critical end-to-end workflows (e.g., offline order creation → sync → verification)
    - Test integration points between layers (e.g., cart → checkout → order creation)
    - Test error recovery scenarios (e.g., failed sync → manual retry → success)
    - DO NOT write comprehensive coverage for all scenarios
    - Skip non-critical edge cases and performance tests
  - [ ] 18.4 Run feature-specific test suite
    - Run ONLY tests related to POS order creation feature
    - Expected total: approximately 28-56 tests maximum
    - DO NOT run entire application test suite
    - Verify all critical workflows pass
    - Fix any failing tests
  - [ ] 18.5 Manual testing on physical devices
    - Test complete order creation flow on Android device
    - Test complete order creation flow on iOS device
    - Test barcode scanning with real products
    - Test offline mode by disabling network
    - Test order sync after reconnection
    - Test PWA installation and standalone mode
    - Test across different network conditions (3G, 4G, WiFi)
  - [ ] 18.6 Bug fixing and polish
    - Fix any bugs discovered during testing
    - Address UI inconsistencies
    - Improve error messages based on testing feedback
    - Optimize performance bottlenecks found during testing
  - [ ] 18.7 Cross-browser compatibility testing
    - Test on Chrome (Android & Desktop)
    - Test on Safari (iOS & macOS)
    - Test on Firefox (Android & Desktop)
    - Document any browser-specific limitations or workarounds

**Acceptance Criteria:**
- All feature-specific tests pass (approximately 28-56 tests total)
- No more than 10 additional tests added to fill critical gaps
- Complete order flow works end-to-end on physical devices
- Barcode scanning works reliably on real devices
- Offline mode and sync work as expected
- PWA installation successful on Android and iOS
- No critical bugs blocking feature launch
- Cross-browser compatibility verified

---

#### Task Group 19: Documentation & Code Review Prep
**Dependencies:** Task Group 18
**Complexity:** Low
**Estimated Effort:** 1-2 hours

- [ ] 19.0 Prepare documentation and code for review
  - [ ] 19.1 Update feature documentation
    - Document POS order creation architecture (action → service → data)
    - Document offline queue and sync mechanism
    - Document barcode scanning integration
    - Add usage examples and common workflows
    - Document known limitations (e.g., iOS service worker constraints)
  - [ ] 19.2 Add inline code comments
    - Document complex logic in service layer
    - Explain sync conflict resolution algorithms
    - Comment IndexedDB schema and operations
    - Add JSDoc for public functions and hooks
  - [ ] 19.3 Update project README or wiki
    - Add section on POS feature
    - Document how to test POS locally
    - Document PWA installation process
    - List dependencies and setup requirements
  - [ ] 19.4 Prepare for code review
    - Self-review all code changes
    - Remove console.logs and debug code
    - Ensure consistent formatting (run Prettier)
    - Verify no unused imports or variables
    - Check for TODO comments and address or track them
  - [ ] 19.5 Create PR checklist
    - Database layer implemented and tested
    - Service layer implemented and tested
    - Action layer implemented and tested
    - UI integration complete
    - Barcode scanning working
    - Offline capability implemented
    - Order sync working
    - PWA configured and tested
    - Mobile optimization complete
    - Tests passing
    - Documentation updated

**Acceptance Criteria:**
- Feature architecture documented clearly
- Inline comments explain complex logic
- README or wiki updated with POS feature info
- Code is clean, formatted, and ready for review
- PR checklist comprehensive and accurate
- No debug code or TODOs left unaddressed

---

## Execution Sequence Summary

**Phase 1: Order Creation Foundation (Critical Path)**
1. Task Group 1: Type Definitions (1-2 hours)
2. Task Group 2: Data Layer (3-4 hours)
3. Task Group 3: Service Layer (2-3 hours)
4. Task Group 4: Action Layer (2-3 hours)
5. Task Group 5: UI Integration (3-4 hours)
**Phase 1 Total: ~13-18 hours**

**Phase 2: Barcode Scanning Integration**
6. Task Group 6: Product Lookup (2-3 hours)
7. Task Group 7: Scanner UI (3-4 hours)
**Phase 2 Total: ~5-7 hours**

**Phase 3: Offline Capability**
8. Task Group 8: Service Worker (4-5 hours)
9. Task Group 9: IndexedDB Queue (3-4 hours)
10. Task Group 10: Online/Offline Status (1-2 hours)
11. Task Group 11: Unified Flow (3-4 hours)
**Phase 3 Total: ~11-15 hours**

**Phase 4: Order Synchronization**
12. Task Group 12: Background Sync (4-5 hours)
13. Task Group 13: Conflict Resolution (2-3 hours)
14. Task Group 14: Sync Status UI (3-4 hours)
**Phase 4 Total: ~9-12 hours**

**Phase 5: Mobile Optimization & PWA**
15. Task Group 15: PWA Configuration (2-3 hours)
16. Task Group 16: Performance (2-3 hours)
17. Task Group 17: UX Polish (2-3 hours)
**Phase 5 Total: ~6-9 hours**

**Phase 6: Testing & Polish**
18. Task Group 18: Integration Testing (3-5 hours)
19. Task Group 19: Documentation (1-2 hours)
**Phase 6 Total: ~4-7 hours**

**Grand Total: ~48-68 hours** (approximately 1.5-2 weeks for single developer)

## Key Dependencies

- **Phase 2** depends on **Phase 1** being complete (barcode scanning requires order creation foundation)
- **Phase 3** can start after **Phase 1** is complete (offline capability can be developed in parallel with Phase 2)
- **Phase 4** depends on **Phase 3** being complete (sync requires offline queue infrastructure)
- **Phase 5** depends on **Phase 3** (PWA requires service worker from Phase 3)
- **Phase 6** depends on all previous phases being complete

## Critical Path

Phase 1 → Phase 3 → Phase 4 is the critical path for core functionality. Phase 2 (barcode scanning) can be developed in parallel with Phase 3.

## Risk Mitigation

- **Service worker conflicts with Next.js**: Addressed in Task Group 8 with Workbox and thorough testing
- **IndexedDB quota limits**: Addressed in Task Group 9 with quota monitoring and management
- **Concurrent sale number conflicts**: Addressed in Task Group 2 with DB-level unique constraint and retry logic
- **iOS Safari service worker limitations**: Documented throughout, with testing required in Task Group 18

## Testing Philosophy

This task breakdown follows the project's testing philosophy:
- Each development task group (1-17) writes 2-8 focused tests for critical behaviors only
- Tests verify core functionality, not exhaustive coverage
- Each group runs ONLY its own tests, not the entire suite
- Task Group 18 reviews all existing tests and adds maximum 10 additional tests to fill critical gaps
- Final test count: approximately 28-56 tests covering critical workflows
- Focus on end-to-end workflows over isolated unit tests
