# Feature Audit — mp-pos-media

| Campo | Valor |
|-------|-------|
| Feature | MP + POS Polish (MEDIA/BAJA) |
| Rama | `feature/mp-pos-media` |
| Versión | v0.97.9 (pendiente bump en dev) |
| Fecha de audit | 2026-10-14 |
| Auditado por | Claude Sonnet 4.6 |
| Reviewer | ArturoGabrielRamirez |

### Actores del sistema

| Actor | Acceso esperado |
|-------|----------------|
| Owner | Acceso total: Cuenta MP, operations panel MP card, POS MP payments section |
| Manager | Sin acceso a Cuenta MP (página hace `notFound` si !isOwner) |
| Employee con `can_create_orders` | POS: ve `MpPaymentsSection` si tienda conectada |
| Employee sin `can_create_orders` | No accede al POS en absoluto |
| Usuario anónimo | Sin acceso (auth guard en layout) |

### Entidades principales

- `StoreMercadoPagoConnection` — estado de conexión OAuth MP
- `Store` (posSettings, owner.subscription.accountType) — para mpFeeRate
- MP API: `/v1/account/balance`, `Payment.search` (externas, no Prisma)

---

## 0. Resumen ejecutivo

Rama de deuda MEDIA/BAJA desde `mp-pos-improvements`. Implementa 7 ítems: badge de comisión en tab QR del POS (MEDIA-1), branding MP con `SiMercadopago` (MEDIA-3), acceso directo desde `/operations` panel (MEDIA-4), ítem "Cuenta MP" en sidebar (MEDIA-5), y cobros MP en drawer de últimas ventas (BAJA-1). MEDIA-2 (tooltip comisión) y BAJA-2 (regenerar QR) ya existían. Incluye también el rediseño completo de la página `/mp-account` (full-width connect card + grid tablas) y la remoción de la connect card de `/payments`. Todo auth-gated correctamente. Sin cambios en Prisma schema.

---

## 1. Doc vs Spec

| Requisito especificado | Estado | Notas |
|------------------------|--------|-------|
| MEDIA-1: badge `+X%` en tab QR, solo si feeRate > 0 | ✅ | `checkout-single-step.tsx:648` |
| MEDIA-1: feeRate sourced desde store data, no fetch nuevo | ✅ | `find-user-pos-stores.data.ts` + service |
| MEDIA-2: tooltip comisión en connect card | ✅ | Ya existía de rama anterior |
| MEDIA-3: logo MP oficial en connect card | ✅ | `SiMercadopago` de react-icons/si; evolución del MpLogo SVG casero |
| MEDIA-3: badge "Conectado" en color #009EE3 | ✅ | `mercadopago-connect-card.tsx:105` |
| MEDIA-4: acceso desde dashboard, href dinámico según conexión | ✅ | `operations/page.tsx` computa `mpHref` con `getStoreMpConnectionData` |
| MEDIA-5: tab "Cuenta MP" en sidebar settings | ✅ | `store-admin-sidebar.constants.tsx:182` |
| MEDIA-5 spec: visible solo cuando conectado | ⚠️ | Implementado siempre visible (diseño intencional: la página muestra la card de conexión cuando no está conectado — mejor UX) |
| BAJA-1: sección cobros MP en drawer POS, hide si no conectado | ✅ | `MpPaymentsSection` silently returns null on error |
| BAJA-2: regenerar QR si cambia monto | ✅ | Ya existía via useEffect([amount]) en `mp-dynamic-qr-block.tsx` |
| Spec mp-account: layout con balance + payments | ✅ | Mejorado respecto a spec: connect card full-width arriba, grid abajo |
| Spec: redirect a /payments si no conectado | ⚠️ | Eliminado intencionalmente — página muestra connect card en lugar de redirigir |

**Gaps detectados:**
- `error.noConnection` i18n key (spec mp-account-dashboard) nunca se usa — el redirect fue eliminado. Key puede quedar como deuda limpia o removerse. Bajo impacto.

---

## 2. Auth y Permisos

| Check | Estado | Notas |
|-------|--------|-------|
| `getPosMpRecentPaymentsAction` tiene `requireAuth` | ✅ | Línea 16 |
| `getPosMpRecentPaymentsAction` verifica ownership con `getOwnedStoreByIdData` | ✅ | Línea 18 — solo owners pueden ver cobros MP |
| `mp-account/page.tsx` tiene `requireAuth` | ✅ | Línea 25 |
| `mp-account/page.tsx` verifica `isOwner` | ✅ | Línea 30 — managers y empleados reciben `notFound()` |
| `operations/page.tsx` employee redirect antes de AdminPanelSection | ✅ | Redirect a `/branches` hace que MP card sea owner-only by guard |
| `PaymentsMercadoPagoConnectSection` en mp-account: `isOwner={true}` hardcodeado | ✅ | La página ya bloqueó a no-owners antes de llegar acá |
| Un employee no puede llamar `getPosMpRecentPaymentsAction` de una tienda donde no es owner | ✅ | `getOwnedStoreByIdData` verifica ownerId === userId; empleados no pasan |
| Tiendas con `deletedAt` están bloqueadas | ✅ | `mp-account/page.tsx:29` y `find-user-pos-stores.data.ts:15` |

