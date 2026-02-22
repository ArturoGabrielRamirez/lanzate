# Specification: Multi-Branch Support & Store Refactor

## Goal
Enable merchants to manage multiple physical locations (branches) with independent inventory, while refactoring the store creation process into a modern multi-step flow to ensure every store starts with a valid main branch.

## User Stories
- As a merchant, I want to create additional branches for my store so that I can manage inventory and orders for multiple physical locations.
- As a merchant, I want to transfer stock between my main branch and other branches so that I can maintain accurate availability across my business.
- As a customer, I want to choose which branch I'm ordering from (or have the system auto-assign one) so that I can ensure product availability and proximity.

## Specific Requirements

**Main Branch Enforcement**
- Every `Store` must have exactly one `Branch` where `isMain` is `true`.
- The first branch is created automatically during the new multi-step Store creation flow.
- Deletions are restricted for the main branch unless another one is designated as main first.

**Multi-step Store Creation Refactor**
- Convert `CreateStoreForm` to use the `Stepper` component.
- Step 1: **Basic Info** (Name, Subdomain).
- Step 2: **Contact & Location** (Populates both Store fields and the Main Branch).
- Step 3: **Configuration** (Initial settings like currency/language).

**Multi-step Branch Creation**
- Dedicated form for adding secondary branches.
- Step 1: **General Info** (Branch Name).
- Step 2: **Contact Info** (Branch-specific email/phone).
- Step 3: **Location** (Address and map coordinates).
- Step 4: **Inventory Initialization** (Optional initial transfer of items).

**Inventory Management & Routing**
- `VariantInventory` model tracks stock quantity per `ProductVariant` per `Branch`.
- Business logic to handle "Central Stock" transfers (moving quantity from Main Branch to others).
- Checkout logic to check stock availability per branch.

**Branch Selection UI**
- Public storefront component to display list of branches.
- Automatic branch assignment based on stock availability (prioritizing the branch with the most items or proximity).
- Interactive selector for customers to manually override the branch.

## Existing Code to Leverage

**Stepper Component**
- Path: `features/global/components/stepper/stepper.tsx`
- Used for the multi-step navigation, progress tracking, and transition logic.

**Create Product Pattern**
- Path: `features/products/components/create-form/`
- Replicate the `Provider` + `Dialog` + `Granular Step Components` pattern for both Store and Branch creation forms.

**Action-Service-Data Flow**
- Follow established folder structures in `features/stores` for separating database operations, business logic, and server actions.

## Out of Scope
- Branch-specific domain names (all branches share the store subdomain).
- Granular employee-branch permissions (to be addressed in a future spec).
- Complex delivery routing between branches (V1 focuses on stock availability and pickup/basic assignment).
- Offline synchronization for branches (deferred to POS spec).
