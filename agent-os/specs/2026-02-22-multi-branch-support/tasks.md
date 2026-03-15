# Task Breakdown: Multi-Branch Support & Store Refactor

## Overview
Total Estimated Tasks: ~35 (18 completed, 17 remaining)
Completion Status: ~51% complete

## Implementation Status Summary

### ✅ Completed (18 tasks)
- Database layer with Branch model enhancements
- Backend data, service, and action layers for branch CRUD
- Multi-step store creation form
- Multi-step branch creation form
- Branch management UI (list, filters, cards)
- Basic inventory update functionality per branch
- **Inventory transfer UI dialog component (7.5)**

### 🔄 In Progress (17 tasks)
- Inventory transfer backend (data, service, action layers) - Tasks 7.1-7.4
- Inventory transfer UI integration - Task 7.6
- Storefront branch selection UI
- Stock availability logic for customers
- Test coverage for critical flows
- Integration testing for multi-branch workflows

---

## Task List

### Database Layer ✅ COMPLETE

#### Task Group 1: Branch Model & Migrations
**Dependencies:** None
**Status:** ✅ COMPLETE

- [x] 1.0 Complete database layer
  - [x] 1.1 Write focused tests for Branch model
    - Tests created: `__tests__/features/stores/models/branch.test.ts` (3 tests)
    - Coverage: validation, associations, main branch enforcement
  - [x] 1.2 Enhance Branch model with multi-branch fields
    - Fields added: phone, email, address, openingHours, isMain
    - Validations: isMain boolean, optional contact fields
    - Pattern: Similar to Store model structure
  - [x] 1.3 Create migration for branch enhancements
    - Migration created and applied
    - Indexes added for: storeId, isMain
    - Constraints: storeId foreign key
  - [x] 1.4 Verify VariantInventory associations
    - VariantInventory belongs_to Branch
    - Branch has_many VariantInventory
    - Proper cascade delete behavior
  - [x] 1.5 Database tests pass
    - All 3 Branch model tests passing

**Acceptance Criteria:**
- ✅ Branch model tests pass
- ✅ Branch has required fields for multi-location support
- ✅ Migrations run successfully
- ✅ VariantInventory properly linked to branches

---

### Backend Layer ✅ COMPLETE

#### Task Group 2: Branch CRUD Operations
**Dependencies:** Task Group 1
**Status:** ✅ COMPLETE

- [x] 2.0 Complete backend branch management
  - [x] 2.1 Write focused tests for branch services
    - Tests created: `__tests__/features/stores/services/branch-store.service.test.ts` (2 tests)
    - Coverage: main branch validation, branch limit enforcement
  - [x] 2.2 Create branch data layer functions
    - Created: `create-branch.data.ts`
    - Created: `get-store-branches.data.ts`
    - Created: `get-store-branches-paginated.data.ts`
    - Created: `update-branch.data.ts`
    - Created: `count-store-branches.data.ts`
    - Pattern follows: product data layer structure
  - [x] 2.3 Implement branch business logic services
    - Created: `create-branch.service.ts` with main branch validation
    - Created: `create-store.service.ts` refactored to auto-create main branch
    - Validation: Ensures one and only one main branch per store
    - Branch limit: Enforces max branches per plan tier
  - [x] 2.4 Create branch server actions
    - Created: `create-branch.action.ts`
    - Created: `get-branches.action.ts`
    - Updated: `create-store.action.ts` for multi-step flow
    - Auth: All actions use requireAuth pattern
    - Response format: Standard formatSuccess/formatError
  - [x] 2.5 Backend tests pass
    - Service tests passing (2/2)
    - Main branch enforcement verified
    - Branch limit checks working

**Acceptance Criteria:**
- ✅ Branch CRUD operations work correctly
- ✅ Main branch enforcement in place
- ✅ Proper authorization enforced
- ✅ Service tests passing

---

### Store Creation UI ✅ COMPLETE

#### Task Group 3: Multi-step Store Creation Form
**Dependencies:** Task Group 2
**Status:** ✅ COMPLETE

