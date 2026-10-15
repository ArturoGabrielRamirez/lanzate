# Feature Audit — refund-polish

Documento vivo. Completar al cerrar cada rama antes del merge a dev.

---

## Encabezado

| Campo | Valor |
|-------|-------|
| Feature | Refund Polish — mpPaymentId chain + unified refund dialog + FAILED persistence + analytics deduction |
| Rama | feature/refund-polish + fix/refund-polish-ux (ambas mergeadas a dev) |
| Versión | 0.100.1 |
| Fecha de audit | 2026-10-15 |
| Auditado por | Claude (Sonnet 4.6) |
| Reviewer | ArturoGabrielRamirez |

### Actores del sistema

| Actor | Acceso esperado |
|-------|----------------|
| Owner | Puede procesar reembolsos, accede a todo |
| Manager | Puede procesar reembolsos con `can_process_refunds` |
| Employee con `can_process_refunds` | Puede abrir el diálogo y ejecutar el reembolso |
| Employee sin `can_process_refunds` | Botón deshabilitado en `MpRefundEntry`, form de reembolso manual inaccesible |
| Usuario anónimo | Sin acceso (rutas detrás de auth) |

### Entidades principales

- `Order`, `OrderPayment` (`mpPaymentId`, `provider`)
- `OrderRefund` (`status`, `reason`, `metadata.source`, `metadata.mpRefundId`)
- `VariantInventory` (restock — solo en reembolso manual vía `createOrderRefundService`)
- `MpConnection` (para obtener el accessToken)

---

## 0. Resumen ejecutivo

La rama completó la cadena completa del `mpPaymentId` (desde el QR hasta la fila `OrderPayment`), reemplazó el botón de reembolso fragmentado con un `OrderRefundDialog` unificado, persistió estados FAILED, y dedujo reembolsos del KPI de analytics.

Sin embargo, la prueba real en producción reveló **tres issues activos**:

1. **El formulario MP perdió `reason` e `itemsReturned`** — `MpRefundEntry` solo tiene un botón, sin los campos que sí tiene `ManualRefundForm`. Además, `processMpRefundAction` no acepta esos parámetros y `createMpApiRefundData` hardcodea `reason: 'mp_api_refund'` sin invocar el servicio de restock.
2. **La sección de pagos no refleja el reembolso** — después de un reembolso exitoso, el badge de `paymentStatus` sigue mostrando "PAID". No hay indicador visual de que el reembolso ocurrió.
3. **La tasa `mpFeeRate` muestra 2% (comisión Lanzate)**, no la comisión de MP (~1% para QR). Son fees distintos — el display en el POS muestra la comisión de Lanzate por plan, que es correcto, pero puede generar confusión con la comisión de MP visible en el Portal de Actividades.

La corrección financiera de los montos devueltos es correcta (ver §5).

---

## 1. Doc vs Spec

No existe `agent-os/specs/refund-polish.md`. Los requisitos fueron acordados en conversación.

| Requisito acordado | Estado | Notas |
|-------------------|--------|-------|
| Guardar `mpPaymentId` en `OrderPayment` al pagar con QR | ✅ | Chain completa: action → component → form state → mapper → schema → data layer |
| Botón "Devolver" único que funciona para órdenes COMPLETED | ✅ | `OrderRefundDialog` reemplaza `OrderMpRefundFetcher` |
| Mostrar estado SUCCEEDED/FAILED del reembolso en el diálogo | ✅ | `MpRefundEntry` muestra estado existente |
| Persistir estado FAILED en DB | ✅ | `processMpRefundService` persiste FAILED en catch |
| Detectar MP error 4037 ("already refunded") → SUCCEEDED | ✅ | `isMpAlreadyRefundedError()` cubre código 4037 y mensaje "already" |
| Deducir reembolsos del KPI de revenue en analytics | ✅ | `querySucceededRefundsSum` en `get-analytics-kpis.data.ts` |
| Diálogo MP contextual (razón + restock toggle) | ❌ | `MpRefundEntry` solo tiene botón — perdió `reason` e `itemsReturned` vs `ManualRefundForm` |
| Indicador post-reembolso en la vista de orden | ❌ | `paymentStatus` badge siempre muestra "PAID" tras el reembolso |

**Gaps detectados:**
- `processMpRefundAction` acepta solo `orderId` — no tiene `reason` ni `stockReturnMode` params.
- `createMpApiRefundData` hardcodea `reason: 'mp_api_refund'` y nunca llama al servicio de restock.
- El `OrderDetailPaymentsList` badge (`paymentBadgeVariant(orderPaymentStatus)`) no refleja el estado post-reembolso.

---

## 2. Auth y Permisos

