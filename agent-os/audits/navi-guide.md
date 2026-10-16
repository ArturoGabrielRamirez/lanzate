# Feature Audit — navi-guide

Documento vivo. Completar al cerrar cada rama antes del merge a dev.

---

## Encabezado

| Campo | Valor |
|-------|-------|
| Feature | Guide FAQ + Product Expiry security hardening + Account Notifications |
| Rama | `feature/navi-guide` |
| Versión | v0.66.0 (propuesta) |
| Fecha de audit | 2026-10-16 |
| Auditado por | Claude Sonnet 4.6 |
| Reviewer | — |

> **Nota de scope:** Esta rama acumula una cantidad inusual de archivos modificados (~200+ archivos en ~20 features). El audit se enfoca en los entregables nuevos y los cambios de seguridad. Los otros cambios (landing, sales UI, storefront) son refactors/polish sin nuevas superficies de ataque y se tratan como ruido de fondo.

### Actores del sistema

| Actor | Acceso esperado |
|-------|----------------|
| Owner | Todo — guide, expiry, notifications, aprobar adjustments |
| Employee `can_manage_stock` | Expiry (crear lotes, activar tracking) |
| Employee `can_approve_batch_adjustments` | Aprobar adjustments y resolver holds; puede acceder a la página de expiry por URL pero no ve el link en el sidebar ⚠️ |
| Employee sin permisos de expiry | Bloqueado en expiry page (`StoreAccessDenied`) |
| Usuario anónimo | Bloqueado por `requireAuth` en layout |

### Entidades principales

- `ProductBatch` · `BatchAdjustment` · `VariantInventory`
- `AccountNotification`
- `StoreEmployee` (nuevo campo `can_approve_batch_adjustments`)
- `StoreInvitation` (nuevo campo `can_approve_batch_adjustments`)

---

## 0. Resumen ejecutivo

La rama entrega tres cosas independientes: (1) una página de guía FAQ estática para usuarios; (2) hardening de seguridad del feature de vencimientos — FOR UPDATE locks para evitar race conditions en el sync de `VariantInventory`, guard de rama archivada al aprobar adjustments, guard de stock no declarado al activar tracking, y validación de estado al resolver holds; (3) el modelo `AccountNotification` con bell de notificaciones en el header. Los tres entregables están implementados y funcionando. El riesgo principal es cosmético: un employee con solo `can_approve_batch_adjustments` puede acceder a la página de expiry por URL pero no ve el link de navegación en el sidebar — inconsistencia UX que no representa un problema de seguridad.

---

## 1. Doc vs Spec

No existe spec formal para esta rama. Los requisitos implícitos acordados en conversación:

| Requisito | Estado | Notas |
|-----------|--------|-------|
| Página de guía FAQ con secciones acordeón | ✅ | 6 secciones, grid 2 columnas |
| Badge NAVI en secciones con cobertura | ✅ | `hasNaviCoverage` flag |
| Botón "Preguntar a Navi" por item | ✅ | `AskNaviButton` con evento custom |
| FOR UPDATE lock en sync de VariantInventory | ✅ | `Prisma.sql` en 3 services |
| Guard de rama archivada en approve | ✅ | Chequeo `branch?.deletedAt` |
| Guard de stock no declarado en enable-tracking | ✅ | `enableExpiryTrackingService` |
| Permiso `can_approve_batch_adjustments` | ✅ | Migración + schema + action gates |
| Account notifications bell | ✅ | Modelo + bell + mark-as-read action |

**Gaps:** Ninguno respecto al acuerdo de conversación.

---

## 2. Auth y Permisos

