# Revisión de pendientes — 2026-10-19 (dev @ v0.103.0)

Cruce de `branch-plan.md`, audits, memoria y `docs/` (compañero) contra el código real tras traer v0.103.0.
Conteos aproximados (grep), no auditoría línea a línea.

## 1. Resuelto (por nosotros o por el compañero)

| Ítem | Dónde se resolvió |
|------|-------------------|
| M1 `lookupBarcodeAction` sin auth | `fix/barcode-auth` v0.101.2 |
| M2 / `canSeeExpiry` / import prisma en expiry | `fix/expiry-nav-permission` v0.101.1 |
| M3 `cancelInvitationAction` ownership | Ya valida owner o invitador |
| B3 guide inline links | v0.102.0 |
| Auditoría de permisos 2026-10 (settings, remove/invite/cancel employee, TopNav, Analytics card) | Ramas `employee-permissions-*` y `fix/*-permission` |
| `variantId` null al crear lote | `createBatchService` resuelve la primera variante activa (compañero) |
| `creditedQuantity > batch.quantity` | Guard en `resolve-batch-hold.service.ts:41` |
| Race en `VariantInventory` (aggregate+upsert) | `SELECT FOR UPDATE` (docs/inventory-batches-expiry.md #2) |
| Permiso real para aprobar ajustes | `can_approve_batch_adjustments` |
| Desactivar tracking con lotes activos | Bloqueado en action + datos + switch del wizard (docs/product-edit-variants.md #3, #5) |
| Editar producto borraba y recreaba variantes (lotes huérfanos, FK con ventas) | Upsert por id/SKU + soft-delete `ProductVariant.deletedAt` (v0.103.0) |
| Warning "stock sin lote" en productos nuevos / con lotes | Compañero, commits 2aa0f2ee y 5b59dc7b |
| `CARGA_ERRONEA` y `CORRECCION_CANTIDAD` como tipos de ajuste | Schema v0.103.0 |
| M5–M8 (precio prematuro, vencimiento como tipo, status, trackInventory) | `product-form-ux-v1` v0.74.0 y refactor del wizard del compañero (`trackInventory` por variante) |
| Scripts viejos (`hardcoded-strings`, `screenshots`, `seed-barcode-cache-sepa`) | Eliminados por el compañero en v0.103.0 |

## 2. Sigue pendiente (verificado en v0.103.0)

**Prioridad alta**
- Rating falso en página pública de producto: `app/[locale]/s/[subdomain]/products/[slug]/page.tsx:150-151` (`4.5` y `23` fijos).

**Media**
- Crear lote para producto sin `tracksExpiry`: `createBatchService` solo valida pertenencia a la tienda.
- `handle-enable/disable-tracking` escriben a Prisma desde la action (sin service).
- `createOrderRefundAction` con validación inline en inglés (B5) y filtros de órdenes sin Yup (B6).
- `isOnSale` sigue en 17 archivos (M4, campo muerto).

**Baja**
- B8 `{p.status}` crudo en `pos-last-orders-drawer.tsx:86`.
- B2/B4 Navi bubble y guía sin i18n. B9/B10 MP sidebar. B11 `error.noConnection` huérfana.
- B12/B13 lookup 779 doble y `findBarcodeCache` con 2 queries. B14 URL SEPA (el script de seed fue borrado: decidir si se retoma).
- B15 `'Alguien'` fijo. B16 sesión Supabase al dar de baja. B17 tests de `transferInventory`. B18 `variantId` opcional en schema.
- Página `products/expiry` solo con redirect. 8 TODOs (reviews, carrito, ordenamiento).
- Tests manuales de `navi-reliability` nunca retomados.

**Diferidas (sin arrancar)**
- `waitlist-signup`, `fast-product-entry`, `product-quickcreate`, `mp-point`, `mp-split`, 8 páginas `StoreComingSoon`, legal-recovery/i18n, GDPR, WhatsApp QR prefill, offline POS, analytics V2.
- Decisión abierta: comisión FREE 2% vs 1% MP-QR.

## 3. Componentes fuera del estándar (para `refactor/global-components-sweep`)

| Tipo | Cantidad | Peores casos |
|------|----------|--------------|
| `<button>` nativo | 64 archivos | cookie-banner, expiry-tracked-section, navi-chat-card, navi-bubble, legal forms |
| `<input>` nativo | 24 | sale-event-form, edit/invite-employee-dialog, analytics/activity filters |
| `<select>`/`<textarea>` nativo | 13 | employee dialogs, legal-edit-form, create/report-batch-dialog, sale-event-form |
| Colores hardcodeados | 87 | separar legítimos (emails, PDF) |
| Types/interfaces dentro de `.tsx` | 52 | mover a `types/` |
| `features/shadcn/` fuera de patrón | bottom-menu, dynamic-toolbar, discover-button | verificar uso; borrar si son restos |

Sin ESLint custom para esto (`project_eslint_conventions_future`), por eso se acumula.

## 4. Orden propuesto de ramas

1. `fix/storefront-fake-reviews`
2. `fix/expiry-batch-validation` + `fix/pos-drawer-i18n`
3. `refactor/global-components-sweep` (por feature: empleados, sale-events, legal, expiry, navi)
4. `refactor/design-tokens-and-types`
5. `feature/eslint-conventions` (con el compañero)
6. `feature/waitlist-signup` (antes del 3 si el lanzamiento es pronto)
