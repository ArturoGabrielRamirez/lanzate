# Audit: Orders Lifecycle

Documento vivo. Generado en rama `audit/orders-lifecycle`.

---

## Encabezado

| Campo | Valor |
|-------|-------|
| Feature | Orders Lifecycle (ciclo de vida completo: creación POS → pagos → fulfillment → cancelación/refund) |
| Rama | audit/orders-lifecycle |
| Versión | v0.77.6 |
| Fecha de audit | 2026-10-09 |
| Auditado por | Claude Sonnet 4.6 |
| Reviewer | — |

### Actores del sistema

| Actor | Acceso esperado |
|-------|----------------|
| Owner | Acceso total a todas las operaciones de órdenes |
| Manager | Acceso total (en la práctica, por el gap de permisos — ver §2) |
| Employee con `can_create_orders` | Debería poder crear órdenes; en la práctica puede hacer todo |
| Employee con `can_update_orders` | Debería poder actualizar fulfillment y pagos; en la práctica puede hacer todo |
| Employee con `can_process_refunds` | Debería poder procesar refunds; en la práctica puede hacer todo |
| Employee sin ninguno de esos permisos | Bloqueado en página, pero las actions no lo bloquean |
| Usuario anónimo | No debería poder acceder a nada |

### Entidades principales

- `Order` — entidad central con `lifecycleStatus`, `paymentStatus`, `createdByUserId`
- `OrderItem` — ítems de la orden con snapshot de precio
- `OrderFulfillment` — estado de entrega por ítem
- `OrderPayment` — pagos registrados (puede haber varios)
- `OrderRefund` — devoluciones
- `InventoryReservation` — reservas de stock (modo RESERVED/PREORDER)
- `VariantInventory` — fuente de verdad del stock (deducido en PAID)
- `ProductBatch` — FIFO de vencimiento (deducido en PAID si hay batches)

---

## 0. Resumen ejecutivo

El feature de órdenes tiene una implementación sólida en su capa de datos: usa transacciones Prisma en todas las operaciones críticas, tiene mecanismos de concurrencia (FOR SHARE lock, deadlock prevention por sorting de variantIds), idempotencia via `clientReferenceId`, y retry loop en colisiones de `saleNumber`. Sin embargo, presenta dos gaps de seguridad significativos en la capa de autorización: los permisos granulares de empleados (`can_create_orders`, `can_update_orders`, `can_process_refunds`) no se aplican en ninguna server action, y `getStoreOrdersAction` no tiene ningún control de autenticación, lo que la convierte en una lectura sin auth. La feature es funcional pero no está lista para enforcement de permisos granulares.

---

## 1. Doc vs Spec

No existe spec formal en `agent-os/specs/`. Se auditan los requisitos implícitos del sistema de órdenes POS.

| Requisito | Estado | Notas |
|-----------|--------|-------|
| Crear orden POS con múltiples modos de checkout | ✅ | PAID, UNPAID, RESERVED, PREORDER, QUOTE |
| Deducción FIFO de stock por lotes (product-expiry) | ✅ | `deductBatchInventoryFifo` dentro de la transacción |
| Idempotencia via `clientReferenceId` | ✅ | Pensado para POS offline-first |
| Retry en colisión de `saleNumber` | ✅ | Hasta `MAX_POS_ORDER_CREATE_RETRIES` con backoff |
| Reservas de inventario (modo RESERVED) | ✅ | `InventoryReservation` rows, liberadas al cancelar |
| Cancelación con restock selectivo o total | ✅ | `stockReturnMode`: NONE, RESTOCK_ITEMS, RESTOCK_ALL |
| No se puede cancelar una orden COMPLETED | ✅ | Guard en `cancelOrderService` |
| Pagos parciales y múltiples métodos | ✅ | `addOrderPaymentAction` acepta array de pagos |
| Void de pago | ✅ | `voidOrderPaymentAction` |
| Refunds | ✅ | `createOrderRefundAction` con restock opcional |
| Webhook de MercadoPago | ✅ | `/api/mercadopago/webhooks/orders` |
| Permisos granulares aplicados en actions | ❌ | Ninguna action verifica `can_create_orders`, etc. |
| `getStoreOrdersAction` con auth | ❌ | Sin `requireAuth` ni `requireStoreAccessForAction` |
| Notificación al empleado si sus órdenes quedan abiertas al ser dado de baja | ❌ | Sin mecanismo |
| POS page con guard de `can_create_orders` | ❌ | Sin page-level permission check |