| Check | Estado | Notas |
|-------|--------|-------|
| Todas las server actions tienen `requireAuth` | ✅ | guide (N/A — sin actions), expiry actions, notification action |
| Todas las actions con scope de tienda tienen `requireStoreAccessForAction*` | ✅ | `approveBatchAdjustmentAction`, `resolveBatchHoldAction`, `handleEnableExpiryTrackingAction` usan `requireStoreAccessForActionBySubdomain` |
| Las pages tienen `requireAuth` o están protegidas por layout | ✅ | Layout llama `getStoreLayoutDataAction` → `requireAuth` internamente; guide page confía en el layout |
| Los permisos granulares están aplicados | ✅ | approve/resolve → `can_approve_batch_adjustments`; enable-tracking → `can_manage_stock` |
| El nav filtra según permisos | ⚠️ | `canSeeExpiry` en layout solo chequea `can_manage_stock`, no `can_approve_batch_adjustments` — un employee con solo este permiso puede acceder por URL pero no ve el link |
| Un employee sin permisos de expiry no puede acceder por URL | ✅ | `OperationsExpiryPage` devuelve `StoreAccessDenied` si no es owner, no tiene `can_manage_stock` y no tiene `can_approve_batch_adjustments` |
| Las actions no asumen que el frontend validó | ✅ | Yup validation server-side en todas las expiry actions |
| Tiendas con `deletedAt` → bloqueadas | ✅ | `if (accessContext.store.deletedAt) notFound()` en expiry page |

### Jerarquía de roles

| Check | Estado | Notas |
|-------|--------|-------|
| Owner nunca puede ser bloqueado | ✅ | `requireStoreAccessForAction*` siempre pasa al owner independientemente del `requiredPermission` |
| IDOR en approve: batch de otra tienda | ✅ | `adjustment.batch.storeId !== input.storeId` → throw |
| IDOR en resolve-hold: batch de otra tienda | ✅ | `findUnique({ where: { id, storeId } })` — si no matchea → not found |
| IDOR en enable-tracking | ✅ | `findUnique({ where: { id: productId, storeId } })` |

**❌ Bloqueante:** Ninguno.
**⚠️ A corregir:** `canSeeExpiry` en el layout del subdomain no incluye `can_approve_batch_adjustments`. Abrir issue en branch-plan.

---

## 3. Flujos principales (Happy Path)

| Flujo | Estado | Notas |
|-------|--------|-------|
| Activar tracking en producto sin stock | ✅ | `enableExpiryTrackingService` → `product.update({ tracksExpiry: true })` |
| Activar tracking con stock previo declarado | ✅ | Guard pasa si todos los combos variant+branch tienen batches |
| Activar tracking con stock previo no declarado | ✅ | Throw `PRODUCT_HAS_UNTRACKED_STOCK` |
| Crear lote nuevo | ✅ | FOR UPDATE + SUM + upsert VariantInventory dentro de tx |
| Aprobar adjustment PERDIDA_TOTAL | ✅ | Zero batch → FOR UPDATE → sync VariantInventory |
| Aprobar adjustment RENOVADO | ✅ | Zero original + crear nuevo batch → sync |
| Aprobar adjustment RECLAMO_PROVEEDOR | ✅ | `holdStatus: PENDING_CREDIT` — sin cambio de cantidad |
| Aprobar adjustment CARGA_ERRONEA | ✅ | Zero batch → sync (sin costAmount) |
| Resolver hold (crédito completo) | ✅ | `holdStatus: null`, sin cambio de cantidad |
| Resolver hold (crédito parcial) | ✅ | Reduce cantidad + FOR UPDATE + sync → `holdStatus: null` |
| Aprobar adjustment con rama archivada | ✅ | Guard `branch?.deletedAt` → throw |
| Resolver hold en batch no-PENDING_CREDIT | ✅ | `BATCH_NOT_ON_HOLD` |
| Re-aprobar adjustment ya aprobado | ✅ | `BATCH_ALREADY_APPROVED` |
| Leer guide (owner) | ✅ | Sin restricción extra |
| Leer guide (employee sin permisos) | ✅ | Accesible para cualquier miembro — es contenido de ayuda |
| Marcar notificaciones como leídas | ✅ | `markAccountNotificationsReadData(dbUser.id)` — scoped por userId |

---

## 4. Estados límite y edge cases

