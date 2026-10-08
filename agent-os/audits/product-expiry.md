# Feature Audit — product-expiry

| Campo | Valor |
|-------|-------|
| Feature | product-expiry (batches, ajustes, tracking) |
| Ramas | feature/product-expiry (v0.53.0) + feature/product-expiry-polish (v0.66.0) + fix/product-expiry-debt (actual) |
| Versión auditada | post v0.66.0 / fix/product-expiry-debt |
| Fecha de audit | 2026-10-04 |
| Auditado por | ArturoGabrielRamirez + Claude |

### Actores del sistema

| Actor | Acceso esperado |
|-------|----------------|
| Owner | Todo — crear lotes, reportar, aprobar ajustes, resolver holds, habilitar/deshabilitar tracking |
| Manager | Ver batches, crear lotes, reportar — NO puede aprobar ni resolver holds |
| Employee con `can_manage_stock` | Ver batches, crear lotes, reportar — NO puede aprobar |
| Employee sin `can_manage_stock` | Sin acceso a la página ni a ninguna action de write |
| Usuario sin relación con la tienda | Sin acceso |

### Entidades principales
`ProductBatch`, `BatchAdjustment`, `VariantInventory`, `Product` (campo `tracksExpiry`), `StoreAlertSettings`

---

## 1. Auth y Permisos

| Check | Estado | Notas |
|-------|--------|-------|
| Todas las actions tienen `requireAuth` | ✅ | Todas las 9 actions |
| Actions con scope de tienda tienen gate de acceso | ⚠️ | Usan patrón viejo (`getStoreAccessContextData` + checks manuales) en lugar de `requireStoreAccessForAction` |
| La página `/operations/expiry` tiene guard de permiso | ✅ | `can_manage_stock` con `StoreAccessDenied` |
| `create-batch` chequea `can_manage_stock` | ✅ | En la action directamente |
| `report-batch-for-review` chequea `can_manage_stock` | ✅ | El check está en el servicio, no en la action — funciona pero es inconsistente con el patrón |
| `approve-batch-adjustment` solo para owner | ✅ | `isOwnerOrAdmin = accessContext.isOwner` — solo owner puede aprobar |
| `resolve-batch-hold` solo para owner | ✅ | Idem |
| `handle-enable/disable-expiry-tracking` chequea `can_manage_stock` | ✅ | |
| `handle-update-expiry-alert-days` chequea `can_manage_stock` | ✅ | |
| `get-batches-by-store` sin permiso mínimo | ⚠️ | Cualquier miembro de la tienda puede ver batches vía action directa, aunque la página los bloquea. Probablemente intencional |
| Tiendas con `deletedAt` bloqueadas | ❌ | **Ninguna action de write verifica `deletedAt`**. Un employee de una tienda cerrada puede seguir creando lotes y reportando ajustes |
| Tiendas con `isEnabled = false` bloqueadas | ❌ | Idem — el patrón viejo no chequea `isEnabled` |
| storeId filter previene IDOR en servicios | ✅ | Todos los servicios incluyen `storeId` en el where |
| Variable `isOwnerOrAdmin` es correctamente semántica | ⚠️ | El nombre implica "owner o manager" pero solo es `isOwner`. No es un bug pero confunde al leer |

---

## 2. Flujos principales

| Flujo | Estado | Notas |
|-------|--------|-------|
| Crear lote → VariantInventory sync | ✅ | Dentro de transacción |
| Reportar lote → BatchAdjustment PENDING | ✅ | Previene duplicados con `findFirst({ status: PENDING })` |
| Aprobar PERDIDA_TOTAL → quantity = 0 + sync | ✅ | Transacción |
| Aprobar RECLAMO_PROVEEDOR → holdStatus = PENDING_CREDIT | ✅ | Transacción |
| Aprobar RENOVADO → cierra original + crea nuevo batch | ✅ | Transacción. Hereda variantId del original |
| Aprobar CARGA_ERRONEA → quantity = 0, sin impacto financiero | ✅ | Transacción |
| Resolver hold (RECLAMO crédito parcial) → reduce quantity + sync | ✅ | Transacción |
| Re-aprobar un ajuste ya APPROVED | ✅ | `BATCH_ALREADY_APPROVED` error |
| Habilitar tracking | ✅ | |
| Deshabilitar tracking con batches activos | ✅ | Guard en UI con `activeBatchCount > 0` |

---

## 3. Estados límite y edge cases