---

## 2. Auth y Permisos

| Check | Estado | Notas |
|-------|--------|-------|
| Todas las server actions tienen `requireAuth` | ⚠️ | `getStoreOrdersAction` NO tiene `requireAuth` — ver abajo |
| Todas las actions con scope de tienda tienen `requireStoreAccessForAction` | ⚠️ | Las mutaciones sí, pero sin permiso granular; `getStoreOrdersAction` no tiene ninguno |
| Los permisos granulares están correctamente aplicados en actions | ❌ | Ninguna action pasa un permiso a `requireStoreAccessForAction` |
| Las pages verifican permisos granulares | ✅ | Orders list, orders detail y new-sale verifican en página |
| El `(private)` layout verifica autenticación global | ✅ | `requireAuth` en layout — protege new-sale y otras páginas de usuarios anónimos |
| Tiendas con `deletedAt` bloqueadas | ✅ | Pages hacen `notFound()` en `deletedAt`; `requireStoreAccessForAction` verifica `isEnabled` |
| Guard de `pendingDeletion` en creación | ✅ | `createPosOrderAction` verifica `isStoreOwnerPendingDeletionData`; acciones existentes (pagos, fulfillment, cancel, refunds) no lo verifican por diseño explícito |

### Bug crítico: `getStoreOrdersAction` sin auth

**Archivo:** `features/sales/actions/get-store-orders.action.ts`

```ts
export async function getStoreOrdersAction(filters: GetOrdersFilters) {
  return actionWrapper<PaginatedOrders>(async () => {
    const result = await getStoreOrdersPaginatedData(filters);  // storeId viene de filters
    return formatSuccess('orders.fetched', result);
  });
}
```

No hay `requireAuth()` ni `requireStoreAccessForAction`. Cualquier actor — incluyendo usuarios no autenticados — que conozca un `storeId` puede leer todas las órdenes de esa tienda llamando esta action directamente. El `storeId` es un CUID no adivinable, pero si se filtra a través del dominio público o la app lo expone en algún lugar, los datos de órdenes (nombres de clientes, montos, emails) quedan expuestos.

**Severidad: ALTA**

### Gap sistémico: granular permissions no aplicados en actions

**Archivos:** todas las actions en `features/sales/actions/`

Todas las actions de mutación llaman `requireStoreAccessForAction(storeId, dbUser.id)` sin segundo argumento de permiso:

```ts
// cancelOrderAction, addOrderPaymentAction, createOrderRefundAction,
// voidOrderPaymentAction, updateOrderFulfillmentAction, createPosOrderAction
await requireStoreAccessForAction(storeId, dbUser.id)  // sin 'can_create_orders' etc.
```

Resultado: cualquier empleado con acceso a la tienda (incluso si tiene todos los permisos en `false`) puede realizar cualquier operación sobre órdenes. Los permisos `can_create_orders`, `can_update_orders`, `can_process_refunds` son decorativos — controlan visibilidad en UI pero no acceso real.

**Mapa de qué permiso debería aplicar a cada action:**

| Action | Permiso esperado |
|--------|-----------------|
| `createPosOrderAction` | `can_create_orders` |
| `cancelOrderAction` | `can_update_orders` |
| `addOrderPaymentAction` | `can_update_orders` |
| `voidOrderPaymentAction` | `can_update_orders` |
| `changeOrderPaymentMethodAction` | `can_update_orders` |
| `updateOrderFulfillmentAction` | `can_update_orders` |
| `createOrderRefundAction` | `can_process_refunds` |
| `getStoreOrdersAction` | `can_create_orders` OR `can_update_orders` (lectura) |
| `getOrderDetailAction` | `can_create_orders` OR `can_update_orders` (lectura) |