### Jerarquía de roles
| Check | Estado | Notas |
|-------|--------|-------|
| Employee no ve la card MP en operations panel | ✅ | Redirect antes del render |
| Employee no accede a mp-account page | ✅ | `!accessContext.isOwner` → notFound |

---

## 3. Flujos principales (Happy Path)

| Flujo | Estado | Notas |
|-------|--------|-------|
| Owner navega a /operations → ve AdminCard MP → click → /mp-account | ✅ | mpHref correcto (CONNECTED → mp-account, else → payments) |
| Owner en sidebar settings → click "Cuenta MP" → /mp-account | ✅ | Subsubsegment detection para active state |
| Owner abre POS → abre drawer últ. ventas → ve cobros MP | ✅ | MpPaymentsSection fetches on open, hides if no connection |
| Owner en checkout POS, tab QR → ve badge "+2%" | ✅ | Solo si mpFeeRate > 0 (FREE plan) |
| Owner en mp-account conectado → ve connect card + balance + payments | ✅ | isConnected gates el grid de tablas |
| Owner en mp-account NO conectado → ve solo connect card con botón conectar | ✅ | Mejor UX que el redirect anterior |

---

## 4. Estados límite y edge cases

| Caso | Estado | Notas |
|------|--------|-------|
| Balance API falla → página no rompe | ✅ | `MpAccountBalanceFetcher` catch returns null silently |
| Payments API falla → payments table muestra lista vacía | ✅ | `MpRecentPaymentsFetcher` catch returns `<MpRecentPaymentsTable payments={[]} />` |
| Balance null → grid corrección del slot vacío | ✅ | Wrapping en `<div>` evita que payments tome la columna de 280px |
| No hay cobros recientes → empty state | ✅ | "No hay cobros recientes" / "No recent payments" |
| MP no conectado en drawer POS → sección oculta | ✅ | `notConnected = true` on error, returns null |
| `mpFeeRate = 0` (PRO/ENTERPRISE) → badge QR no se muestra | ✅ | Guarded por `mpFeeRate != null && mpFeeRate > 0` |
| `store.owner?.subscription` null → FREE fallback | ✅ | `?? "FREE"` en service |
| Más de 10 cobros en drawer POS → muestra solo top 10 | ✅ | `payments.slice(0, 10)` |

---

## 5. Lógica de negocio y coherencia

| Check | Estado | Notas |
|-------|--------|-------|
| Fee rate correcto: FREE=2%, PRO/ENTERPRISE=0% | ✅ | `MARKETPLACE_COMMISSION_BY_PLAN` constante |
| mpFeeRate solo aplica al tab QR (no a alias) | ✅ | Badge solo en bloque QR, no en tab Alias |
| Connect card única fuente de verdad para estado MP | ✅ | Removida de /payments, solo en /mp-account |
| Nota 2026-12-03 (etapa 5 de settings) | ↔ | La tarjeta de conexión volvió a Cobros (`settings/payments`); `mp-account` quedó solo con saldo y pagos recientes. Ver `agent-os/specs/2026-12-01-settings-reorganization/spec.md` 2.3 |
| Nota 2026-12-03 (etapa 6b de settings) | ↔ | La entrada "Cuenta MP" (MEDIA-5) y su atajo `K` salieron del sidebar de Configuración; `/settings/payments/mp-account` sigue existiendo (se llega desde la tarjeta de Cobros) y el menú marca "Cobros" ahí. Ver `agent-os/specs/2026-12-01-settings-reorganization/spec.md` 6.1 |
| Acceso MP desde operations usa href dinámico (no hardcoded) | ✅ | Server-side fetch de status en page.tsx |
| Drawer POS: re-fetch al reabrir el drawer (no stale data) | ✅ | `useEffect([storeId, open, fetch])` |

**Inconsistencias detectadas:**
- ⚠️ `MpPaymentsSection` drawer muestra `{p.status}` crudo (inglés: "approved", "rejected") en lugar de la clave i18n. El `MpRecentPaymentsTable` en /mp-account sí usa `t(\`status.${statusKey}\`)`. Inconsistencia de UX entre ambas vistas del mismo dato.

---

## 6. Integridad de datos

| Check | Estado | Notas |
|-------|--------|-------|
| No hay writes en esta rama — solo reads + display | ✅ | Sin operaciones de escritura, sin transacciones necesarias |
| No hay migraciones Prisma en esta rama | ✅ | Solo select ampliado en find-user-pos-stores |
| Select ampliado no expone datos sensibles al cliente | ✅ | `owner.subscription.accountType` no sale del server — se mapea a `mpFeeRate: number` |

---

## 7. POS (Punto de Venta)

