# Spec Requirements: Multi-Branch Support

## Initial Description
Add branch creation and management, assign inventory to specific branches, enable branch-specific order processing and routing. Implementation of a multi-step form for additional branch creation.

## Requirements Discussion

### Clarifying Questions & Answers

**Q1: ¿Las sucursales deben tener su propio subdominio o todas operan bajo el subdominio principal de la tienda madre?**
**Answer:** Las sucursales usan el mismo subdominio general de la tienda.

**Q2: ¿El inventario de cada sucursal es totalmente independiente o se "transfiere" desde un stock central?**
**Answer:** El stock se transfiere desde un stock central que mantiene la tienda.

**Q3: ¿El cliente debería poder elegir la sucursal en el checkout o el sistema debe asignar la sucursal automáticamente?**
**Answer:** El sistema debe asignar automáticamente por stock, pero con opción visual para selección manual del usuario.

**Q4: ¿Existen roles de empleados que solo tengan acceso a una sucursal específica?**
**Answer:** Si, van a existir eventualmente.

**Q5: ¿Deseas que la creación de la primera sucursal también use este formulario multi-paso o solo para sucursales adicionales?**
**Answer:** Solo para sucursales adicionales. La creación de la tienda debe incluir una sucursal principal por default. No puede haber tienda sin sucursal principal.

### Existing Code to Reference

**Similar Features Identified:**
- **Feature:** Create Product Form - **Path:** `features/products/components/create-form/`
    - Pattern: Multi-step form using `Stepper`, `Context Provider`, and granular step components.
- **Feature:** Backup Store Form - **Path:** `backup/features/stores/components/`
    - Reference for fields: Basic Info, Contact, Address, Opening Hours, Shipping, etc.

## Requirements Summary

### Functional Requirements
- **Main Branch Enforcement**: Every store MUST have one branch designated as `isMain`.
- **Multi-step Branch Creation**: Form for merchants to add secondary branches.
- **Branch Information**: Store name, address (map/coords), contact info, and opening hours per branch.
- **Inventory Management**: 
    - Track stock per branch (`VariantInventory`).
    - Logic to "transfer" stock from a central designation (likely the Main Branch or a store-level field) to specific branches.
- **Branch Selection**:
    - Customer UI to see availability per branch.
    - Automatic assignment logic based on proximity/stock.
    - Manual override for customers during the purchase flow.

### Reusability Opportunities
- Use `Stepper` from `features/global/components/stepper`.
- Follow the `Provider` + `Dialog` pattern from the product creation feature.
- Leverage existing `Branch` and `VariantInventory` Prisma models (enriching them).

### Scope Boundaries
**In Scope:**
- CRUD for Branches with the new fields.
- Multi-step form for Branch creation.
- Linking stock to specific branches.
- Basic "Transfer" UI/Action for inventory.
- Branch selection UI for customers.

**Out of Scope:**
- Granular employee-branch permissions (deferred to Spec 8).
- Advanced logistics/routing for multi-branch delivery (V1 focuses on stock availability and manual/auto assignment).

### Technical Considerations
- **Prisma Schema Update**: Add `address`, `contact`, `openingHours`, and `isMain` to `Branch`.
- **Subdomain Routing**: All branches are accessed via `merchant.lanzate.com`.
- **Shared Stock**: Business logic must handle how "Central Stock" interacts with "Branch Stock".