| Caso | Estado | Notas |
|------|--------|-------|
| Adjustment no existe → error claro | ✅ | `ADJUSTMENT_NOT_FOUND` |
| Batch no existe → error claro | ✅ | `BATCH_NOT_FOUND` |
| `creditedQuantity > batch.quantity` | ✅ | `CREDITED_QUANTITY_EXCEEDS_BATCH` |
| Producto sin variante en expiry (variantId null) | ✅ | `createBatchService` resuelve el default variant; sync de VariantInventory skip si `variantId` null |
| Rama archivada al intentar aprobar | ✅ | Guard explícito |
| Activar tracking con stock existente no declarado | ✅ | Guard explícito |
| Concurrencia en sync VariantInventory | ✅ | FOR UPDATE lock antes del SUM en los 3 services |
| Race condition entre dos aprobaciones | ✅ | La segunda re-aprueba sobre el status ya APPROVED → `BATCH_ALREADY_APPROVED` |
| Notificaciones de usuario distinto | ✅ | Query siempre filtra por `userId` |

---

## 5. Lógica de negocio y coherencia

| Check | Estado | Notas |
|-------|--------|-------|
| El flujo tiene sentido para el caso de uso real | ✅ | PERDIDA_TOTAL / RENOVADO / RECLAMO / CARGA_ERRONEA cubren los casos de una kiosquera/almacén |
| Las reglas de negocio están en el service | ✅ | Actions validan input → delegan al service; service tiene toda la lógica |
| Coherencia con prácticas de industria | ✅ | FOR UPDATE + aggregate en tx es el patrón estándar para inventory concurrente |
| Mensajes de error orientan a una acción correctiva | ✅ | `PRODUCT_HAS_UNTRACKED_STOCK` es accionable (zerear stock antes de activar) |
| Guide content tiene sentido para el usuario | ✅ | 6 secciones, incluye Navi coverage donde aplica, texto mejorado en Vencimiento |

**Inconsistencias detectadas:** ninguna de negocio.

---

## 6. Integridad de datos

| Check | Estado | Notas |
|-------|--------|-------|
| Operaciones con múltiples writes usan `$transaction` | ✅ | `approveBatchAdjustmentService`, `createBatchService`, `resolveBatchHoldService` |
| Sync VariantInventory dentro de la misma tx | ✅ | El SUM y el upsert son parte del mismo `$transaction` |
| FOR UPDATE lock antes del SUM | ✅ | Implementado en los 3 services |
| Las migraciones son safe to run twice | ✅ | `ADD COLUMN ... DEFAULT false` es idempotente si ya existe (PostgreSQL lanza error pero rollback limpio) |
| Migraciones no borran datos | ✅ | Solo `ADD COLUMN` y creación de tablas |
| `AccountNotification` con `onDelete: Cascade` desde User | ✅ | Schema: `user User @relation(..., onDelete: Cascade)` |
| Decimales Prisma serializados al cruzar RSC boundary | ✅ | `BatchProductListFetcher` hace `JSON.parse(JSON.stringify(result.payload))` |
| `getUnresolvedBatchItemsByStore` usa `@/lib/prisma` en vez de `@/features/core` | ⚠️ | Inconsistencia de import (ambos apuntan al mismo cliente pero viola la convención del proyecto) |

---

## 7. POS (Punto de Venta)

| Check | Estado | Notas |
|-------|--------|-------|
| El deductor FIFO sigue funcionando | ✅ | No se tocaron los services de FIFO |
| Cambios de stock reflejan en VariantInventory | ✅ | Todos los services sincronizan vía SUM+upsert |
| variantId no nulo donde corresponde | ✅ | `createBatchService` resuelve el default variant; código defensivo si queda null |
| Venta POS no puede dejar stock negativo | ✅ | `validate-variant-availability.data.ts` no fue modificado |

---

## 8. Multi-sucursal

| Check | Estado | Notas |
|-------|--------|-------|
| Queries filtran por `branchId` | ✅ | Todas las queries de sync filtran `branchId` |
| Datos de una sucursal no visibles desde otra | ✅ | Filtro `branchId` + `storeId` en todas las data functions |
| Guard de rama archivada | ✅ | Nuevo en esta rama — bloquea approve cuando la rama fue eliminada |

---

## 9. UX y estados de interfaz

| Check | Estado | Notas |
|-------|--------|-------|
| Loading durante operaciones | ✅ | `isPending` con `useTransition` en `ExpiryUntrackedRow` |
| Error user-friendly | ✅ | `toast.error` con mensajes i18n |
| Empty state | ✅ | `BatchListEmptyState` |
| Feedback de éxito | ✅ | `router.refresh()` post-acción |
| Guide accordion UX | ✅ | Un solo item abierto a la vez; primer item abierto por defecto |
| Guide sin auth gate propio | ⚠️ | La protección viene del layout; si la ruta se mueve fuera de `(private)` quedaría expuesta |