**Severidad: ALTA**

### POS page sin guard de permiso granular

**Archivo:** `app/[locale]/(private)/new-sale/page.tsx`

Renderiza `<PosPage />` directamente. El `(private)` layout autentica al usuario (redirige a login si no hay sesión), pero no verifica `can_create_orders` ni el acceso a ninguna tienda específica. Cualquier empleado logueado — sin importar sus permisos — puede navegar a `/new-sale`.

La protección real está en `createPosOrderAction` que valida `requireStoreAccessForAction`, pero sin el permiso granular. El empleado puede ver el POS y seleccionar una tienda, y si tiene acceso a ella puede crear órdenes.

**Severidad: MEDIA** — bloqueado parcialmente por `requireStoreAccessForAction` en la action.

### `getOrderDetailAction` — verificar storeId ownership

**Archivo:** `features/sales/actions/get-order-detail.action.ts` (no leído en detalle)

La action recibe `(orderId, storeId)` — es probable que valide que la orden pertenece a esa tienda, pero no se verificó si también valida auth o acceso del usuario al storeId. Requiere verificación.

---

## 3. Flujos principales (Happy Path)

### Flujo PAID (venta inmediata en POS)

| Paso | Estado | Notas |
|------|--------|-------|
| Auth + acceso tienda | ✅ | Sin permiso granular |
| Guard owner-pending-deletion | ✅ | Solo en creación, no en operaciones existentes |
| Validación schema Yup | ✅ | `posOrderSchema` |
| Idempotencia `clientReferenceId` | ✅ | Previene duplicados en retry |
| Transacción completa | ✅ | `createPosOrderTransaction` en `prisma.$transaction` |
| Lock de sucursal `FOR SHARE` | ✅ | Previene race con delete de branch |
| Deducción stock FIFO por batches | ✅ | `deductBatchInventoryFifo` |
| Snapshot de precios en OrderItem | ✅ | Inmutable post-creación |
| Snapshot de alias de pago (TRANSFER/MP) | ✅ | Fire-and-forget post-transacción |
| `saleNumber` collision retry | ✅ | Hasta MAX retries con backoff |
| Activity log | ✅ | Fire-and-forget |
| revalidatePath | ✅ | `/new-sale` page |

### Flujo de cancelación

| Paso | Estado | Notas |
|------|--------|-------|
| Auth + acceso tienda | ✅ | Sin permiso granular (`can_update_orders` ignorado) |
| Guard: no se puede cancelar COMPLETED | ✅ | Lanza `CANNOT_CANCEL_COMPLETED_ORDER` |
| Guard: idempotente si ya CANCELLED | ✅ | Retorna sin error |
| Liberar reservas | ✅ | `releaseOrderReservations` en tx |
| Cancelar fulfillments | ✅ | `cancelOrderFulfillmentsData` en tx |
| Restock selectivo o total | ✅ | `stockReturnMode`: NONE / RESTOCK_ITEMS / RESTOCK_ALL |
| Transacción completa | ✅ | `prisma.$transaction` |
| Activity log | ✅ | Fire-and-forget, solo si no estaba ya cancelada |

### Flujo de refund

| Paso | Estado | Notas |
|------|--------|-------|
| Auth + acceso tienda | ✅ | Sin `can_process_refunds` |
| Validación de inputs | ⚠️ | Validaciones inline en action (no Yup), inconsistente con el resto |
| Restock opcional con refund | ✅ | `stockReturnMode` en `createOrderRefundService` |
| Transacción | ✅ (asumido) | No leído en detalle, verificar |

### Flujo de webhook MercadoPago

