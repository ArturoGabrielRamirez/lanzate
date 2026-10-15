# Feature Audit — MP Order Refund

---

## Encabezado

| Campo | Valor |
|-------|-------|
| Feature | MP Order Refund (reembolso vía API tras cancelación) |
| Rama | `feature/mp-order-refund` |
| Versión | v0.98.0 |
| Fecha de audit | 2026-10-14 |
| Auditado por | Claude Sonnet 4.6 |
| Reviewer | ArturoGabrielRamirez |

### Actores del sistema

| Actor | Acceso esperado |
|-------|----------------|
| Owner | Puede procesar reembolsos (tiene `can_process_refunds`) |
| Manager | Puede procesar reembolsos si tiene `can_process_refunds` |
| Employee (con `can_process_refunds`) | Puede procesar reembolsos |
| Employee (sin `can_process_refunds`) | Ve el botón deshabilitado + mensaje de permiso |
| Usuario anónimo | Sin acceso (requireAuth bloquea) |

### Entidades principales

- `OrderPayment` — fuente de `mpPaymentId` y `status: CAPTURED`
- `OrderRefund` — donde se registra el resultado (`SUCCEEDED`, campo `metadata.source: 'mp_api_refund'`)
- `StoreMarketplace` — donde se obtiene el access token de MP

---

## 0. Resumen ejecutivo

Se construyeron 2 services, 2 actions, 1 fetcher RSC y 1 componente cliente para permitir reembolsar pagos MP directamente desde el detalle de orden una vez cancelada. El flujo es correcto de punta a punta: ALTA-1 (API refund) y MEDIA-4 (email fallback) están implementados. El riesgo principal es que un refund exitoso en MP pero con fallo posterior al crear el `OrderRefund` en DB dejaría el reembolso sin registro — por ser llamada externa no se puede atomizar, pero la consecuencia es solo registro perdido (el dinero sí vuelve). Un gap menor: el estado `FAILED` no se persiste en DB si la API de MP falla; la sección vuelve al estado "idle" al refrescar.

---

## 1. Doc vs Spec

| Requisito especificado | Estado | Notas |
|------------------------|--------|-------|
| `processMpRefundService` con guard CAPTURED + idempotencia | ✅ | Implementado en `process-mp-refund.service.ts` |
| `requireStoreAccessForAction` con `can_process_refunds` | ✅ | En `process-mp-refund.action.ts:21` |
| Sección UI bajo el bloque de pagos en order detail | ✅ | `OrderMpRefundFetcher` + `OrderMpRefundSection` |
| Actualizar banner en `CancelOrderDialog` | ✅ | Texto actualizado a texto orientativo |
| Email del comprador como fallback si falla la API | ✅ | `getMpPaymentPayerService` con lazy fetch |
| `OrderRefund { status: FAILED }` persistido si la API falla | ❌ | El error propaga y la UI muestra estado local; al refresh vuelve a idle — no queda registro en DB del intento fallido |
| Estado `PENDING` en UI (spinner de procesamiento remoto) | N/A | Spec lo mencionaba como estado posible; la implementación usa loading local (correcto para v1 — no hay polling) |
| Guard "ya reembolsado en portal MP" con mensaje específico | ⚠️ | Si MP devuelve 400 "already refunded", el error sube genérico; la UI muestra el estado failed con el link al portal pero sin mensaje diferenciado |

**Gaps detectados:**
- `OrderRefund { status: FAILED }` no se persiste → el vendedor puede reintentar indefinidamente pero no queda historial de intentos fallidos. Backlog bajo.
- Error específico de "ya reembolsado en MP" no diferenciado → UX degradada en ese edge case.

---

## 2. Auth y Permisos

