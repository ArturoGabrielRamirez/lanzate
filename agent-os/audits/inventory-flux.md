# Feature Audit — inventory-flux

| Campo | Valor |
|-------|-------|
| Feature | Inventory Flux (transfer de stock, ajustes de lote, can_approve_batch_adjustments) |
| Rama | feature/fix-inventory-flux (mergeado en dev v0.94.0) |
| Versión | v0.94.0 |
| Fecha de audit | 2026-10-13 |
| Auditado por | Claude Sonnet 4.6 |
| Reviewer | ArturoGabrielRamirez |

### Actores del sistema

| Actor | Acceso esperado |
|-------|----------------|
| Owner | Acceso completo: aprobar ajustes, resolver holds, transferir stock |
| Manager (can_approve_batch_adjustments: true) | Puede aprobar ajustes y resolver holds; llega a la página de vencimientos solo si también tiene can_manage_stock |
| Employee (can_manage_stock: true) | Puede ver expiry page y transferir stock; NO puede aprobar ajustes ni resolver holds |
| Employee (can_approve_batch_adjustments: true, can_manage_stock: false) | Puede ejecutar las actions de aprobación pero la página está bloqueada para ellos — ver ⚠️ §2 |
| Usuario anónimo | Sin acceso |

### Entidades principales

- `ProductBatch`, `BatchAdjustment`, `VariantInventory`, `InventoryMovement`
- `StoreEmployee`, `StoreInvitation` (nuevo campo `can_approve_batch_adjustments`)
- `Branch` (archivado, transfer)

---

## 0. Resumen ejecutivo

Esta rama agrega tres capacidades relacionadas con inventario físico: (1) el nuevo permiso `can_approve_batch_adjustments` que permite delegar la aprobación de ajustes de lote a un empleado sin darle acceso completo de owner; (2) el flujo de transferencia de stock entre sucursales con soporte FIFO para productos con seguimiento de vencimiento; (3) múltiples guards de integridad que cierran hallazgos de docs/ (concurrencia en lotes, archivado de sucursales con ajustes pendientes, MANUAL_ADJUSTMENT movements al descartar stock). La implementación es sólida: transacciones atómicas con `SELECT FOR UPDATE`, guards de IDOR en todos los services, y tests de regresión para los dos checks más críticos. Hay un gap menor en revalidatePath y un edge case de acceso de página que vale documentar.

---

## 1. Doc vs Spec

No existe `agent-os/specs/inventory-flux.md`. Los requisitos implícitos vienen de `docs/inventory-batches-expiry.md`, `docs/inventory-branch-transfer.md` y `docs/inventory-branch-archive.md`.

| Requisito implícito | Estado | Notas |
|---------------------|--------|-------|
| `can_approve_batch_adjustments` en schema Prisma | ✅ | migrations/20261011020927 |
| Primer-layer gate en action (no solo en service) | ✅ | `approveBA` y `resolveBatchHold` pasan `'can_approve_batch_adjustments'` |
| `isOwnerOrAdmin` en service como defensa en profundidad | ✅ | Ambos services verifican antes de operar |
| PERDIDA_TOTAL, RECLAMO_PROVEEDOR, RENOVADO, CARGA_ERRONEA cubiertos | ✅ | Los 4 tipos en `approveBatchAdjustmentService` |
| Archived-branch guard en `approveBatchAdjustmentService` | ✅ | Lanza si `batch.branch?.deletedAt` existe |
| Transfer de stock entre sucursales (sin expiry) | ✅ | `transferInventoryData` con lock + re-check |
| Transfer de stock entre sucursales (con expiry) | ✅ | `transferInventoryWithBatchesData` FIFO |
| InventoryMovement en transferencias | ✅ | `createTransferMovements` (par de filas por transferencia) |
| InventoryMovement al descartar stock de sucursal archivada | ✅ | `discardBranchInventoryData` crea MANUAL_ADJUSTMENT |
| holdStatus limpiado al archivar sucursal con RECLAMO pendiente | ✅ | `discardBranchProductBatchesData` clearea holdStatus |