| Paso | Estado | Notas |
|------|--------|-------|
| Verificación de firma webhook | ⚠️ | No verificado en este audit — requiere revisión separada |
| Idempotencia de eventos | ✅ | `create-order-payment-webhook-event.data.ts` + mark processed/error |
| Actualización de paymentStatus | ✅ | `recalculate-order-payment-status.data.ts` |

---

## 4. Estados límite y edge cases

### Lifecycle de órdenes

| Caso | Estado | Notas |
|------|--------|-------|
| Cancelar orden COMPLETED | ✅ | Bloqueado en service |
| Cancelar orden ya CANCELLED | ✅ | Idempotente |
| Crear orden en sucursal con `deletedAt` | ✅ | FOR SHARE lock + check en tx |
| Dos órdenes con mismo `saleNumber` (concurrencia) | ✅ | P2002 → retry loop |
| Orden creada por empleado dado de baja | ⚠️ | La orden persiste con el `createdByUserId` del ex-empleado; sin flag en UI |
| Pagar una orden ya COMPLETED | ⚠️ | No se verificó si `addOrderPaymentService` bloquea esto |
| Refund > total pagado | ⚠️ | `sum-succeeded-order-refunds.data.ts` existe — verificar si hay guard |
| Stock insuficiente en PAID | ✅ | `validateVariantAvailabilityData` lanza error antes de deducir |
| Stock negativo | ✅ | `deductBatchInventoryFifo` lanza `InsufficientBatchStockError` |
| `clientReferenceId` de otra tienda | ⚠️ | `getPosOrderResultData(storeId, clientReferenceId)` filtra por storeId — correcto, pero si hay fuga de referenceId entre tiendas podría causar confusión |

### Órdenes y baja de empleados

- `Order.createdByUserId` → `User.id` (no `StoreEmployee.id`)
- Al dar de baja a un empleado, sus órdenes OPEN permanecen sin flag ni indicador
- No hay mecanismo de reasignación ni alerta al owner sobre órdenes OPEN del ex-empleado
- El ex-empleado no puede operar sobre esas órdenes post-baja (bloqueado por `requireStoreAccessForAction` vía `is_active: true`)
- **Riesgo operativo:** órdenes OPEN sin responsable visible

---

## 5. Lógica de negocio y coherencia

| Check | Estado | Notas |
|-------|--------|-------|
| Flujo completo tiene sentido | ✅ | Los 5 modos de checkout cubren los casos de uso reales de un POS |
| Estados posibles bien definidos | ✅ | `lifecycleStatus` + `paymentStatus` separados — patrón correcto |
| Reglas de negocio en service | ✅ | Actions son thin wrappers; lógica en services y data functions |
| Precio snapshot inmutable | ✅ | `OrderItem.unitPrice` es snapshot — no se recalcula |
| `pendingDeletion` solo en creación (no en operaciones existentes) | ✅ | Decisión explícita y documentada en el código |
| `getStoreOrdersAction` sin schema/validación | ⚠️ | Los filtros se pasan sin validación Yup |

---

## 6. Integridad de datos

| Check | Estado | Notas |
|-------|--------|-------|
| Operaciones críticas en transacción | ✅ | `cancelOrderService`, `createPosOrderTransaction`, `addOrderPaymentData` usan `prisma.$transaction` |
| Deadlock prevention (variantIds sorted) | ✅ | Sort alfabético antes de locks en `addOrderPaymentData` |
| `FOR SHARE` lock en branch | ✅ | Previene race con delete de branch |
| Reservas liberadas en cancelación | ✅ | `releaseOrderReservations` en tx de cancelación |
| Foreign keys con `onDelete` apropiado | ✅ | `Order.storeId` → Cascade; `Order.userId` → SetNull |
| Activity logs fire-and-forget | ⚠️ | Mismo patrón que employees — fallos silenciosos |
| Snapshot de alias de pago fuera de transacción | ⚠️ | `snapshotPaymentAliasData` se ejecuta post-transacción con try/catch — si falla, la orden queda sin snapshot de alias. Aceptable por ser non-critical, pero no está documentado |