| Check | Estado | Notas |
|-------|--------|-------|
| Todas las server actions tienen `requireAuth` | ✅ | `processMpRefundAction`, `createOrderRefundAction` — verificado |
| Todas las actions con scope de tienda tienen `requireStoreAccessForAction` | ✅ | `processMpRefundAction` verifica `can_process_refunds`; `createOrderRefundAction` también |
| Las pages/layouts tienen `requireStoreAccess` o equivalente | ✅ | Rutas de order detail detrás de auth/store guard |
| Los permisos granulares (`can_process_refunds`) están correctamente aplicados | ✅ | Aplicado en ambas actions de reembolso |
| El nav filtra tabs/links según permisos | N/A | No hay nav nuevo en esta rama |
| Un employee sin el permiso correcto no puede acceder directamente por URL | ✅ | La action server-side valida independientemente de la UI |
| Las actions no asumen que el frontend validó | ✅ | Server-side: `requireAuth` + `requireStoreAccessForAction` + búsqueda del pago |
| Tiendas con `deletedAt` o `isEnabled = false` están bloqueadas | ✅ | `requireStoreAccessForAction` cubre esto |

### Jerarquía de roles
| Check | Estado | Notas |
|-------|--------|-------|
| Un employee no puede modificar a un Manager | N/A | No aplica en esta feature |
| Owner nunca puede ser bloqueado | ✅ | Owner tiene acceso completo por diseño |

---

## 3. Flujos principales (Happy Path)

| Flujo | Estado | Notas |
|-------|--------|-------|
| Cobro con QR en POS → `mpPaymentId` guardado en `OrderPayment` | ✅ | Chain T01–T05 completa |
| Reembolso MP vía API → `OrderRefund(SUCCEEDED)` creado con `mpRefundId` | ✅ | `processMpRefundService` → `createMpApiRefundData('SUCCEEDED')` |
| Reembolso manual (CASH/CARD/etc.) → `OrderRefund(SUCCEEDED)`, stock restituido | ✅ | `ManualRefundForm` → `createOrderRefundAction` con `stockReturnMode` |
| KPI analytics descuenta reembolsos SUCCEEDED del revenue | ✅ | `querySucceededRefundsSum` en periodo actual y anterior |
| Reembolso ya hecho en MP Portal (error 4037) → registra SUCCEEDED, avisa UI | ✅ | `isMpAlreadyRefundedError()` + `createMpApiRefundData('SUCCEEDED')` + throws 'ALREADY_REFUNDED' |
| Error no-4037 en MP API → registra FAILED, muestra email del pagador | ✅ | `createMpApiRefundData('FAILED')` + `getMpPaymentPayerAction` |
| Reembolso MP con reason + restock (como el manual) | ❌ | `MpRefundEntry` no tiene estos campos; `processMpRefundAction` no los acepta |

---

## 4. Estados límite y edge cases

| Caso | Estado | Notas |
|------|--------|-------|
| `mpPaymentId` nulo en pago MP → `processMpRefundService` lanza `NO_MP_PAYMENT` | ✅ | Línea 31 del service |
| Reembolso ya SUCCEEDED en DB → lanza `ALREADY_REFUNDED` sin llamar a MP | ✅ | `findMpApiRefundData` check antes de la llamada |
| Sin conexión MP → lanza `NO_CONNECTION` | ✅ | `getStoreMpConnectionData` check |
| `createMpApiRefundData` falla al persistir FAILED → error original propagado | ✅ | `.catch(() => {})` best-effort, re-throws original error |
| `refundableAmount` llega a 0 después de un reembolso | ✅ | `Math.max(0, paidTotal - refundedTotal)` en fetcher |
| Diálogo de reembolso abierto con `entries = []` | ⚠️ | `mpEntry = entries.find(...)` retorna `undefined` → `ManualRefundForm` con `refundableAmount = 0` — no hay empty state explícito |
| Orden CANCELLED con pagos → refundableEntries filtra solo CAPTURED | ✅ | `filter((p) => p.status === 'CAPTURED')` en `getOrderRefundableEntries` |
| Orden con múltiples pagos MP | ⚠️ | `processMpRefundService` toma el primero con `findCapturedMpOrderPaymentData`; el diálogo usa `entries.find(...)` que también toma el primero — multi-pago MP no está cubierto (caso raro pero posible) |

---

## 5. Lógica de negocio y coherencia

| Check | Estado | Notas |
|-------|--------|-------|
| El flujo completo tiene sentido para el caso de uso principal | ✅ | Reembolso vía API desde el detalle de la orden |
| Los estados de `OrderRefund` cubren los escenarios reales | ⚠️ | SUCCEEDED y FAILED cubiertos; PENDING existe en schema pero nada lo crea — OK por ahora |
| Las reglas de negocio están en el service (no en componente/action) | ✅ | `processMpRefundService` contiene toda la lógica MP |
| El comportamiento es consistente con otros SaaS del rubro | ⚠️ | El formulario MP debería pedir razón e indicar si se repone stock (igual que el manual) |
| Los mensajes de error orientan al usuario | ✅ | FAILED muestra email del pagador + link al Portal MP |