---

## 2. Auth y Permisos

| Check | Estado | Notas |
|-------|--------|-------|
| `approveBatchAdjustmentAction` tiene `requireAuth` | ✅ | |
| `approveBatchAdjustmentAction` tiene `requireStoreAccessForActionBySubdomain` con `'can_approve_batch_adjustments'` | ✅ | |
| `resolveBatchHoldAction` tiene `requireAuth` + mismo gate | ✅ | |
| `handleEnableExpiryTrackingAction` tiene `requireAuth` + `'can_manage_stock'` | ✅ | |
| `transferInventoryAction` tiene `requireAuth` + `requireStoreAccessForAction` con `'can_manage_stock'` | ✅ | Resuelve storeId desde la variante antes del gate |
| Services re-verifican `isOwnerOrAdmin` (defensa en profundidad) | ✅ | `approve` y `resolveBatchHold` services |
| IDOR: storeId en service para `approveBatchAdjustmentService` | ✅ | `adjustment.batch.storeId !== input.storeId` → throw |
| IDOR: storeId en service para `resolveBatchHoldService` | ✅ | `findUnique({ where: { id, storeId } })` |
| IDOR: variant+branch pertenecen al mismo storeId en `transferInventoryService` | ✅ | Valida variant.storeId, source.storeId y dest.storeId contra mismo storeId |
| Página `/operations/expiry` tiene guard de permiso | ✅ | Verifica `can_manage_stock` |
| Página `/products` tiene guard para "Transferir stock" UI | ✅ | `canManageStock = isOwner \|\| can_manage_stock` pasado como prop |

### Jerarquía de roles

| Check | Estado | Notas |
|-------|--------|-------|
| Owner siempre pasa el gate de `can_approve_batch_adjustments` | ✅ | `requireStoreAccess*` short-circuits en `isOwner` |
| Un employee sin `can_approve_batch_adjustments` es rechazado | ✅ | Confirmado por tests en `batch-approval-first-layer-gate.test.ts` |

### ⚠️ Gap de acceso — empleado con only can_approve_batch_adjustments

`expiry/page.tsx` usa `can_manage_stock` como gate de acceso a la página:
```ts
if (!accessContext.isOwner && !accessContext.permissions.can_manage_stock) {
  return <StoreAccessDenied />;
}
```
Un empleado que solo tenga `can_approve_batch_adjustments: true` pero `can_manage_stock: false` puede **ejecutar** `approveBatchAdjustmentAction` y `resolveBatchHoldAction` (las actions se lo permiten), pero **no puede llegar a la página** que muestra esos botones. En la práctica no es un riesgo de seguridad (el empleado puede ejecutar la action directamente si la invoca), pero sí es un gap de UX. El default de MANAGER tiene ambos permisos activos, así que en uso normal no se manifiesta.

**Recomendación:** agregar OR `can_approve_batch_adjustments` al gate de la página, o documentar explícitamente en branch-plan que el permiso solo es útil junto a `can_manage_stock`.

---

## 3. Flujos principales

| Flujo | Estado | Notas |
|-------|--------|-------|
| Crear BatchAdjustment (empleado con can_manage_stock) | ✅ | No tocado en esta rama — preexistente |
| Aprobar BatchAdjustment — PERDIDA_TOTAL | ✅ | Zeroes batch + sync VariantInventory dentro de tx |
| Aprobar BatchAdjustment — RECLAMO_PROVEEDOR | ✅ | Marca PENDING_CREDIT sin tocar stock |
| Aprobar BatchAdjustment — RENOVADO | ✅ | Cierra lote original, crea lote reemplazo con `-R` suffix, sync VariantInventory |
| Aprobar BatchAdjustment — CARGA_ERRONEA | ✅ | Como PERDIDA_TOTAL pero sin costAmount financiero |
| Resolver hold (PENDING_CREDIT) — crédito total | ✅ | Limpia holdStatus |
| Resolver hold — crédito parcial | ✅ | Descuenta diferencia + sync VariantInventory |
| Transfer de stock — producto sin expiry | ✅ | Atomic con lock en VariantInventory rows y branches |
| Transfer de stock — producto con expiry (FIFO) | ✅ | Mueve ProductBatch oldest-first + resync VariantInventory |
| Habilitar expiry tracking con stock "undeclared" | ✅ | Bloqueado explícitamente en service |