| Check | Estado | Notas |
|-------|--------|-------|
| Todas las server actions tienen `requireAuth` | ✅ | Ambas actions: `process-mp-refund.action.ts:16`, `get-mp-payment-payer.action.ts:17` |
| Todas las actions con scope de tienda tienen `requireStoreAccessForAction` | ✅ | Ambas actions resuelven `storeId` por `orderId` antes del gate |
| Las pages/layouts tienen `requireStoreAccess` o equivalente | ✅ | La page de order detail ya tenía gate; la feature es una sección dentro |
| Los permisos granulares (`can_process_refunds`) están correctamente aplicados | ✅ | `processMpRefundAction` pasa `'can_process_refunds'`; `getMpPaymentPayerAction` no requiere permiso extra (info-only) |
| El nav (TopNav / SideNav) filtra tabs/links según permisos | N/A | No hay nueva entrada de nav — es una sección dentro del detalle de orden existente |
| Un employee sin el permiso correcto no puede acceder directamente por URL | ✅ | La action rechaza server-side; el botón además se muestra disabled con mensaje |
| Las actions no asumen que el frontend validó — validan server-side también | ✅ | Todos los guards están en el service/action, no solo en el fetcher |
| Tiendas con `deletedAt` o `isEnabled = false` están bloqueadas | ✅ | `requireStoreAccessForAction` ya cubre esto |

### Jerarquía de roles

| Check | Estado | Notas |
|-------|--------|-------|
| Un employee no puede modificar a un Manager (si aplica) | N/A | Feature no toca roles |
| Un employee no puede modificarse a sí mismo | N/A | Feature no toca roles |
| Owner nunca puede ser bloqueado por sus propias reglas | ✅ | Owner siempre tiene `can_process_refunds` |

---

## 3. Flujos principales (Happy Path)

| Flujo | Estado | Notas |
|-------|--------|-------|
| Orden cancelada con pago CAPTURED → mostrar botón | ✅ | `OrderMpRefundFetcher` filtra correctamente por `lifecycleStatus === 'CANCELLED'` y `mpPaymentId` |
| Click en "Reembolsar" → API de MP → `OrderRefund` SUCCEEDED | ✅ | `processMpRefundService` crea el refund en DB tras éxito de API |
| Refund ya procesado → badge verde con fecha | ✅ | El fetcher detecta `apiRefund.status === 'SUCCEEDED'` y pasa el estado |
| API de MP falla → estado error + lazy fetch de email | ✅ | `fetchPayerEmail()` se llama automáticamente al recibir `hasError` |
| Email obtenido → copia al portapapeles | ✅ | Con fallback try/catch para entornos sin clipboard |

---

## 4. Estados límite y edge cases

| Caso | Estado | Notas |
|------|--------|-------|
| Orden no existe / ID inválido → error claro | ✅ | `getOrderStoreIdData` devuelve null → `ORDER_ERROR_MESSAGES.NOT_FOUND` |
| `paidTotal = 0` → no mostrar botón | ✅ | Guard en `OrderMpRefundFetcher:23` |
| `lifecycleStatus !== CANCELLED` → no mostrar sección | ✅ | Guard en `OrderMpRefundFetcher:19` |
| No hay pago MERCADOPAGO CAPTURED → no mostrar sección | ✅ | Guard en `OrderMpRefundFetcher:20-22` |
| Refund ya SUCCEEDED (idempotencia) → error `ALREADY_REFUNDED` | ✅ | `processMpRefundService:14-17` |
| Sin conexión MP (`NO_CONNECTION`) | ✅ | Guard en `processMpRefundService:19-22` |
| Token MP expirado | ⚠️ | Lanza error genérico que el actionWrapper captura; UI muestra estado failed. Sin mensaje específico "reconectá MP" |
| API de MP devuelve 400 "already refunded" | ⚠️ | Error genérico, no hay mensaje diferenciado para este caso |
| Re-ejecución del botón con refund SUCCEEDED en DB | ✅ | `ALREADY_REFUNDED` en service lo bloquea |
| Usuario sin permiso intenta la action directamente | ✅ | `requireStoreAccessForAction` con `can_process_refunds` bloquea server-side |
| `mpPaymentId` arbitrario en `getMpPaymentPayerAction` | ✅ | Se usa el token de la tienda del actor — solo puede consultar pagos de su propia cuenta MP |

---

## 5. Lógica de negocio y coherencia