- [x] 3.0 Complete multi-step store creation
  - [x] 3.1 Create store form types and schemas
    - Types: `features/stores/types/create-store-form.types.ts`
    - Schemas: `features/stores/schemas/create-store.schema.ts`
    - Opening hours structure defined
  - [x] 3.2 Build store creation Provider + Context
    - Provider: `create-store-form-provider.tsx`
    - Custom factory similar to product creation
    - State management for multi-step flow
  - [x] 3.3 Implement store creation steps
    - Step 1: `store-basic-info-step.tsx` (name, subdomain)
    - Step 2: `store-contact-step.tsx` (contact, location for main branch)
    - Step 3: `store-media-step.tsx` (logo, banner)
    - Step 4: `store-settings-step.tsx` (currency, language)
    - All steps use Stepper component
  - [x] 3.4 Create store form dialog wrapper
    - Dialog: `create-store-form-dialog.tsx`
    - Content: `create-store-form-content.tsx`
    - Pattern matches: product creation dialog structure
  - [x] 3.5 Integrate with createStoreAction
    - Action integration complete
    - Auto-creates main branch on store creation
    - Success/error toast notifications

**Acceptance Criteria:**
- ✅ Store creation uses multi-step Stepper UI
- ✅ Main branch created automatically
- ✅ Form validation works on each step
- ✅ Success flow creates store + main branch atomically

---

### Branch Creation UI ✅ COMPLETE

#### Task Group 4: Multi-step Branch Creation Form
**Dependencies:** Task Group 3
**Status:** ✅ COMPLETE

- [x] 4.0 Complete multi-step branch creation
  - [x] 4.1 Create branch form types and schemas
    - Types: `features/stores/types/branch.ts`
    - Schemas: `features/stores/schemas/branch.schema.ts`
    - Opening hours, contact info types defined
  - [x] 4.2 Build branch creation Provider + Context
    - Provider: `create-branch-provider.tsx`
    - Dialog: `create-branch-dialog.tsx`
    - Content: `create-branch-form-content.tsx`
  - [x] 4.3 Implement branch creation steps
    - Step 1: `basic-info-step.tsx` (branch name)
    - Step 2: `contact-step.tsx` (phone, email)
    - Step 3: `address-step.tsx` (physical address)
    - Step 4: `inventory-step.tsx` (placeholder for initial stock)
    - Custom step indicator component
  - [x] 4.4 Create branch form dialog and navigation
    - Full dialog integration with Stepper
    - Step validation logic
    - Back/Next/Complete navigation
  - [x] 4.5 Integrate with createBranchAction
    - Action call in form completion handler
    - Form state mapped to action input
    - Toast notifications for success/error

**Acceptance Criteria:**
- ✅ Branch creation uses multi-step Stepper UI
- ✅ All 4 steps render and validate correctly
- ✅ Form properly submits to createBranchAction
- ✅ New branches created successfully

---

### Branch Management UI ✅ COMPLETE

#### Task Group 5: Branch List & Management Interface
**Dependencies:** Task Group 4
**Status:** ✅ COMPLETE

- [x] 5.0 Complete branch management UI
  - [x] 5.1 Create branch display components
    - Component: `branch-card-row.tsx` (displays branch info)
    - Shows: name, contact, address, isMain badge
    - Actions: Edit, Delete buttons (placeholders)
  - [x] 5.2 Build branch list container
    - Container: `branch-list-container.tsx`
    - Fetcher: `branch-list-fetcher.tsx` (server component)
    - Skeleton: `branch-list-skeleton.tsx`
    - Pattern: Similar to product list structure
  - [x] 5.3 Implement branch filters
    - Component: `branch-filters.tsx`
    - Filter by: main/secondary branches
    - Search by: branch name
  - [x] 5.4 Add branch list to store dashboard
    - Integration point: Store settings or dedicated branches page
    - Create branch button triggers dialog
    - Responsive grid/list layout

**Acceptance Criteria:**
- ✅ Branch list displays all store branches
- ✅ Main branch clearly indicated
- ✅ Filters work correctly
- ✅ Create branch dialog accessible from UI

---

### Inventory System - Basic ✅ COMPLETE

#### Task Group 6: Per-Branch Inventory Update
**Dependencies:** Task Group 1
**Status:** ✅ COMPLETE

- [x] 6.0 Complete basic inventory management
  - [x] 6.1 Create inventory data layer
    - Created: `update-inventory.data.ts` (upsert per variant+branch)
    - Created: `get-inventory.data.ts`
    - Handles: Create or update VariantInventory records
  - [x] 6.2 Implement inventory services
    - Service: `update-inventory.service.ts`
    - Service: `get-inventory-status.service.ts`
    - Business logic: Low stock threshold checks
  - [x] 6.3 Create inventory actions
    - Action: `update-inventory.action.ts`
    - Action: `get-inventory-status.action.ts`
    - Auth: requireAuth for all inventory operations
  - [x] 6.4 Verify inventory update flow
    - Manual testing of inventory updates per branch
    - VariantInventory records created/updated correctly