| Check | Estado | Notas |
|-------|--------|-------|
| Deductor FIFO no tocado | ✅ | Sin cambios en lógica de stock |
| mpFeeRate es cosmético (badge) — no afecta cálculo de monto | ✅ | Solo display, el monto del QR no varía |
| MpPaymentsSection es read-only, no crea órdenes | ✅ | Solo consume `getPosMpRecentPaymentsAction` |

---

## 8. Multi-sucursal

N/A — MP es a nivel tienda, no por sucursal. `storeId` es siempre el scope.

---

## 9. UX y estados de interfaz

| Check | Estado | Notas |
|-------|--------|-------|
| Loading state en drawer MP payments | ✅ | `OrderRowSkeleton` × 3 mientras `isPending` |
| Loading en mp-account (connect card, balance, payments) | ✅ | Suspense con skeletons para cada sección |
| Empty state cobros drawer | ✅ | Mensaje `mpEmpty` |
| Empty state tabla /mp-account | ✅ | `paymentsTable.empty` |
| Botón refresh en drawer MP payments | ✅ | `RefreshCw` con animate-spin |
| Feedback de error balance silencioso | ⚠️ | Balance null no muestra mensaje de error — usuario no sabe si falló o si no hay saldo |
| Sidebar "Cuenta MP" active state correcto | ✅ | Subsubsegment detection en `store-side-nav.tsx` |
| AdminCard MP: col-span-2 cuando está solo en fila | ✅ | `className="col-span-2 lg:col-span-1 xl:col-span-2"` |

---

## 10. Internacionalización (i18n)

| Check | Estado | Notas |
|-------|--------|-------|
| `store.sidebar.mpAccount` en es/en | ✅ | Confirmado en messages |
| `store.adminPanel.mercadopago.title/subtitle` en es/en | ✅ | Confirmado |
| `store.sales.pos.lastOrdersDrawer.mpSectionTitle` en es/en | ✅ | Confirmado |
| `store.sales.pos.lastOrdersDrawer.mpEmpty` en es/en | ✅ | Confirmado |
| Status de cobros en drawer POS usa strings crudos | ⚠️ | `{p.status}` hardcoded inglés en `pos-last-orders-drawer.tsx:89` — ver deuda técnica |
| `error.noConnection` key en spec nunca se usa | ⚠️ | Redirect eliminado; key puede existir pero no se renderiza |

---

## 11. Rendimiento y queries

| Check | Estado | Notas |
|-------|--------|-------|
| `find-user-pos-stores.data.ts`: select ampliado es mínimo | ✅ | Solo `owner.subscription.accountType` — un join liviano |
| No N+1 — subscription se trae en el mismo `findMany` | ✅ | Nested select en una sola query |
| `getPosMpRecentPaymentsAction` solo fetcha cuando el drawer se abre | ✅ | `useEffect([open])` |
| mp-account: balance y payments son fetches paralelos independientes (Suspense) | ✅ | RSC con Suspense boundaries separados |

---

## 12. Deuda técnica generada

| Ítem | Prioridad | Rama sugerida | Fix sugerido |
|------|-----------|---------------|--------------|
| Status de cobros MP en drawer POS usa string crudo en inglés | BAJA | `feature/pos-ux-polish` | Usar `t(\`status.${statusKey}\`)` con la misma lógica que `MpRecentPaymentsTable` |
| Balance null silencioso en mp-account — sin feedback de error | BAJA | `feature/mp-account-v2` | Mostrar card de error con retry button si balance falla |
| `error.noConnection` i18n key huérfana (nunca renderizada) | BAJA | `feature/mp-account-v2` | Remover key o reutilizarla si se reimplementa algún flujo de redirect |
| "Cuenta MP" sidebar siempre visible (spec decía solo si conectado) | BAJA | `feature/mp-account-v2` | Condicionar visibilidad a status CONNECTED desde la page (requiere threading del status al SideNav) |

---

## Resultado final

| Sección | Estado general | Issues abiertos |
|---------|---------------|-----------------|
| 0. Resumen ejecutivo | ✅ | — |
| 1. Doc vs Spec | ✅ | 2 desviaciones intencionales documentadas |
| 2. Auth y Permisos | ✅ | Sin issues |
| 3. Flujos principales | ✅ | Sin issues |
| 4. Edge cases | ✅ | Sin issues |
| 5. Lógica de negocio | ⚠️ | Status crudos en drawer POS |
| 6. Integridad de datos | ✅ | Sin writes, sin riesgo |
| 7. POS | ✅ | Sin issues |
| 8. Multi-sucursal | N/A | — |
| 9. UX | ⚠️ | Balance error silencioso |
| 10. i18n | ⚠️ | Status POS crudos, key huérfana |
| 11. Rendimiento | ✅ | Sin issues |
| 12. Deuda técnica | 4 ítems BAJA documentados | — |

**Decisión de merge:** ⚠️ Merge con deuda documentada — sin blockers de auth/datos, todos los issues son BAJA y están en backlog.
