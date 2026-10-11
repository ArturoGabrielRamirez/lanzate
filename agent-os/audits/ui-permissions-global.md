# Audit: UI Permissions Global
**Rama:** `audit/ui-permissions-global`
**Fecha:** 2026-10-11
**Alcance:** Todos los features con UI de empleado — verificar que botones/acciones estén condicionados a los permisos granulares del empleado

---

## Metodología

Revisión manual de cada página privada de tienda (`app/[locale]/(private)/stores/[subdomain]/`):
- Gate de página (quién puede acceder)
- Props de permisos pasados al árbol de componentes
- Si los botones de acción (crear/editar/eliminar/aprobar) se ocultan en base a permisos
- Contrastado con el schema Prisma (`StoreEmployee`) y las server actions

---

## Resumen de hallazgos

| # | Área | Severidad | Estado |
|---|------|-----------|--------|
| A1 | Products — props de permiso no se pasan al fetcher | **ALTA** | ❌ sin fix |
| A2 | Order detail — canRefund/canAddPayment sin permiso | **ALTA** | ❌ sin fix |
| M1 | Expiry — isOwnerOrAdmin ignora can_approve_batch_adjustments | **MEDIA** | ❌ sin fix |
| M2 | Employees — botones Edit/Remove visibles para MANAGERs a empleados no-owner | **MEDIA** | ❌ sin fix |
| OK | Settings, Nav, Branches, Employees gate, Orders gate | ✅ | — |

---

## A1 — Products: props de permiso no llegan al ProductListFetcher

**Archivo afectado:** `app/[locale]/(private)/stores/[subdomain]/products/page.tsx`

**Gate de página:** `requireStoreAccess(subdomain, dbUser.id, 'can_create_products')` — mínimo `can_create_products`.

**Problema:** `ProductListFetcher` acepta props `canCreate`, `canEdit`, `canDelete`, `canDuplicate`, `canManageStock` con defaults `true`. La página **no pasa ninguno** → todos los empleados que entran a /products ven todos los botones de edición, eliminación y stock.

```tsx
// products/page.tsx — falta esto:
const isOwner = accessContext.isOwner
<ProductListFetcher
  storeId={storeId}
  subdomain={subdomain}
  searchParams={resolvedSearchParams}
  // ← estas líneas faltan:
  canCreate={isOwner || accessContext.permissions.can_create_products}
  canEdit={isOwner || accessContext.permissions.can_update_products}
  canDelete={isOwner}  // no existe can_delete_products en el schema
  canDuplicate={isOwner || accessContext.permissions.can_create_products}
  canManageStock={isOwner || accessContext.permissions.can_manage_stock}
/>
```

**Impacto:** Un empleado con solo `can_create_products` ve botones de Editar, Eliminar y Gestionar Stock. Al hacer click la server action rechaza, pero la UI engaña.

**Nota:** No existe `can_delete_products` en el schema — la eliminación debería ser owner-only (`canDelete = isOwner`).

---

## A2 — Order detail: canRefund y canAddPayment solo dependen del estado

**Archivos afectados:**
- `features/sales/components/order-detail/order-detail-actions-card.tsx:35`
- `features/sales/components/order-detail/order-detail-payments-list.tsx:34`

**Gate de página:** `can_create_orders || can_update_orders`

**Problema:** `canRefund` y `canAddPayment` son calculados solo en base al estado de la orden (no terminal, no cancelada, etc), sin verificar permisos del usuario.

```tsx
// order-detail-actions-card.tsx
const canRefund = lifecycleStatus !== "CANCELLED" && refundableAmount > 0;
// ← debería ser: && (isOwner || permissions.can_process_refunds)

// order-detail-payments-list.tsx
const canAddPayment = !isTerminal && !isPaid && (multiplePaymentsEnabled || ...);
// ← debería ser: && (isOwner || permissions.can_update_orders)
```

**Impacto:** Un empleado con `can_create_orders` (sin `can_process_refunds`) ve el botón de reembolso. Un empleado sin `can_update_orders` ve el botón de agregar pago. Las server actions deberían rechazar, pero la UI expone las acciones.

**Fix:** Pasar `isOwner`, `canProcessRefunds`, `canUpdateOrders` desde la página RSC → `OrderDetailContent` → componentes internos. La página ya obtiene `accessContext`.

---

## M1 — Expiry: isOwnerOrAdmin ignora can_approve_batch_adjustments