| Check | Estado | Notas |
|-------|--------|-------|
| El flujo completo tiene sentido para el caso de uso principal | ✅ | Cancelar → reembolsar vía API → badge verde. Flujo estándar en SaaS de POS |
| Los estados posibles de la entidad cubren todos los escenarios reales | ⚠️ | Falta `FAILED` persistido en DB; solo SUCCEEDED queda registrado |
| Las reglas de negocio están en el service (no en el componente ni en la action) | ✅ | Guards de `CAPTURED`, idempotencia y token en `process-mp-refund.service.ts` |
| El comportamiento es consistente con cómo otros SaaS resuelven el mismo problema | ✅ | Refund post-cancelación, fallback con email del pagador — patrón usado por Shopify/Tienda Nube |
| No hay decisiones de diseño que generen fricción innecesaria al usuario | ✅ | Un click para reembolsar; email visible y copiable si falla |
| Los mensajes de error orientan al usuario hacia una acción correctiva | ✅ | Estado failed muestra link al portal MP + email del comprador |

**Inconsistencias o mejoras de negocio detectadas:**
- El estado `FAILED` debería persistirse en DB para que el historial sea completo y el vendedor pueda ver que hubo un intento fallido incluso al refrescar.

---

## 6. Integridad de datos

| Check | Estado | Notas |
|-------|--------|-------|
| Operaciones con múltiples writes usan transacción Prisma (`$transaction`) | ⚠️ | Hay solo 1 write en DB (`orderRefund.create`) después de la llamada externa. No se puede atomizar con la API de MP, pero si el create falla post-refund exitoso, el registro se pierde |
| Los sync entre tablas relacionadas son parte de la misma transacción | N/A | Solo se escribe `OrderRefund` |
| Las migraciones son idempotentes (safe to run twice) | N/A | No hay migración nueva en esta feature |
| Las migraciones no borran datos sin un plan de rollback | N/A | |
| Foreign keys con `onDelete` definido apropiadamente | ✅ | `OrderRefund` ya existía con FK a `Order` |
| No hay rutas de código que puedan crear registros huérfanos | ✅ | El `orderId` siempre se valida antes de crear el `OrderRefund` |
| Los campos `Decimal` de Prisma se serializan correctamente al cruzar RSC boundary | ✅ | `paidAmount={Number(order.paidTotal)}` en el fetcher convierte correctamente |

---

## 7. POS (Punto de Venta)

| Check | Estado | Notas |
|-------|--------|-------|
| El deductor FIFO del POS sigue funcionando con los nuevos datos | N/A | Feature no toca stock ni variantes |
| Los cambios de stock se reflejan en `VariantInventory` | N/A | |
| Las variantes afectadas tienen `variantId` no nulo | N/A | |
| Una venta POS no puede dejar stock negativo | N/A | |
| Una venta POS de un producto sin stock → error claro | N/A | |

---

## 8. Multi-sucursal

| Check | Estado | Notas |
|-------|--------|-------|
| Todas las queries filtran por `branchId` donde corresponde | N/A | El reembolso es a nivel orden, no sucursal |
| Los datos de una sucursal no son visibles desde otra | N/A | |
| La sucursal principal (main) tiene comportamiento especial si aplica | N/A | |
| Transferencias entre sucursales mantienen integridad | N/A | |

---

## 9. UX y estados de interfaz

| Check | Estado | Notas |
|-------|--------|-------|
| Estado de loading durante operaciones async | ✅ | Spinner en el botón + texto "Procesando..." |
| Estado de error con mensaje user-friendly (no stack trace) | ✅ | Mensaje i18n + link al portal + email del comprador |
| Empty state cuando no hay datos | N/A | La sección directamente no renderiza si no aplica |
| Botones deshabilitados cuando la acción no es válida | ✅ | `disabled={loading \|\| !canProcessRefunds}` + mensaje de permiso |
| Confirmación antes de acciones destructivas | ⚠️ | El botón de reembolso no tiene confirmación — es una acción financiera irreversible. Riesgo bajo (es opt-in y tiene estado claro), pero un modal de confirmación sería más robusto |
| Feedback de éxito (toast / redirección / actualización de UI) | ✅ | Badge verde inmediato + `router.refresh()` para sincronizar con servidor |
| El formulario no se puede enviar dos veces (double submit) | ✅ | `disabled={loading}` durante la llamada |
| La UI refleja el estado real del servidor (no solo el estado local) | ⚠️ | El estado `FAILED` es solo local; al refrescar vuelve a idle si no hay `OrderRefund.FAILED` en DB |