| Caso | Estado | Notas |
|------|--------|-------|
| Batch ID inválido → error claro | ✅ | `BATCH_NOT_FOUND` en todos los servicios |
| Ajuste ID inválido → error claro | ✅ | `ADJUSTMENT_NOT_FOUND` |
| Batch con quantity = 0 → POS lo salta | ✅ | FIFO filter: `quantity: { gt: 0 }` |
| Crear batch con `variantId = null` | ⚠️ | **El schema lo permite (`optional().nullable()`) y el servicio salta el VariantInventory sync en ese caso. Si se crea sin variantId, el stock no se actualiza. El bug histórico fue esto — nuestra migración fija los existentes pero nuevos podrían aparecer si el form no fuerza variantId** |
| Crear batch para producto sin `tracksExpiry = true` | ⚠️ | **No hay validación en schema ni servicio**. Técnicamente se puede crear un batch para un producto sin tracking activo |
| Producto o branch eliminado | ✅ | `createBatchService` valida existencia de ambos con `where: { deletedAt: null }` para branch |
| Reportar el mismo batch dos veces | ✅ | `BATCH_ALREADY_REPORTED` |
| RENOVADO con `newExpiryDate = null` | ✅ | Usa `originalBatch.expiryDate` como fallback |
| Resolver hold con `creditedQuantity > batch.quantity` | ⚠️ | No hay validación de upper bound — se podría "acreditar" más de lo que había |
| List vacía de batches | ✅ | `BatchListEmptyState` existe |

---

## 4. Integridad de datos

| Check | Estado | Notas |
|-------|--------|-------|
| Múltiples writes en transacción | ✅ | Todos los flujos de aprobación y resolve-hold usan `$transaction` |
| VariantInventory sync dentro de transacción | ✅ | Siempre parte del mismo `$transaction` |
| Migración `fix_null_variant_id` es idempotente | ✅ | `WHERE variant_id IS NULL` — safe to run twice |
| Race condition en aggregate + upsert de VariantInventory | ⚠️ | **El patrón `aggregate()` → `upsert()` dentro de `$transaction` con READ COMMITTED puede tener race condition si dos transacciones paralelas modifican el mismo `variantId + branchId` simultáneamente. En la práctica es muy raro (dos aprobaciones del mismo producto al mismo tiempo) pero es una debilidad arquitectural real. Fix correcto: `SELECT FOR UPDATE` o row-level advisory lock** |
| `handle-enable/disable-tracking` sin capa de servicio | ⚠️ | Escribe directamente al `prisma` en la action. No es un riesgo inmediato pero rompe el patrón data/service/action |
| Foreign keys con `onDelete` correcto | ✅ | `ProductBatch → Store: Cascade`, `ProductBatch → ProductVariant: SetNull`, `ProductBatch → Branch: Cascade` |
| Decimal → Number serialización cruzando RSC boundary | ✅ | `costAmount.toNumber()` y fechas con `.toISOString()` en todas las actions |

---

## 5. POS (Punto de Venta)

| Check | Estado | Notas |
|-------|--------|-------|
| FIFO deductor salta batches con `variantId = null` | ✅ | `if (!item.variantId) continue` en `pos-order-transaction.service.ts` |
| VariantInventory se actualiza en todos los write paths | ✅ | Crear batch, aprobar (todos los tipos), resolver hold |
| Lotes históricos con `variantId = null` | ✅ | Fixeado con migración `20261004120000` |
| Riesgo residual: nuevos batches sin `variantId` | ⚠️ | Ver edge case de `variantId` opcional en schema arriba |
| Venta POS no puede dejar stock negativo | ✅ | POS valida stock disponible antes de crear orden |

---

## 6. Multi-sucursal

| Check | Estado | Notas |
|-------|--------|-------|
| Batches tienen `branchId` | ✅ | Required en modelo y schema |
| `createBatchService` valida que el branch pertenece a la tienda | ✅ | `where: { id: branchId, storeId }` |
| `getBatchesByStoreService` permite filtrar por `branchId` | ✅ | Filtro opcional en los searchParams |
| Los datos de una sucursal no son visibles desde otra | ✅ | Siempre se filtra por `branchId` o se devuelven todos los de la tienda (que el owner ve todo) |
| VariantInventory es por `variantId + branchId` | ✅ | Unique constraint en la tabla |

---

## 7. UX y estados de interfaz