---

## 4. Edge cases

| Caso | Estado | Notas |
|------|--------|-------|
| Aprobar adjustmentId que no existe | ✅ | `ADJUSTMENT_NOT_FOUND` |
| Aprobar adjustment ya APPROVED | ✅ | `BATCH_ALREADY_APPROVED` — immutability check |
| Aprobar adjustment de sucursal archivada | ✅ | `BATCH_BRANCH_ARCHIVED` |
| Resolver hold en batch sin holdStatus PENDING_CREDIT | ✅ | `BATCH_NOT_ON_HOLD` |
| creditedQuantity > batch.quantity | ✅ | `CREDITED_QUANTITY_EXCEEDS_BATCH` |
| Transfer con stock insuficiente | ✅ | Re-checked inside transaction |
| Transfer a la misma sucursal | ✅ | Schema Yup valida `different-branch` |
| Transfer a sucursal archivada | ✅ | `lockAndValidateBranches` re-valida `deletedAt` dentro de tx |
| Concurrencia: dos transfers simultáneos mismo variant | ✅ | `lockVariantInventoryRows` en orden sorted para evitar deadlock |
| Concurrencia: transfer mientras se archiva sucursal | ✅ | `lockAndValidateBranches` dentro de la misma tx |

---

## 5. Lógica de negocio

| Check | Estado | Notas |
|-------|--------|-------|
| Ajuste aprobado es inmutable | ✅ | Bloqueado en service |
| RENOVADO: código de lote lleva sufijo `-R` | ✅ | Convención explícita |
| CARGA_ERRONEA: sin registro financiero (`costAmount: null`) | ✅ | Diferenciado de PERDIDA_TOTAL |
| Transfer con expiry: mantiene batchCode/expiryDate/receivedAt originales | ✅ | `create` los copia en destino |
| InventoryMovement par (source+dest) para cada transferencia | ✅ | `createTransferMovements` crea 2 filas |
| MANUAL_ADJUSTMENT para discards de sucursal | ✅ | Antes no existía ningún movimiento de inventario en descarte |
| FIFO en transferencia con expiry | ✅ | `orderBy: { expiryDate: 'asc' }` |
| Defaults de permisos para MANAGER y EMPLOYEE correctos | ✅ | MANAGER=true, EMPLOYEE=false para `can_approve_batch_adjustments` |

---

## 6. Integridad de datos

| Check | Estado | Notas |
|-------|--------|-------|
| `approveBatchAdjustmentService` usa `$transaction` | ✅ | |
| `SELECT FOR UPDATE` en VariantInventory antes de sync | ✅ | Todos los tipos (PERDIDA_TOTAL, RENOVADO, CARGA_ERRONEA) |
| `resolveBatchHoldService` usa `$transaction` | ✅ | |
| `transferInventoryData` usa `$transaction` | ✅ | Lock branches + lock variant_inventory rows |
| `transferInventoryWithBatchesData` usa `$transaction` | ✅ | Mismo lock pattern |
| `discardBranchInventoryData` crea InventoryMovements antes de delete | ✅ | Audit trail preservado |
| `discardBranchProductBatchesData` zeroes quantity + clearea holdStatus | ✅ | |
| Migración `20261011020927` es backward-compatible (DEFAULT false) | ✅ | |
| Migración de `signup_ip_address` baseline correctamente documentada | ✅ | |

---

## 7. POS

| Check | Estado | Notas |
|-------|--------|-------|
| VariantInventory actualizado en todos los write paths | ✅ | Approve, resolve, transfer, discard — todos resync |
| FIFO de ProductBatch preservado en transfer | ✅ | `transferInventoryWithBatchesData` mantiene el orden |
| Batch con `variantId: null` no procesado en FIFO | ✅ | Corregido via `prisma/migrations/20261013000000_fix_null_variant_id_batches` |
| Venta POS no puede dejar stock negativo | ✅ | Lock + re-check en tx |