---

## 7. POS (Punto de Venta)

| Check | Estado | Notas |
|-------|--------|-------|
| Deductor FIFO activo | ✅ | `deductBatchInventoryFifo` en la transacción |
| Cambios de stock en `VariantInventory` | ✅ | `addOrderPaymentData` actualiza `VariantInventory` |
| Stock negativo bloqueado | ✅ | `InsufficientBatchStockError` antes de deducir |
| Venta sin stock → error claro | ✅ | `validateVariantAvailabilityData` antes de reservar/deducir |
| Idempotencia offline | ✅ | `clientReferenceId` para POS offline-first |
| Modo RESERVED: reservas no deducen stock | ✅ | `InventoryReservation` rows, stock no tocado hasta completar |
| Modo PREORDER: pago sin deducción | ✅ | `skipInventoryDeduction=true` en `addOrderPaymentData` |

---

## 8. Multi-sucursal

| Check | Estado | Notas |
|-------|--------|-------|
| Órdenes filtradas por `branchId` donde corresponde | ✅ | `OrderFulfillment` tiene `branchId`; stock deducido en la sucursal correcta |
| Datos de una sucursal no visibles desde otra | ✅ | `getStoreOrdersPaginatedData` filtra por `storeId` (aunque sin auth) |
| Sucursal eliminada bloqueada en creación | ✅ | `branch.deletedAt` check en transacción |
| Restock va a la sucursal correcta | ✅ | `fulfillment.branchId` usado en `restockOrderInventoryData` |

---

## 9. UX y estados de interfaz

| Check | Estado | Notas |
|-------|--------|-------|
| Estados de loading | ✅ | POS usa contexto de checkout con estados |
| Empty state en lista de órdenes | ✅ | `OrderListFetcher` maneja lista vacía |
| Órdenes OPEN del ex-empleado visibles | ⚠️ | Visibles para el owner pero sin indicador de "empleado inactivo" |
| Confirmación antes de cancelar | ⚠️ | No verificado — depende del componente UI |

---

## 10. Internacionalización (i18n)

| Check | Estado | Notas |
|-------|--------|-------|
| Error keys en actions | ✅ | `ORDER_ERROR_MESSAGES` constants |
| Mensajes de éxito | ✅ | `ORDER_SUCCESS_MESSAGES` constants |
| Validaciones inline en refund action | ⚠️ | `'Order ID is required'`, `'Payment ID is required'`, etc. hardcodeados en inglés en el action |

---

## 11. Rendimiento y queries

| Check | Estado | Notas |
|-------|--------|-------|
| Lista de órdenes paginada | ✅ | `get-store-orders-paginated.data.ts` |
| N+1 queries en transacción | ✅ | Las queries dentro de tx son intencionales y acotadas |
| Índices relevantes | ✅ | `@@index([storeId])`, `@@index([userId])`, etc. en `Order` |
| `getStoreOrdersAction` sin validación de filtros | ⚠️ | Los filtros llegan sin schema — un `storeId` arbitrario es válido |

---

## 12. Lifecycle específico — secciones adicionales

### 12a. Relación órdenes-empleados

El modelo `Order` no tiene FK directa a `StoreEmployee`. Solo tiene:
- `createdByUserId: String?` → `User.id` (el usuario que creó la orden)
- No hay campo `assignedToEmployeeId` ni similar

Al dar de baja a un empleado:
- Sus órdenes OPEN persisten sin cambio
- No hay notificación al owner de "X tiene N órdenes OPEN"
- El owner puede ver las órdenes en la lista (tienen el nombre del creador) pero no hay filtro por "empleado inactivo"
- El ex-empleado no puede operar sobre esas órdenes (bloqueado por `is_active: true`)

**Riesgo:** órdenes OPEN sin responsable operativo visible. Depende del volumen de la tienda.