| Check | Estado | Notas |
|-------|--------|-------|
| Estado de loading | ✅ | Suspense + skeletons en batch-list |
| Employee sin permiso ve `StoreAccessDenied` | ✅ | No redirect, componente en lugar de page |
| Campo Stock deshabilitado cuando producto trackea vencimiento | ✅ | Con tooltip + link "Ir a Vencimientos" |
| Botón "Desactivar tracking" bloqueado con batches activos | ✅ | Guard en UI |
| Empty state cuando no hay batches | ✅ | `BatchListEmptyState` |
| Confirmación antes de aprobar/reportar | ✅ | Dialogs con confirmación |
| Feedback de éxito | ✅ | Toast en todos los flujos |
| `isOwnerOrAdmin` prop confuso en componentes | ⚠️ | El prop se llama `isOwnerOrAdmin` pero solo recibe `isOwner`. Si se agrega rol ADMIN en el futuro, hay que revisar todos los componentes que lo usan |

---

## 8. Internacionalización (i18n)

| Check | Estado | Notas |
|-------|--------|-------|
| Strings en `messages/es.json` | ✅ | Cubierto en v0.66.0 con i18n completo |
| Strings en `messages/en.json` | ✅ | Idem |
| Mensajes de error del servidor son keys de i18n | ✅ | Todas las constantes de `PRODUCT_EXPIRY_ERROR_MESSAGES` son keys i18n |
| Fechas formateadas por locale | ✅ | Usan `formatDate` del locale en componentes |

---

## 9. Rendimiento y queries

| Check | Estado | Notas |
|-------|--------|-------|
| `getProductsWithExpiryTrackingData` sin paginación | ⚠️ | Carga todos los productos con tracking activo. Para tiendas con muchos productos puede ser lento. No es urgente pero a vigilar |
| `getBatchesByStoreService` tiene paginación | ✅ | Parámetro `page` con paginación |
| Índices en campos consultados | ✅ | `@@index([storeId])`, `@@index([productId])`, `@@index([variantId])`, `@@index([branchId])`, `@@index([expiryDate])` |
| Queries en la page de expiry | ✅ | `Promise.all` para paralizar las dos queries principales |
| N+1 en `ExpiryTrackedSection` | ❓ | No auditado — depende de cómo carga los batches por producto |

---

## 10. Deuda técnica generada

| Ítem | Prioridad | Rama sugerida | Notas |
|------|-----------|---------------|-------|
| Actions usan patrón viejo sin check de tienda cerrada/deshabilitada | MEDIA | `fix/product-expiry-auth` o bundlear con próxima rama que toque expiry | Migrar a `requireStoreAccessForAction` — todas las actions de write de expiry |
| `variantId` opcional en `createBatchSchema` — riesgo de resurgir el bug | MEDIA | `fix/product-expiry-debt` (puede ir en esta misma rama) | Hacer required o agregar validación en el servicio que lo derive de la variante por defecto si viene null |
| Crear batch para producto sin `tracksExpiry = true` no está bloqueado | BAJA | Próxima rama expiry | Agregar `Product.tracksExpiry = true` al where en `createBatchService` |
| Race condition teórico en VariantInventory aggregate+upsert | BAJA | Backlog | Bajo en práctica; fix con advisory lock si escala |
| `creditedQuantity > batch.quantity` no validado en resolve-hold | BAJA | Próxima rama expiry | Agregar `max(batch.quantity)` en el schema |
| `isOwnerOrAdmin` semánticamente engañoso (es solo `isOwner`) | BAJA | Próxima rama que toque permisos expiry | Renombrar a `isOwner` en props y services |
| `handle-enable/disable-tracking` sin capa de servicio | BAJA | Refactor futuro | No urgente |
| `getProductsWithExpiryTrackingData` sin paginación | BAJA | Feature larga futura | Solo problema con catálogos muy grandes |

---

## Resultado final

| Sección | Estado general | Issues abiertos |
|---------|---------------|-----------------|
| 1. Auth y Permisos | ⚠️ | ❌ tienda cerrada/deshabilitada no verificada; ⚠️ patrón viejo |
| 2. Flujos principales | ✅ | — |
| 3. Edge cases | ⚠️ | variantId opcional; sin tracksExpiry check; creditedQuantity sin upper bound |
| 4. Integridad de datos | ⚠️ | Race condition teórico; enable/disable sin service layer |
| 5. POS | ⚠️ | Riesgo residual variantId si schema no se endurece |
| 6. Multi-sucursal | ✅ | — |
| 7. UX | ⚠️ | isOwnerOrAdmin misleading |
| 8. i18n | ✅ | — |
| 9. Rendimiento | ⚠️ | getProductsWithExpiryTracking sin paginación |
| 10. Deuda técnica | — | 8 ítems documentados arriba |

**Decisión de merge:** ⚠️ Merge con deuda documentada — el único ❌ real (tienda cerrada) es un riesgo de consistency, no de seguridad crítica (no hay data de otra tienda en juego). Los items MEDIA se atienden en la próxima rama de expiry.