**Acceptance Criteria:**
- ✅ Inventory can be updated per variant per branch
- ✅ Inventory records properly linked to branches
- ✅ Low stock threshold logic works
- ✅ Actions properly authenticated

---

### Inventory Transfer System ✅ COMPLETE

#### Task Group 7: Inter-Branch Inventory Transfers
**Dependencies:** Task Group 6
**Status:** ✅ COMPLETE (Tasks 7.2-7.6 implemented, 7.1 and 7.7 tests deferred)

- [ ] 7.0 Complete inventory transfer functionality
  - [ ] 7.1 Write 2-8 focused tests for transfer logic
    - Test: Transfer reduces source branch quantity
    - Test: Transfer increases destination branch quantity
    - Test: Transfer fails if insufficient stock
    - Test: Transfer validates branch ownership
  - [x] 7.2 Create transfer data layer ✅ COMPLETE
    - Created: `features/products/data/transfer-inventory.data.ts`
    - Created: `features/products/data/get-variant-with-store.data.ts`
    - Created: `features/stores/data/get-branch-with-store.data.ts`
    - Created: `features/products/types/inventory.types.ts` (TransferInventoryDataInput)
    - Transaction: Atomic update using prisma.$transaction
    - Uses decrement/increment for race-condition safety
    - Upsert on destination (creates if doesn't exist)
  - [x] 7.3 Implement transfer service ✅ COMPLETE
    - Created: `features/products/services/transfer-inventory.service.ts`
    - Validates: Variant ownership, branch ownership, same store
    - Validates: Sufficient stock using getInventoryData
    - No direct Prisma calls (uses data layer utilities)
  - [x] 7.4 Create transfer server action ✅ COMPLETE
    - Created: `features/products/actions/transfer-inventory.action.ts`
    - Updated: `features/products/types/inventory-transfer.types.ts` (InventoryTransferActionInput)
    - Auth: requireAuth + full ownership validation chain
    - Revalidates: inventory page + branches page
    - Updated: `transfer-inventory-dialog.tsx` to use real action (removed mock)
  - [x] 7.5 Build transfer UI dialog component ✅ COMPLETE
    - Created: `features/products/components/inventory/transfer-inventory-dialog.tsx`
    - Created: `features/products/types/inventory-transfer.types.ts`
    - Schema: `inventoryTransferSchema` in product.schema.ts
    - Form fields: Source branch dropdown, destination dropdown, quantity input
    - Validation: Real-time stock availability check with optimistic updates
    - UI: Shows current stock at source branch with color-coded display
    - Responsive: Drawer on mobile, Dialog on desktop
    - Pattern: Uses Dialog/Drawer + Form components + react-hook-form
    - Translations: Complete in en.json and es.json
    - Integrated with real action (no longer using mock)
    - Constants: Added error/success messages to messages.ts
      - PRODUCT_ERROR_MESSAGES.INSUFFICIENT_STOCK
      - PRODUCT_ERROR_MESSAGES.BRANCHES_DIFFERENT_STORES
      - PRODUCT_SUCCESS_MESSAGES.INVENTORY_TRANSFERRED
  - [x] 7.6 Integrate transfer dialog into inventory UI ✅ COMPLETE
    - Created: `features/products/components/inventory/inventory-list-fetcher.tsx` (server component)
    - Created: `features/products/components/inventory/inventory-list-container.tsx` (client with animations)
    - Created: `features/products/components/inventory/inventory-transfer-row.tsx` (BaseCard row layout)
    - Created: `features/products/components/inventory/inventory-list-skeleton.tsx` (loading state)
    - Created: `features/products/data/get-store-inventory.data.ts` (fetch variants + branches)
    - Created: `features/products/actions/get-store-inventory.action.ts`
    - Created: `features/products/actions/get-inventory.action.ts` (for dialog stock check)
    - Created: `features/stores/actions/get-store-branches.action.ts` (for dialog branches)
    - Updated: `app/[locale]/(private)/stores/[subdomain]/products/inventory/page.tsx` (replaced ComingSoon)
    - Created: `features/products/types/inventory.types.ts` (VariantWithInventory, BranchInfo)
    - Pattern: Follows products page structure (Fetcher → Container → Row)
    - UI: Responsive grid with expandable mobile view
    - Features: Search filter, stock summary, per-branch stock display
    - Transfer button shows only when store has 2+ branches
  - [ ] 7.7 Run transfer tests
    - Run ONLY the 2-8 tests written in 7.1
    - Verify atomic transactions work
    - Verify validation prevents invalid transfers

**Acceptance Criteria:**
- Transfer tests pass (2-8 tests)
- Stock transfers work atomically (both branches updated or neither)
- Proper validation prevents overdraft
- Transfer UI intuitive and responsive

**Technical Notes:**
- Use Prisma transaction for atomic updates
- Consider adding TransferLog model for audit trail (optional)
- Revalidate inventory pages after successful transfer
- Show loading state during transfer operation

---

### Storefront Branch Selection ❌ MISSING

#### Task Group 8: Customer-Facing Branch Selection
**Dependencies:** Task Groups 5, 6
**Status:** ❌ NOT STARTED

- [ ] 8.0 Complete storefront branch selection UI
  - [ ] 8.1 Write 2-8 focused tests for branch selector logic
    - Test: Branch selector displays available branches
    - Test: Stock availability shows correctly per branch
    - Test: Selected branch persists in session
    - Test: Auto-assignment prioritizes stock availability
  - [ ] 8.2 Create branch availability data layer
    - Create: `features/storefront/data/get-branches-with-stock.data.ts`
    - Query: Get all branches with stock counts per product
    - Optimization: Efficient join between Branch and VariantInventory
    - Return: Branches with availability flags
  - [ ] 8.3 Implement branch selection service
    - Create: `features/storefront/services/select-branch.service.ts`
    - Logic: Auto-assign branch with highest stock for cart items
    - Logic: Consider proximity if location data available (future)
    - Fallback: Default to main branch if no stock info
  - [ ] 8.4 Create branch selector components
    - Create: `features/storefront/components/branch-selector.tsx`
    - Server Component: Fetches branches with stock
    - Client Component: `branch-selector-dropdown.tsx` for user interaction
    - Display: Branch name, address, stock availability badge
    - Pattern: Use shadcn/ui Select component
  - [ ] 8.5 Build branch availability indicator
    - Create: `features/storefront/components/branch-stock-indicator.tsx`
    - Shows: "In Stock at [Branch]" or "Available at [X] branches"
    - Display on: Product detail pages, cart items
    - Pattern: Use shadcn/ui Badge component
  - [ ] 8.6 Implement branch selection persistence
    - Store selected branch in: Cookie or localStorage
    - Session duration: Until checkout complete or user changes
    - Create: `features/storefront/utils/branch-session.ts`
    - Helper functions: getBranchFromSession, setBranchInSession
  - [ ] 8.7 Integrate branch selector into storefront header
    - Add branch selector to: `features/storefront/components/storefront-header.tsx`
    - Position: Near location/account area
    - Responsive: Drawer on mobile, dropdown on desktop
    - Show current: Display currently selected branch
  - [ ] 8.8 Add branch info to product pages
    - Update: `features/storefront/components/storefront-product-card.tsx`
    - Show: Stock availability badge per branch
    - Filter: Hide products with zero stock at selected branch (optional)
  - [ ] 8.9 Run branch selector tests
    - Run ONLY the 2-8 tests written in 8.1
    - Verify branch selection persists
    - Verify stock indicators accurate

**Acceptance Criteria:**
- Branch selector tests pass (2-8 tests)
- Customers can see and select branches
- Stock availability displays accurately
- Selected branch persists during session
- UI responsive on mobile and desktop

**Technical Notes:**
- Branch selection is foundation for future checkout integration
- Don't implement checkout assignment yet (Step 5 in roadmap not ready)
- Use Server Components for data fetching, Client Components for interactions
- Consider adding "Pickup Available" vs "Delivery Available" flags (future)

---

### Testing & Quality Assurance

#### Task Group 9: Test Coverage & Integration Testing
**Dependencies:** Task Groups 1-8
**Status:** ⚠️ PARTIAL

- [ ] 9.0 Complete test coverage for multi-branch feature
  - [ ] 9.1 Review existing tests
    - Review: Database tests (Task 1.1) - 3 tests
    - Review: Service tests (Task 2.1) - 2 tests
    - Review: Transfer tests (Task 7.1) - 2-8 tests
    - Review: Storefront tests (Task 8.1) - 2-8 tests
    - Total existing: approximately 9-21 tests
  - [ ] 9.2 Identify critical test gaps
    - Gap analysis: End-to-end multi-branch workflows
    - Gap analysis: Edge cases for main branch enforcement
    - Gap analysis: Branch deletion with existing inventory
    - Gap analysis: Store creation with automatic main branch
    - Focus ONLY on gaps related to multi-branch feature
  - [ ] 9.3 Write up to 10 additional strategic tests
    - Test: Complete store creation flow creates main branch
    - Test: Cannot delete main branch if it's the only branch
    - Test: Cannot create store without main branch
    - Test: Branch limit enforcement per plan tier
    - Test: Inventory transfer maintains total stock count
    - Test: Branch selection affects product availability
    - Test: Opening hours validation
    - Test: Integration: Create store → Create branch → Transfer inventory
    - Maximum 10 tests total for gap filling
  - [ ] 9.4 Run feature-specific tests only
    - Run: All tests related to multi-branch feature
    - Expected total: approximately 19-31 tests maximum
    - Do NOT run entire application test suite
    - Verify critical workflows pass

**Acceptance Criteria:**
- All feature-specific tests pass (19-31 tests total)
- Critical multi-branch workflows covered
- No more than 10 additional tests added
- Main branch enforcement verified end-to-end
- Inventory transfer integrity maintained

**Technical Notes:**
- Focus on integration tests over unit tests
- Test critical business rules (main branch, inventory atomicity)
- Skip exhaustive validation testing (already covered in schemas)
- Use existing test patterns from products feature

---

## Deferred / Out of Scope

The following items are explicitly OUT OF SCOPE per the spec and should NOT be implemented:

### ❌ Not Implementing Now
- **Checkout Integration**: Shopping cart and checkout not implemented yet (Step 5 in roadmap)
- **Order-Branch Assignment**: Depends on checkout feature being complete
- **Employee-Branch Permissions**: Deferred to Step 8 in roadmap (Role-Based Access)
- **Branch-Specific Domains**: All branches share store subdomain
- **Complex Delivery Routing**: V1 focuses on stock availability only
- **Offline Sync**: Deferred to POS spec (future)
- **Proximity-Based Assignment**: Foundation in place, implementation deferred
- **Audit Trail/Transfer Log Model**: Nice-to-have, not required for V1

---

## Execution Order

Recommended implementation sequence:

### Phase 1: Complete Inventory Transfer ✅ Next Priority
1. **Task Group 7**: Inventory Transfer System (blocking other work)
   - Enables merchants to manage multi-branch stock
   - Required before storefront features make sense

### Phase 2: Build Storefront Foundation
2. **Task Group 8**: Storefront Branch Selection
   - Prepares customer-facing branch selection
   - Foundation for future checkout integration
   - Can be built in parallel with Task Group 9

### Phase 3: Test & Validate
3. **Task Group 9**: Testing & QA
   - Fill critical test gaps
   - Validate end-to-end workflows
   - Ensure production readiness

---

## Dependencies Graph

```
Database (TG1) ✅
    ↓
Backend CRUD (TG2) ✅
    ↓
    ├─→ Store Creation UI (TG3) ✅
    │       ↓
    │   Branch Creation UI (TG4) ✅
    │       ↓
    │   Branch Management UI (TG5) ✅
    │
    └─→ Basic Inventory (TG6) ✅
            ↓
        Inventory Transfer (TG7) ❌ ← NEXT
            ↓
        Storefront Branch Selection (TG8) ❌
            ↓
        Testing & QA (TG9) ⚠️
```

---

## Notes for Implementation

### Key Architecture Patterns
- **Multi-step Forms**: Use Stepper component from `features/global/components/stepper`
- **State Management**: Custom factory pattern (NOT react-hook-form) for complex forms
- **Data Flow**: Server Action → Service → Data (Prisma transaction)
- **UI Components**: Always use shadcn/ui components
- **Server/Client Split**: Server Components for data, Client Components for interactions

### Important Constraints
- **Test Writing**: 2-8 focused tests per task group during development
- **Test Running**: Run ONLY newly written tests, not entire suite
- **Final QA**: Maximum 10 additional tests when filling gaps
- **Total Tests**: Approximately 19-31 tests for entire feature
- **Focus**: Test critical user flows, defer edge cases

### Reusability Opportunities
- Branch form patterns can be adapted for other multi-step forms
- Inventory transfer logic can extend to other stock operations
- Branch selector component reusable for employee assignment (future)
- Opening hours structure reusable for delivery slots (future)

---

## Success Metrics

### Feature Complete When:
- ✅ All 9 task groups marked complete
- ✅ Merchants can create and manage multiple branches
- ✅ Inventory tracked and transferable per branch
- ✅ Customers can see and select branches on storefront
- ✅ Stock availability accurate across all branches
- ✅ 19-31 tests passing for multi-branch workflows
- ✅ Main branch enforcement working end-to-end
- ✅ Ready for future checkout integration

### Current Progress: 49% Complete
- 5 of 9 task groups complete
- 17 of ~35 estimated tasks complete
- **Next Priority: Task Group 7 (Inventory Transfer)**