**Análisis de corrección financiera (Issue 4 del usuario):**

> "¿Estamos cobrando el 100% de nuevo al vendedor?"

MP procesa el reembolso **desde la cuenta conectada del vendedor**. El flujo:
1. El comprador pagó `P` (ej: $1000).
2. MP descontó su comisión ~1% → el vendedor recibió `P * (1 - mp_fee)` ≈ $990.
3. Lanzate descontó su comisión `marketplace_fee` (2% FREE / 0% PRO) → el vendedor neto recibió `P * (1 - mp_fee - lanzate_fee)`.
4. Al reembolsar: MP devuelve `P` al comprador **desde el saldo del vendedor** pero **retorna su propia comisión** — el vendedor pierde solo `P * lanzate_fee`.
5. En planes PRO/ENTERPRISE `lanzate_fee = 0` → el vendedor recupera prácticamente todo.

**Conclusión: el flujo es financieramente correcto.** El vendedor no pierde el 100% — solo la comisión de Lanzate (si aplica). Esto es estándar en marketplaces con split-payment.

**Sobre la confusión con la tasa:**
- El `mpFeeRate` que se muestra en el POS (`+2%`) es la **comisión de Lanzate para planes FREE** — correctamente calculada y documentada en `commission.constants.ts`.
- La tasa que el usuario vio como "1%" en el Portal de Actividades de MP es la **comisión de MP sobre pagos QR** (~1%), completamente separada.
- No hay un bug de display: son dos fees distintos. La label en el POS podría ser más clara ("Comisión Lanzate" vs "Fee MP"), pero no es un error de cálculo.

---

## 6. Integridad de datos

| Check | Estado | Notas |
|-------|--------|-------|
| Operaciones con múltiples writes usan transacción Prisma | ⚠️ | `createMpApiRefundData` hace un write solo; `createOrderRefundService` (reembolso manual) usa `$transaction` para el restock — correcto. El flow MP no necesita transacción porque solo tiene un write, pero si se agrega restock en el futuro deberá envolverse. |
| Las migraciones son idempotentes | ✅ | No hay migraciones nuevas en esta rama |
| Foreign keys con `onDelete` definido | ✅ | `OrderRefund` → `OrderPayment` usa Cascade por schema existente |
| No hay registros huérfanos posibles | ✅ | `createMpApiRefundData` siempre vincula `orderId` y `orderPaymentId` |
| Los campos `Decimal` se serializan correctamente | ✅ | `refundableAmount` calculado server-side en fetcher, pasado como `number` |

---

## 7. POS

| Check | Estado | Notas |
|-------|--------|-------|
| El deductor FIFO sigue funcionando | ✅ | No se tocó la lógica POS de venta |
| Los cambios de stock se reflejan en `VariantInventory` | ⚠️ | Reembolso manual: ✅ (via `stockReturnMode` en `createOrderRefundService`). Reembolso MP: ❌ — `createMpApiRefundData` no llama al servicio de restock (ver §1) |
| Una venta POS no puede dejar stock negativo | ✅ | No alterado |

---

## 8. Multi-sucursal

| Check | Estado | Notas |
|-------|--------|-------|
| Todas las queries filtran por `storeId` / `branchId` donde corresponde | ✅ | `processMpRefundService` recibe `storeId`; `getStoreMpConnectionData(storeId)` correcto |
| Los datos de una sucursal no son visibles desde otra | ✅ | Filtros existentes no alterados |

---

## 9. UX y estados de interfaz

| Check | Estado | Notas |
|-------|--------|-------|
| Estado de loading durante operaciones async | ✅ | `MpRefundEntry` tiene `loading` + spinner; `ManualRefundForm` usa `Form` que maneja loading |
| Estado de error con mensaje user-friendly | ✅ | FAILED: muestra email del pagador + link al Portal MP |
| Empty state cuando no hay datos | N/A | El botón de reembolso no aparece si no hay `refundableAmount > 0` |
| Botones deshabilitados cuando la acción no es válida | ✅ | `disabled={loading \|\| !canProcessRefunds}` en `MpRefundEntry` |
| Confirmación antes de acciones destructivas | ⚠️ | El reembolso MP no tiene confirmación extra — botón directo. El manual tiene Form submit (implícita). Puede ser intencional (ya están en el diálogo) pero es riesgo de click accidental. |
| Feedback de éxito (toast / redirección / actualización de UI) | ✅ | `router.refresh()` + cierre del diálogo en `handleSuccess()` |
| Double submit bloqueado | ✅ | `disabled={loading}` durante la llamada |
| La UI refleja el estado real del servidor | ❌ | **Badge "PAID" en sección de pagos no cambia tras reembolso** — el usuario no tiene feedback visual en la vista de la orden de que el reembolso ocurrió (a menos que abra el diálogo) |
| El formulario MP tiene campos de contexto (razón, restock) | ❌ | `MpRefundEntry` solo tiene botón — perdió `reason` e `itemsReturned` de `ManualRefundForm` |