---

## 8. Multi-sucursal

| Check | Estado | Notas |
|-------|--------|-------|
| Variant, source y destination branch pertenecen al mismo storeId | ✅ | 3 checks independientes en `transferInventoryService` |
| Sucursal archivada no recibe stock en transfer | ✅ | Re-validado dentro de tx |
| Datos de una sucursal no visibles desde otra | ✅ | Todas las queries filtran branchId |
| InventoryMovement por sucursal (no por tienda) | ✅ | Cada fila lleva `branchId` |

---

## 9. UX y estados de interfaz

No auditado en profundidad (foco en actions/services). Observaciones puntuales:
- El permiso `can_approve_batch_adjustments` tiene label legible en `employee-permissions.constants.ts` ✅
- La UI de transferencia existe en `transfer-stock-dialog.tsx` y está gateada por `canManageStock` ✅

---

## 10. i18n

| Check | Estado | Notas |
|-------|--------|-------|
| Mensajes de éxito/error de batch approval/resolve en constants | ✅ | `PRODUCT_EXPIRY_SUCCESS/ERROR_MESSAGES` |
| Strings de transfer en messages/es.json | ✅ | `inventoryTransferred`, `noStockToTransfer` |
| Label de `can_approve_batch_adjustments` en constants (no en messages JSON) | ✅ | `employee-permissions.constants.ts` |

---

## 11. Rendimiento

| Check | Estado | Notas |
|-------|--------|-------|
| No hay N+1 en services | ✅ | Los loops internos de FIFO son operaciones Prisma, dentro de tx |
| `SELECT FOR UPDATE` puede generar contención bajo alta concurrencia | ⚠️ | Aceptable para el volumen esperado de una tienda pequeña/mediana |

---

## 12. Deuda técnica generada

| Ítem | Prioridad | Estado | Fix aplicado |
|------|-----------|--------|--------------|
| `revalidatePath('/products/inventory')` apuntaba a página inexistente | 🟡 MEDIA | ✅ Resuelto en esta rama | `features/products/actions/transfer-inventory.action.ts` → `/products` |
| Empleado con solo `can_approve_batch_adjustments` no llegaba a `/operations/expiry` | 🟡 MEDIA | ✅ Resuelto en esta rama | `app/.../expiry/page.tsx` — OR `can_approve_batch_adjustments` en gate |
| Batches con `variant_id: null` salteados en FIFO del POS | 🟡 MEDIA | ✅ Resuelto en esta rama | `prisma/migrations/20261013000000_fix_null_variant_id_batches` |
| Sin tests de integración para `transferInventoryAction` / `transferInventoryService` | 🟢 BAJA | Pendiente backlog | test/transfer-inventory — contra DB real |

---

## Resultado final

| Sección | Estado general | Issues abiertos |
|---------|---------------|-----------------|
| 0. Resumen ejecutivo | ✅ | — |
| 1. Doc vs Spec | ✅ | — |
| 2. Auth y Permisos | ✅ | Gate expiry page corregido en esta rama |
| 3. Flujos principales | ✅ | — |
| 4. Edge cases | ✅ | — |
| 5. Lógica de negocio | ✅ | — |
| 6. Integridad de datos | ✅ | — |
| 7. POS | ✅ | variantId=null corregido via migración en esta rama |
| 8. Multi-sucursal | ✅ | — |
| 9. UX | ✅ (parcial) | — |
| 10. i18n | ✅ | — |
| 11. Rendimiento | ⚠️ | Contención de locks — aceptable en escala actual |
| 12. Deuda técnica | 3 ítems | revalidatePath, expiry page gate, null variantId |

**Decisión de merge:** ✅ Listo para mergear — ya está en dev. Los 3 ítems de deuda son mejoras post-merge, ninguno es bloqueante de seguridad ni de integridad de datos.