---

## 10. Internacionalización (i18n)

| Check | Estado | Notas |
|-------|--------|-------|
| Todos los strings visibles usan `t()` (no hay texto hardcodeado) | ✅ | Todos los strings en `order-mp-refund-section.tsx` usan `useTranslations('orders.detail.mpRefund')` |
| Todas las keys existen en `messages/es.json` | ✅ | Sección `orders.detail.mpRefund` completa |
| Todas las keys existen en `messages/en.json` | ✅ | Mismas keys en inglés |
| Los mensajes de error del servidor son keys de i18n (no strings directos) | ✅ | Los errores del service (`NO_MP_PAYMENT`, etc.) son constantes internas, no expuestos al usuario directamente |
| Las fechas y números usan el formateador del locale | ✅ | `formatAbsoluteDate` + `formatCurrency` con locale `'es-AR'` |

---

## 11. Rendimiento y queries

| Check | Estado | Notas |
|-------|--------|-------|
| No hay N+1 queries (loops con queries adentro) | ✅ | Máximo 3 queries secuenciales en el service (payment → refund → connection) |
| Los campos seleccionados en Prisma son solo los necesarios | ⚠️ | `findFirst` en `process-mp-refund.service.ts` sin `select` explícito — selecciona todos los campos del `OrderPayment`. Impacto bajo dado el volumen esperado |
| Las queries de listas tienen paginación o límite | N/A | No hay queries de lista |
| Los índices de Prisma cubren los campos más consultados | ✅ | `orderId` ya tiene índice en `OrderPayment` y `OrderRefund` |
| Las queries costosas usan `cache()` de React donde tiene sentido | N/A | La sección es async RSC con Suspense — el caching es por request |

---

## 12. Deuda técnica generada

| Ítem | Prioridad | Rama sugerida | Fix sugerido |
|------|-----------|---------------|--------------|
| `OrderRefund { status: FAILED }` no se persiste cuando la API de MP falla | BAJA | `feature/mp-order-refund-v2` | Capturar el error en `processMpRefundService`, crear `OrderRefund { status: FAILED, metadata: { error: e.message } }` en el catch, y retornar `{ mpRefundId: '', failed: true }` |
| Error MP 400 "already refunded" no diferenciado | BAJA | junto con lo anterior | Parsear el mensaje de error de MP SDK para detectar este caso y lanzar `ALREADY_REFUNDED_IN_MP` |
| Botón de reembolso sin diálogo de confirmación | BAJA | — | Agregar `AlertDialog` de confirmación antes de llamar a `handleRefund` |
| `findFirst` sin `select` en `process-mp-refund.service.ts:9` | BAJA | — | Agregar `select: { id: true, mpPaymentId: true, amount: true, currency: true }` |

---

## Resultado final

| Sección | Estado general | Issues abiertos |
|---------|---------------|-----------------|
| 0. Resumen ejecutivo | ✅ | — |
| 1. Doc vs Spec | ⚠️ | FAILED no persistido, error MP 400 no diferenciado |
| 2. Auth y Permisos | ✅ | — |
| 3. Flujos principales | ✅ | — |
| 4. Edge cases | ⚠️ | Token expirado sin mensaje específico, MP 400 sin mensaje diferenciado |
| 5. Lógica de negocio | ⚠️ | FAILED no persistido afecta historial |
| 6. Integridad de datos | ⚠️ | Post-refund MP create puede fallar sin registro (no atomizable) |
| 7. POS | N/A | — |
| 8. Multi-sucursal | N/A | — |
| 9. UX | ⚠️ | Sin confirmación, FAILED vuelve a idle al refrescar |
| 10. i18n | ✅ | — |
| 11. Rendimiento | ⚠️ | `findFirst` sin select (menor) |
| 12. Deuda técnica | ⚠️ | 4 ítems BAJA documentados |

**Decisión de merge:** ⚠️ Merge con deuda documentada — no hay ❌ en Auth/Permisos ni Integridad de Datos crítica. Los ⚠️ son todos BAJA y están documentados en deuda técnica.