**Archivo afectado:** `app/[locale]/(private)/stores/[subdomain]/operations/expiry/page.tsx`

```tsx
// Línea ~45:
const isOwnerOrAdmin = accessContext.isOwner  // ← incompleto
```

**Problema:** El schema tiene el permiso `can_approve_batch_adjustments`. Pero la variable `isOwnerOrAdmin` solo es `true` para el owner. Un empleado con `can_manage_stock` puede acceder a la página (el gate lo permite), pero no puede aprobar ajustes de lote ni resolver holds porque `isOwnerOrAdmin === false`.

**Fix:**
```tsx
const isOwnerOrAdmin = accessContext.isOwner || accessContext.permissions.can_approve_batch_adjustments
```

**Impacto:** Empleados con `can_approve_batch_adjustments` ven los controles pero reciben error o no pueden usarlos. La UX es incoherente con el permiso otorgado.

---

## M2 — Employees: botones Edit/Remove visibles para empleados MANAGER a no-owners

**Archivos afectados:**
- `features/employees/components/employee-row-actions.tsx`
- `features/employees/components/employee-card-row.tsx`

**Problema:** `EmployeeRowActions` muestra siempre los botones Editar y Eliminar. Un empleado con `can_manage_employees` (no owner) llega a la página y ve esos botones en filas de empleados con rol `MANAGER`. Las server actions (`editEmployeeAction`, `removeEmployeeAction`) rechazan correctamente con `errors.employees.unauthorized`, pero la UI es engañosa.

**Fix:** Pasar `isOwner` desde la página → `EmployeesPageContent` → `EmployeesTable` → `EmployeeCardRow` → `EmployeeRowActions`. En `EmployeeRowActions`:
```tsx
const canActOnThisEmployee = isOwner || employee.role !== 'MANAGER'
// ocultar Edit/Remove cuando !canActOnThisEmployee
```

**Nota de seguridad:** Las server actions sí tienen guard correcto; este es un bug de UX, no de seguridad.

---

## Áreas correctas ✅

### Settings (`/settings/*`)
- `general/page.tsx` — `can_manage_store || isOwner` ✅
- `alerts/page.tsx` — `can_manage_store || isOwner` ✅
- `appearance/page.tsx` — `can_manage_store || isOwner` ✅
- `payments/page.tsx` — `can_manage_store || isOwner` ✅
- `pos/page.tsx` — `can_manage_store || isOwner` ✅
- `legal/page.tsx` — `requireStoreAccess(..., 'can_manage_store')` ✅
- `danger/page.tsx` — `isOwner` (owner-only) ✅

### Navegación
- `store-top-nav.tsx`, `store-side-nav.tsx`, `store-admin-sidebar.tsx` — filtran tabs según permisos ✅
- `employee-store-home.tsx` — filtra accesos según permisos ✅

### Branches (`/operations/branches`)
- Gate: `can_manage_branches || isOwner` ✅
- Acciones (edit, delete, setMain, transferStock) — todas requieren `can_manage_branches` en la server action ✅
- No hay acciones owner-exclusive en branches (setMain y delete son para cualquier `can_manage_branches`) ✅

### Employees (`/operations/employees`)
- Gate: `can_manage_employees || isOwner` ✅
- `removeEmployeeAction` — guarda server-side contra editar/remover MANAGERs por no-owners ✅
- `editEmployeeAction` — igual ✅
- Problema UI documentado en M2, pero no hay brecha de seguridad ✅

### Orders list (`/orders`)
- Correctamente gateado ✅

### Order detail (`/orders/[orderId]`)
- Gate: `can_create_orders || can_update_orders` ✅
- Problema UI en botones de refund/addPayment documentado en A2 ✅

---

## Fix branches sugeridos

| Hallazgo | Branch sugerida | Complejidad |
|----------|-----------------|-------------|
| A1 + A2  | `fix/product-order-permission-props` | Baja — solo pasar props desde RSC |
| M1       | `fix/expiry-approve-permission` | Mínima — 1 línea |
| M2       | `fix/employee-manager-ui-guard` | Baja — pasar prop `isOwner` por árbol |

**Recomendación:** A1 + A2 son prioritarios porque exponen botones de write a empleados que no deberían tenerlos. M1 es bug funcional (permiso concedido pero bloqueado en UI). M2 es cosmético con guards en server.