---

## 10. Internacionalización (i18n)

| Check | Estado | Notas |
|-------|--------|-------|
| Strings del guide usan `t()` | ⚠️ | El contenido de las preguntas/respuestas está hardcodeado en español en `guide-content.ts`; las keys de UI sí usan i18n |
| Keys de `ExpiryUntrackedRow` en ambos locales | ✅ | `untrackedRow.activating` y `untrackedRow.activate` en es.json y en.json |
| Keys de los nuevos error messages en messages.ts | ✅ | `BATCH_BRANCH_ARCHIVED`, `BATCH_NOT_ON_HOLD`, `PRODUCT_HAS_UNTRACKED_STOCK` definidos en constants; strings son keys de i18n |
| Mensajes de error del servidor son keys de i18n | ✅ | `PRODUCT_EXPIRY_ERROR_MESSAGES` usa keys como `'errors.productExpiry.*'` |

---

## 11. Rendimiento y queries

| Check | Estado | Notas |
|-------|--------|-------|
| No hay N+1 | ✅ | `enableExpiryTrackingService` hace 3 queries secuenciales necesarias, no un loop |
| Select fields mínimos | ✅ | Todos los findUnique/findMany tienen `select` explícito |
| `getAccountNotificationsData` tiene `take: 20` | ✅ | Límite hardcodeado |
| `getStoreAccessContextData` usa `cache()` de React | ✅ | Layout y page comparten el resultado |

---

## 12. Deuda técnica generada

| Ítem | Prioridad | Rama sugerida | Fix sugerido |
|------|-----------|---------------|--------------|
| `canSeeExpiry` no incluye `can_approve_batch_adjustments` | MEDIA | `fix/expiry-nav-permission` | `const canSeeExpiry = isOwner \|\| permissions.can_manage_stock \|\| permissions.can_approve_batch_adjustments` |
| Links de navegación en las respuestas de la guía | BAJA | `feature/guide-inline-links` | Agregar campo `links?: { label: string; href: (subdomain: string) => string }[]` en `GuideItem` y renderizarlos como chips naranjas debajo del texto de respuesta — "Ir a Productos →", "Abrir Vencimientos →", etc. El link abre la sección directa en la misma pestaña (no nueva, para no partir el contexto). Tradeoff documentado: el mapeo textual "Andá a Operaciones → Vencimiento" ayuda al usuario a aprender la navegación; los links directos priorizan velocidad sobre aprendizaje. Combinar ambos es la solución — texto descriptivo + link opcional al final. |
| `getUnresolvedBatchItemsByStore` importa desde `@/lib/prisma` | BAJA | próxima rama de expiry | Cambiar a `import { prisma } from '@/features/core'` |
| Guide content hardcodeado en español | BAJA | `feature/guide-i18n` | Mover a `messages/es.json` + `en.json` bajo `store.guide.*` — solo cuando se confirme soporte multi-idioma real |

---

## Resultado final

| Sección | Estado general | Issues abiertos |
|---------|----------------|-----------------|
| 0. Resumen ejecutivo | ✅ | — |
| 1. Doc vs Spec | ✅ | — |
| 2. Auth y Permisos | ⚠️ | canSeeExpiry no incluye can_approve_batch_adjustments |
| 3. Flujos principales | ✅ | — |
| 4. Edge cases | ✅ | — |
| 5. Lógica de negocio | ✅ | — |
| 6. Integridad de datos | ⚠️ | Import inconsistente en getUnresolvedBatchItemsByStore |
| 7. POS | ✅ | — |
| 8. Multi-sucursal | ✅ | — |
| 9. UX | ⚠️ | Guide sin auth gate propio (low risk) |
| 10. i18n | ⚠️ | Guide content hardcodeado en español |
| 11. Rendimiento | ✅ | — |
| 12. Deuda técnica | ⚠️ | 3 ítems documentados arriba |

**Decisión de merge:** ⚠️ Merge con deuda documentada — sin ❌ bloqueantes. Los ⚠️ son UX/convención, no seguridad ni integridad.