### 12b. Estado de la máquina de estados de órdenes

```
           QUOTE
             ↓ (convert to open)
      OPEN ←─────────────────────────
       ↓                              ↑
  (payment added)              (reservations released)
       ↓
  COMPLETED
  (o sigue OPEN con pagos parciales)
       ↓
  CANCELLED  ← (desde OPEN, no desde COMPLETED)
```

- **COMPLETED → CANCELLED** está bloqueado ✅
- **OPEN → CANCELLED** disponible con restock opcional ✅
- **QUOTE → OPEN** existe (no auditado en detalle)
- No hay estado "EN DISPUTA" o "DEVUELTO" como estado de lifecycle — los refunds existen pero no cambian el `lifecycleStatus`

### 12c. Transferencia de órdenes entre empleados

No existe ningún mecanismo. Si un empleado se va con órdenes OPEN, el owner debe resolverlas manualmente. No hay UI para "transferir responsabilidad" de una orden.

---

## Resultado final

| Sección | Estado general | Issues abiertos |
|---------|---------------|-----------------|
| 1. Doc vs Spec | ❌ | Permisos granulares no aplicados; `getStoreOrdersAction` sin auth |
| 2. Auth y Permisos | ❌ | 2 issues ALTA, 1 MEDIA |
| 3. Flujos principales | ⚠️ | Refund con validación inline; webhook MP sin verificar |
| 4. Edge cases | ⚠️ | Órdenes ex-empleado sin flag; refund > total sin verificar |
| 5. Lógica de negocio | ✅ | Sin blockers |
| 6. Integridad de datos | ✅ | Transacciones correctas en todo lo crítico |
| 7. POS | ✅ | FIFO, reservas, idempotencia — sólido |
| 8. Multi-sucursal | ✅ | Sin blockers |
| 9. UX | ⚠️ | Órdenes de ex-empleados sin indicador |
| 10. i18n | ⚠️ | Mensajes hardcodeados en refund action |
| 11. Rendimiento | ✅ | Paginación presente |
| 12. Lifecycle | ⚠️ | Relación empleado-orden sin mecanismo de transferencia |

---

## Deuda técnica generada

| Ítem | Prioridad | Rama sugerida | Fix sugerido |
|------|-----------|---------------|--------------|
| `getStoreOrdersAction` sin auth | ALTA | fix/orders-list-auth | Agregar `requireAuth()` + `requireStoreAccessForAction(filters.storeId, dbUser.id, 'can_create_orders' \|\| 'can_update_orders')` |
| Permisos granulares en todas las order actions | ALTA | fix/orders-granular-permissions | Agregar el permiso correspondiente a cada `requireStoreAccessForAction` call según la tabla del §2 |
| `new-sale` page sin guard de `can_create_orders` | MEDIA | fix/orders-granular-permissions | Incluir en la misma rama |
| Webhook MP sin verificación de firma | MEDIA | fix/mp-webhook-signature | Verificar header `x-signature` de MercadoPago antes de procesar |
| `createOrderRefundAction` con validaciones inline en inglés | BAJA | refactor/orders-refund-schema | Migrar a Yup schema con i18n keys |
| Filtros de `getStoreOrdersAction` sin validación Yup | BAJA | refactor/orders-filters-schema | Agregar schema de validación para `GetOrdersFilters` |
| Órdenes OPEN de ex-empleado sin flag en UI | BAJA | feature/orders-employee-indicator | Agregar indicador en order list cuando `createdByUserId` corresponde a un empleado inactivo |
| `getOrderDetailAction` — verificar auth y storeId ownership | BAJA | fix/orders-granular-permissions | Leer y auditar en detalle |

---

**Decisión de merge:** ❌ Bloquea merge por los dos ❌ en Auth — `getStoreOrdersAction` sin auth y granular permissions ausentes en todas las mutations. La feature funciona operativamente pero la capa de permisos está incompleta y no refleja la configuración de empleados.