---

## 10. Internacionalización (i18n)

| Check | Estado | Notas |
|-------|--------|-------|
| Todos los strings visibles usan `t()` | ✅ | `MpRefundEntry` usa `t('orders.detail.mpRefund.*')`; `ManualRefundForm` usa `t('orders.*')` |
| Todas las keys existen en `messages/es.json` | ✅ | `refundDescriptionManual` agregado en fix/refund-polish-ux |
| Todas las keys existen en `messages/en.json` | ✅ | Ídem |
| Los mensajes de error del servidor son keys de i18n | ✅ | Constantes en `ORDER_ERROR_MESSAGES` / `ORDER_SUCCESS_MESSAGES` |
| Fechas y números usan el formateador del locale | ✅ | `formatCurrency`, `formatAbsoluteDate` usados en `MpRefundEntry` |

---

## 11. Rendimiento y queries

| Check | Estado | Notas |
|-------|--------|-------|
| No hay N+1 queries | ✅ | `getOrderRefundableEntries` opera sobre datos ya cargados en `order.payments` |
| Los campos seleccionados son solo los necesarios | ✅ | `findCapturedMpOrderPaymentData`, `findMpApiRefundData` — selects específicos |
| Las queries de listas tienen paginación o límite | N/A | No hay listas nuevas |
| Las queries costosas usan `cache()` | N/A | `processMpRefundService` es mutación, no cacheable |
| `querySucceededRefundsSum` en analytics no genera N+1 | ✅ | Una sola query `groupBy` — eficiente |

---

## 12. Deuda técnica generada

| Ítem | Prioridad | Rama sugerida | Fix sugerido |
|------|-----------|---------------|--------------|
| **❌ `MpRefundEntry` sin `reason` ni `itemsReturned`** | ALTA | fix/refund-mp-form-fields | Agregar textarea `reason` y `SwitchField` para restock en `MpRefundEntry`; actualizar `processMpRefundAction` para aceptar estos params; llamar al servicio de restock en `createMpApiRefundData` o crear un servicio equivalente |
| **❌ Badge "PAID" no cambia tras reembolso** | ALTA | fix/refund-mp-form-fields | Mostrar badge o fila "Devuelto" en `OrderDetailPaymentsList` cuando existen `refunds.SUCCEEDED`; o actualizar `orderPaymentStatus` a `REFUNDED` al completar el reembolso |
| Confirmación extra antes de reembolso MP | BAJA | fix/refund-mp-form-fields | Agregar mensaje de confirmación "¿Confirmar devolución de $X?" dentro del diálogo antes del botón ejecutar |
| Multi-pago MP en una misma orden | BAJA | backlog | `processMpRefundService` y el diálogo toman el primer pago MP — si hay dos, solo se reembolsa uno. Muy raro en práctica. |
| Label `mpFeeRate` en POS podría ser más clara | INFO | backlog | Cambiar "+2%" a "Comisión Lanzate +2%" para distinguirlo del fee de MP |

---

## Resultado final

| Sección | Estado general | Issues abiertos |
|---------|---------------|-----------------|
| 0. Resumen ejecutivo | ⚠️ | 2 items ❌ activos post-test real |
| 1. Doc vs Spec | ⚠️ | MpRefundEntry sin campos; no hay badge post-reembolso |
| 2. Auth y Permisos | ✅ | — |
| 3. Flujos principales | ⚠️ | Flujo MP sin reason/restock ❌ |
| 4. Edge cases | ⚠️ | Multi-pago MP; entries vacío sin empty state |
| 5. Lógica de negocio | ✅ | Corrección financiera verificada; display 2% es correcto |
| 6. Integridad de datos | ✅ | — |
| 7. POS | ⚠️ | Restock no invocado en reembolso MP |
| 8. Multi-sucursal | ✅ | — |
| 9. UX | ❌ | Badge no actualiza; formulario MP incompleto |
| 10. i18n | ✅ | — |
| 11. Rendimiento | ✅ | — |
| 12. Deuda técnica | ⚠️ | 2 ítems ALTA prioridad |

**Decisión de merge:** ⚠️ Mergeado con deuda documentada — los 2 items ❌ (campos de formulario MP + badge post-reembolso) requieren fix en `fix/refund-mp-form-fields` antes del próximo ciclo de QA.
