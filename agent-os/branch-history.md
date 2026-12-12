# Historial de ramas y deuda técnica (archivo)

> Copia íntegra del `branch-plan.md` hasta el 2026-12-08, movida acá para no perder el historial de ramas (v0.66 a v0.105), los detalles de diseño y las tablas de deuda ya resueltas.
> **Lo que sigue abierto vive en `branch-plan.md`.** Varias tablas de este archivo figuran "Pendiente" y ya se resolvieron: no las uses como lista de pendientes.

---

# Branch Plan & Pending Items

Documento vivo: plan de ramas y deuda técnica acumulada durante el desarrollo.
Actualizar al abrir/cerrar cada rama.

> **Hoja de ruta al lanzamiento (noviembre de 2026):** ver `audits/launch-roadmap-2026-11.md`. Es un borrador compartido
> con Horacio: fases, responsables propuestos, decisiones abiertas y fechas tentativas.

---

## Estado actual — 2026-10-16

### Versión activa: v0.103.0 — dev estable (ver `audits/pending-review-2026-10-19.md` para el estado de pendientes)

**Última rama:** `fix/expiry-nav-permission` — ✅ mergeado a dev (v0.101.1)

**Ramas anteriores recientes:**
- `feature/navi-guide` → ✅ v0.101.0 — Página guía FAQ, hardening expiry (FOR UPDATE, guard rama archivada, guard stock no declarado), modelo AccountNotification, campana notificaciones header
- `fix/navi-bubble-lies` → ✅ v0.100.5 — Eliminados 4 mensajes/chips mentirosos de Navi (promesas de órdenes sin tool coverage)
- `feature/refund-polish` — ✅ mergeado a dev (v0.100.4)

#### Scope de `feature/refund-polish`

| Prioridad | Qué |
|-----------|-----|
| ALTA | `checkPosMpPaymentAction` retorna `mpPaymentId` del pago aprobado |
| ALTA | `MpDynamicQrBlock.onQrPaid(mpPaymentId)` — pasa el ID hacia arriba |
| ALTA | Form guarda `mpPaymentId` por fila de pago |
| ALTA | `createPosOrderAction`/service guarda `mpPaymentId` en `OrderPayment` |
| ALTA | Botón "Devolver" unificado — reemplaza `OrderMpRefundFetcher` + botón manual |
| ALTA | Dialog contextual: CASH→info, MP→API, CARD→info terminal, TRANSFER→pide alias |
| ALTA | Funciona para `COMPLETED` + `CANCELLED` (sin requerir cancelar primero) |
| MEDIA | TRANSFER: muestra alias del cliente si quedó guardado en `OrderPayment.metadata` |
| MEDIA | Mostrar `mpRefundId` en estado SUCCEEDED |
| MEDIA | Investigar bug "CASH en vez de MERCADOPAGO" en órdenes QR |
| BAJA | Persistir `OrderRefund.FAILED` (audit debt original) |
| BAJA | Diferenciar error 400 de MP (audit debt original) |
| BAJA | Analytics: verificar que revenue descuenta `OrderRefund.SUCCEEDED` |

Últimas ramas completadas (más recientes primero):
- `feature/mp-order-refund` → v0.99.1 — reembolso vía API MP post-cancelación: processMpRefundService, email del comprador como fallback (MEDIA-4), banner actualizado en CancelOrderDialog. Audit en `agent-os/audits/mp-order-refund.md`.
- `feature/new-styles` → v0.98.0 (compañero) — nuevo diseño industrial para listas (productos, órdenes, sucursales, empleados), card row components, store-card refactor, logo carousel, benefits section, team page
- `feature/mp-pos-media` → v0.97.9 — MEDIA/BAJA de MP+POS resueltos: badge comisión QR, tooltip (i) solo PRO/ENTERPRISE, branding SiMercadopago, atajo K → Cuenta MP en sidebar, pestaña "Cuenta MP" en sidebar de configuración, cobros MP en drawer Últimas ventas
- `feature/mp-pos-improvements` → v0.97.7 — QR payment detection por `externalReference`, checkout state persistido, tabs QR/Alias en POS, cancel warning para órdenes MP, balance card oculta si falla API
- `feature/mp-account-dashboard` → v0.97.0 (merge desde fix/pos-mp-qr-ux) — QR dinámico en POS completo, estado "esperando pago", POS store selector incluye stores de empleado
- `feature/fix-inventory-flux` → v0.94.0 (compañero) — nuevo diseño industrial (BlueprintFrame, DashboardModeToggle), `can_approve_batch_adjustments` en empleados/invitaciones, AI SDK v6
- `fix/social-login-guard` → v0.93.0 — fix Facebook env var (string 'false' truthy → strict `=== 'true'`); guard Google con `!== 'false'`

Últimas ramas completadas:
- `feature/brand-assets` → v0.92.0 — favicon, apple-icon, logo en emails (EmailHeader compartido, 23 templates), watermark flyer Satori, logo PDF facturas, limpieza boilerplate SVGs
- `feature/employee-lifecycle-polish` → v0.91.0 — email de baja al empleado, auto-renuncia con email al owner, botón "Renunciar" en fila propia, EMPLOYEE_UNKNOWN_NAME_FALLBACK
- `fix/employee-limit-race` → v0.90.0 — advisory lock por storeId en transacción Prisma para conteo+inserción atómica de invitaciones
- `fix/employee-offboarding-cleanup` → v0.89.0 — cancelar invitations PENDING al dar de baja empleado; non-owners solo pueden cancelar sus propias invitaciones
- `fix/branch-payment-methods-gate` → v0.88.0 — read actions de branch payments a can_manage_branches; card MP owner-only en /settings/payments
- `feature/mp-chargeback-dispute` → v0.87.0 — banner de contracargo en order detail, portal-redirect a mercadopago.com.ar/activities
- `feature/mp-account-dashboard` → v0.86.0 — panel de cuenta MP (balance + últimos cobros), RSC fetchers, página owner-only CONNECTED
- `fix/product-order-permission-props` + M1/M2 expiry → v0.85.0 — gates de UI por permiso: productos, order detail, expiry, employees
- `audit/ui-permissions-global` → v0.85.0 — auditoría UI permisos: 4 hallazgos, todos resueltos
- `feature/pos-payment-feedback` → v0.84.0 — QR polling + estados paid/expired + "Últimas ventas" drawer + shortcut L
- `feature/notifications-ui` → v0.83.0 — campana de cuenta (header global) + campana de tienda mejorada, AccountNotification model, hooks en invitaciones y billing
- `fix/employee-promotions-permission` → v0.77.3 — `can_manage_promotions` se ignoraba al aceptar invitación
- `fix/employee-decline-auth` → v0.77.4 — `declineInvitationAction` sin auth, email mismatch no verificado
- `fix/employee-accept-transaction` → v0.77.5 — `insertStoreEmployeeData` + `acceptStoreInvitationData` sin transacción
- `fix/employee-minor-cleanup` → v0.77.6 — N+1 en `removeEmployeeAction`, `resendInvitationAction` sin check de status, TS select gaps
- `fix/orders-list-auth` → v0.77.7 — `getStoreOrdersAction` y `getLastOrdersAction` sin auth
- `fix/orders-granular-permissions` → v0.77.8 — `can_create_orders`, `can_update_orders`, `can_process_refunds` en todas las order actions
- `fix/mp-webhook-signature` → v0.77.9 — webhook unificado `/api/mercadopago`, firma HMAC, chargebacks logeados
- `audit/mp-integration` → v0.77.9 — auditoría completa de integración MP
- `feature/mp-chargebacks` → v0.78.0 — emails de contracargo (orden → owner, billing → `LANZATE_ALERT_EMAIL`), emails de activación de suscripción (usuario + alerta interna), captura de IP y user-agent en signup (`users.signup_ip_address` / `users.signup_user_agent`)

**Acción pendiente post-deploy:** habilitar evento "Contracargos" en el portal MP → webhook `https://lanzate.app/api/mercadopago`. Configurar `LANZATE_ALERT_EMAIL=jiamafox@gmail.com` en Vercel si aún no está.

---

#### Qué se hizo en `feature/product-form-polish` (v0.72.0)
- Removido scope `BUNDLE` de sale events (schema + UI)
- Movido `tracksExpiry` toggle al Step 3 (Opciones), fuera de Configuraciones
- Warning suave de nombre duplicado (debounce 400ms, non-blocking, amarillo)
- `hasActiveCampaign` computado en query (reemplaza `isOnSale` en UI de cards) — combina `saleEventProducts` count + ALL_STORE scope
- Removido `isOnSale` de configurations-step y product-details-card
- `generateVariantCombinations`: stock default cambiado de `null` a `0` (tracking OFF, consistente con producto simple)
- Notice azul cuando `tracksExpiry=true && hasVariants=true` con link a /expiry
- Audit completo en `agent-os/audits/product-form-polish.md`

---

#### Qué se hizo en `feature/product-expiry-polish` (v0.66.0)
- UX rewrite de la tabla de vencimientos: status left-border, botón "+ Lote" primario, em-dash para código vacío, affordance de lápiz al hover, sub-header mejorado
- Fix AlertDaysEditor stepper: `onMouseDown` + `keepFocus()` para que − / + nunca disparen blur del input (incluso cuando el botón está disabled al llegar a min=1)
- Fix serialización RSC → Client: campos `Decimal` de Prisma convertidos a `Number()` antes de cruzar el boundary
- Sync de `VariantInventory` desde lotes en: creación, `approve-batch-adjustment` (PERDIDA_TOTAL + RENOVADO), `resolve-batch-hold`
- Fix formulario de edición: campo Stock carga valor real (suma de `VariantInventory`) en lugar de siempre "Sin límite"
- Campo Stock deshabilitado con tooltip + link "Ir a Vencimientos" + aviso amarillo cuando el producto trackea vencimiento
- `defaultVariantId` en `TrackedProductRow`: el dialog "Agregar lote" ahora pasa variantId correcto, cerrando el gap de `variant_id = null` para lotes nuevos
- Reconciliación SQL one-time: `variant_inventory` sincronizado desde lotes existentes (Coca Cola 40 → 100 uds)
- Badge de vencimientos movido de "Productos" a "Operaciones" en sidebar y topnav
- Botón "Desactivar" con guard `activeBatchCount > 0` en tabla de tracked products
- i18n completo en todos los componentes nuevos de expiry
- Interfaces y constantes movidas a `types/` y `constants/` respectivos

---

## Deuda técnica pendiente

### MercadoPago — ALTA ✅ Resuelto

| # | Problema | Estado |
|---|----------|--------|
| A1 | Token del vendedor en checkout | ✅ commit 0409dd49 |
| A2 | `MP_ORDERS_WEBHOOK_URL` → `MP_WEBHOOK_URL` | ✅ commit 0409dd49 |
| A3 | Comisiones reales: FREE=2%, PRO/ENTERPRISE=0% | ✅ en `commission.constants.ts` |

### Órdenes — ALTA (bloquea merge a producción)

| # | Problema | Rama | Prioridad |
|---|----------|------|-----------|
| 1 | `getStoreOrdersAction` sin auth — cualquier usuario puede listar órdenes de cualquier tienda | `fix/orders-list-auth` ✅ | 🔴 ALTA |
| 2 | Todas las order mutations (`createOrder*`, `cancelOrder`, `processRefund`) ignoran permisos granulares (`can_create_orders`, `can_update_orders`, `can_process_refunds`) — solo verifican acceso a la tienda | `fix/orders-granular-permissions` ✅ | 🔴 ALTA |

### Órdenes — MEDIA

| # | Problema | Rama | Prioridad |
|---|----------|------|-----------|
| 3 | Página `/new-sale` sin guard `can_create_orders` — empleado sin permiso ve la UI aunque la action lo bloquee | `fix/orders-granular-permissions` | 🟡 MEDIA |
| 4 | Webhook de MercadoPago sin verificación de firma (`x-signature` ignorado) — cualquiera puede simular un pago | `fix/mp-webhook-signature` | 🟡 MEDIA |

### Órdenes — BAJA (backlog)

| # | Problema | Rama | Notas |
|---|----------|------|-------|
| 5 | `createOrderRefundAction` con validaciones inline — debería usar schema Yup | `refactor/orders-refund-schema` | Deuda de consistencia |
| 6 | `getStoreOrdersAction` filtros sin validación Yup | `refactor/orders-filters-schema` | Deuda de consistencia |
| 7 | Órdenes creadas por ex-empleados sin indicador visual en UI | `feature/orders-employee-indicator` | UX — baja urgencia |
| 8 | `getOrderDetailAction` auth no auditado completamente | `fix/orders-granular-permissions` | Incluir en mismo fix que #2 |

---

### Empleados — MEDIA

| # | Problema | Rama | Prioridad |
|---|----------|------|-----------|
| 9 | Race condition en límite de empleados — dos invitaciones simultáneas en el último slot pueden pasar el límite | `fix/employee-limit-race` | 🟡 MEDIA |

---

### Auditoría global de visibilidad UI por permiso — MEDIA

La auditoría de empleados marcó como pendiente verificar si los botones de acción se ocultan/deshabilitan en la UI cuando el empleado no tiene el permiso correspondiente (las actions ya lo bloquean, pero la UI puede mostrarlo igual).

**Scope:** toda feature con permisos granulares.

| Feature | Elementos a auditar |
|---------|---------------------|
| Empleados | Invitar, Editar, Dar de baja |
| Productos | Crear, Editar, Eliminar, Activar/Desactivar |
| Órdenes | Crear orden, Cancelar, Procesar reembolso, Ver detalle |
| Vencimientos | Agregar lote, Aprobar ajuste, Resolver hold |
| Sucursales | Crear, Editar, Eliminar |
| Configuración | Editar info de tienda, Métodos de pago, Horarios |
| POS / MercadoPago | Estado vacío "sin medios de pago" sin link a Settings; QR dinámico solo visible si hay monto; UX general del checkout con MP conectado vs no conectado |

**Rama:** `audit/ui-permissions-global` → produce `agent-os/audits/ui-permissions-global.md` → de ahí salen fix branches por severidad.

**Cuándo:** después de cerrar los ALTA de órdenes. No bloquea nada porque las actions ya rechazan — es deuda de UX, no de seguridad.

### Empleados — BAJA ✅ Todo resuelto

| # | Problema | Estado |
|---|----------|--------|
| 11 | Sin email al empleado al ser dado de baja | ✅ `feature/employee-lifecycle-polish` v0.91.0 |
| 12 | Sin botón de renuncia voluntaria | ✅ `feature/employee-lifecycle-polish` v0.91.0 |
| 13 | Invitaciones PENDING no canceladas al dar de baja | ✅ `fix/employee-offboarding-cleanup` v0.89.0 |

---

### Expiry / Productos

### 1. Lotes viejos con `variant_id = null` — ✅ RESUELTO (audit/inventory-flux v0.95.0)
Migración `20261013000000_fix_null_variant_id_batches` aplica el UPDATE one-time. Correr `bunx prisma migrate dev` después del pull.

### 2. Página `/products/expiry` vieja (BAJA)
Antes del refactor existía `/stores/[subdomain]/products/expiry`. Debería redirigir a `/operations/expiry` o eliminarse. No rompe nada porque requiere navegación directa.

---

### Deuda técnica: convenciones sin verificar (anotada el 2026-11-13) — MEDIA

Salió de revisar las ramas de importación de productos (R-17) y de la etapa 14a de cajas: las reglas de `AGENTS.md` y de `agent-os/standards/feature-pipeline.md` se cumplen en lo nuevo, pero **nada las verifica** y el código existente tiene desvíos. Pendiente una rama que los revise todos juntos.

| Convención | Qué se vio | Estado |
|---|---|---|
| Prisma solo en `*.data.ts` | Unos 65 servicios usan la instancia directo: ventas (20), vencimientos (14), cajas (11), tiendas (7), productos (6), marketplace (3) y otros. Ninguna regla de ESLint lo impide. Aclarado en el estándar el 2026-11-13 | Abierto |
| Tipos en `types/`, constantes en `constants/`, esquemas en `schemas/` | En R-17 y en la 14a aparecieron interfaces, constantes y un esquema de Yup dentro de utils, componentes y acciones; se movieron. No se hizo un barrido de todo el repo | Abierto |
| Tipar el `tx` | 47 archivos usan `Prisma.TransactionClient` directo y 103 el alias `PrismaTransactionClient` (`@/features/global/types`). Unificar en el alias | Abierto |
| Un archivo `data` por función | Unas pocas carpetas agrupan varias (`cash-locks` 13, `close-cash-shift` 7, `update-store-invitation` 5). La regla no escrita: se agrupa por operación y entidad o por los pasos de un mismo flujo; una consulta suelta va sola (caso movido en la 14a) | Abierto: escribir la regla |
| Claves de error | Hay claves literales dentro de servicios (`'errors.employees.notFound'`) en vez de una constante de `constants/messages.ts` | Abierto |

**Alcance a definir al arrancar la rama** (acordado el 2026-11-13: lo definen Arturo y Horacio al empezar, y se hace al final de todo, después de cajas y del lanzamiento). Además de la tabla de arriba, revisar: textos fijos fuera de i18n y paridad de claves entre `messages/es.json` y `messages/en.json`; tipos e interfaces sueltos; constantes dentro de componentes; componentes y funciones demasiado largos; duplicaciones; y otras malas prácticas que se hayan filtrado. Cada punto con un **criterio medible** (por ejemplo, líneas por archivo o por función, cantidad de textos fijos por componente) para que el resultado sea una lista de casos y no una opinión.

**Rama propuesta:** `refactor/conventions-audit`. Orden: (1) escribir las reglas que hoy son implícitas; (2) una regla de ESLint (`no-restricted-imports` para la instancia de Prisma en `services/`, con una lista de archivos permitidos para lo existente) en la línea de `project_eslint_conventions_future`; (3) barrido por feature con búsquedas por `grep`; (4) sub-ramas por feature, sin mezclar con trabajo de funcionalidad. **Hablarlo con Horacio** antes: los servicios de ventas y de cajas son suyos.

### Deuda técnica: `matcher` de `proxy.ts` con la extensión sin escapar (anotada el 2026-11-27) — BAJA

En `proxy.ts` el `matcher` escribe `.*\.(?:svg|png|jpg|jpeg|gif|webp)$` dentro de un string con comillas simples, así que el `\.` queda como `.` (sin escapar). Efecto: cualquier camino que **termine** en esas letras, aunque no tenga punto (por ejemplo `/…/mipng`), queda fuera del proxy (sin locale ni control de sesión). La guía de Next 16 usa `\\.`. Salió de la revisión de la etapa 2b del traspaso de sesión (`agent-os/specs/2026-11-26-store-session-handoff/reviews/stage-2b-code-review-1.md`); ya existía antes de esa rama y no se tocó ahí. **Arreglo:** una rama propia, con un test que pruebe el `matcher` como lo convierte Next (`__tests__/features/auth/store-session/proxy-matcher.test.ts` ya tiene el método). **Hablarlo con Horacio** (`proxy.ts` es zona de autenticación).

## Ideas futuras anotadas durante desarrollo

### Tono de los mails de bienvenida e invitación (anotado 2026-11-15, de Arturo)

**Qué:** revisar el texto de los mails de bienvenida e invitación (`features/global/components/email-templates/`), que hoy suenan fríos y con rastro de texto generado: por ejemplo el mail "¡Bienvenido a Lanzate!" dice "Tu cuenta ha sido creada con el correo… Con Lanzate podés crear tu tienda online… — todo desde un solo lugar". El guion largo (`—`) en medio de la frase es de lo que "queda medio IA".
**Hacia dónde:** más calidez y sensación de equipo, por ejemplo "Nos alegra recibirte a Lanzate", "Desde el equipo de Lanzate…", un tono familiar que transmita que hay personas contentas de recibir usuarios nuevos, y que la plataforma está pensada tanto para quien empieza como para quien ya trabaja en el rubro desde hace años. Sacar los guiones largos de los textos.
**Cuándo:** al final, **después de terminar todas las fases de cajas y el lanzamiento**. No es urgente.
**Quién:** solo Arturo. Horacio no tiene que intervenir.
**Nota:** cuando se haga, revisar de paso el resto de los mails de la app (confirmación de cuenta, invitación, comprobante de cierre de caja) con la misma vara.

### Precios diferenciados por método de pago ("precio efectivo")

Idea: cuando el vendedor quiere que el precio varíe según el medio de pago,
poder mostrar en la tienda online el precio base (efectivo/transferencia)
y el precio con MP (precio base + recargo). Similar al "precio en efectivo"
que usan muchos comercios argentinos.

Casos de uso:
- Tarjeta de producto muestra "Efectivo $10.000 / Con MP $10.500"
- Vendedor no sube precios manualmente — el recargo configurado se aplica visualmente en la grilla

Hoy el recargo solo se muestra en el checkout (al seleccionar el método de pago).
La nueva funcionalidad lo mostraría desde la card del producto o al menos en el resumen del carrito antes de llegar al checkout.

**Rama sugerida:** `feature/mp-precio-efectivo`
**Dependencia:** primero `feature/mp-commission-transparency` (mostrar comisiones al vendedor)

---

### Lote inicial en formulario de creación de producto
Al activar `tracksExpiry`, aparece sección colapsable "Lote inicial (opcional)" en el step de Config/Opciones, sin salir a Operaciones. Elimina el 90% de la fricción actual.
```
[✓] Seguimiento por vencimiento
  ┌─ Lote inicial (opcional) ────────────────────┐
  │  Cantidad   Fecha vencimiento    Código lote  │
  └──────────────────────────────────────────────┘
```

### Badge de vencimiento próximo en POS
Para productos con `tracksExpiry = true` y lotes near-expiry, badge discreto en el item del POS. Solo visual — la deducción FIFO ya ocurre automáticamente. Ayuda al empleado a priorizar la rotación física.

---

## Prioridad de ramas acordada — flujo MP + auditoría

1. `audit/ui-permissions-global` → fix branches por severidad ✅ v0.85.0
2. Análisis OAuth scopes MP ✅ — `/v1/collections/search` disponible con token actual
3. `feature/mp-account-dashboard` ✅ v0.86.0
4. `feature/mp-chargeback-dispute` + `feature/mp-point` — pendiente (hardware + decisión de diseño)

### Próxima prioridad sugerida
- Ver sección **Deuda técnica — Pendiente de ramas recientes** antes de avanzar con nueva feature
- `fix/quota-calibration` o `fix/product-expiry-auth` — ver deuda MEDIA acumulada
- `feature/navi-context-persistence` — chat Navi en Zustand global, selector de tienda desde /dashboard, contexto empleado
- `feature/fast-product-entry` — carga masiva productos: nombre+precio+stock+Enter, lista acumulativa, batch create

---

## Historial de ramas completadas

| # | Rama | Estado | Notas |
|---|------|--------|-------|
| — | `feature/product-expiry-polish` | ✅ v0.66.0 | |
| — | `feature/product-form-polish` | ✅ v0.72.0 | Form polish: BUNDLE, expiry en step 3, duplicate warning, isOnSale → hasActiveCampaign |
| — | `feature/product-form-ux-v1` | ✅ v0.74.0 | Tag input, status visible, auto-fill lote, hint global, UX polish |
| — | `feature/barcode-lookup` | ✅ v0.75.0 | Scan código de barras → pre-llena nombre/marca/descripción/imagen/SEO/barcode |
| — | `fix/employee-promotions-permission` | ✅ v0.77.3 | `can_manage_promotions` ignorado al aceptar invitación |
| — | `fix/employee-decline-auth` | ✅ v0.77.4 | `declineInvitationAction` sin auth + email mismatch |
| — | `fix/employee-accept-transaction` | ✅ v0.77.5 | Accept invitation sin transacción atómica |
| — | `fix/employee-minor-cleanup` | ✅ v0.77.6 | N+1, resend sin check de status, TS select gaps |
| — | `feature/product-categories` | ⏸ Diferida | Stub intencional — sin caso de uso definido. No implementar hasta que haya contenido real. |
| — | `audit/inventory-flux` | ✅ v0.95.0 | Migración null_variant_id, BlueprintFrame, DashboardModeToggle, can_approve_batch_adjustments |
| — | `fix/social-login-guard` | ✅ v0.93.0 | Facebook env var, Google opt-out guard |
| — | `feature/fix-inventory-flux` | ✅ v0.94.0 (compañero) | Diseño industrial, AI SDK v6, TS fixes |
| — | `feature/mp-account-dashboard` | ✅ v0.86.0–v0.97.0 | Panel MP balance+cobros, QR dinámico POS, store selector empleados |
| — | `feature/navi-reliability-v1` | ✅ v0.65.0 | Tests manuales pendientes |
| — | `feature/mp-pos-improvements` | ✅ v0.97.7 | ALTA items: QR detection, checkout state, QR/Alias tabs, cancel warning MP, balance card |
| — | `feature/mp-pos-media` | ✅ v0.97.9 | MEDIA/BAJA deuda: badge comisión QR, tooltip (i), branding SiMercadopago, K shortcut Cuenta MP, cobros en drawer, grid fix |
| — | `feature/new-styles` | ✅ v0.98.0 (compañero) | Nuevo diseño industrial para listas, card row components, store-card, logo carousel, benefits section, team page |
| — | `feature/mp-order-refund` | ✅ v0.99.1 | Refund vía API MP post-cancelación, email fallback comprador, banner CancelOrderDialog actualizado |
| — | `feature/refund-polish` | ✅ v0.100.4 | Botón "Devolver" unificado por método (MP API / manual), hints CARD/TRANSFER, cancel bloqueado en COMPLETED |
| — | `fix/navi-bubble-lies` | ✅ v0.100.5 | Eliminados mensajes/chips engañosos de Navi que prometían capacidades de órdenes inexistentes |
| — | `feature/navi-guide` | ✅ v0.101.0 | Guía FAQ, hardening expiry (FOR UPDATE, guards), AccountNotification model, campana header |
| — | `fix/expiry-nav-permission` | ✅ v0.101.1 | `canSeeExpiry` incluye `can_approve_batch_adjustments`; fix import prisma en expiry data |
| — | `fix/orders-list-auth` | ✅ v0.77.7 | `getStoreOrdersAction` sin auth |
| — | `fix/orders-granular-permissions` | ✅ v0.77.8 | Permisos granulares en todas las order actions |
| — | `fix/mp-webhook-signature` | ✅ v0.77.9 | Webhook unificado + firma HMAC + chargebacks |
| — | `audit/mp-integration` | ✅ v0.77.9 | Auditoría completa: `agent-os/audits/mp-integration.md` |
| 1 | `fix/mp-redirect-checkout-split` | ✅ Aplicado (0409dd49) | Token del vendedor + marketplace_fee ya funcionan. MP_WEBHOOK_URL correcto. Comisiones: FREE=2%, PRO/ENTERPRISE=0% |
| 2 | `feature/mp-chargebacks` | ✅ v0.78.0 | Emails contracargo + activación suscripción + IP signup |
| 3 | `feature/mp-connection-status-alerts` | ✅ v0.80.0 | Badge/email para NEEDS_REAUTH — banner en dashboard + email al owner |
| 4 | `feature/mp-commission-transparency` | ✅ v0.81.0 | Muestra comisión Lanzate en MercadoPagoConnectCard cuando CONNECTED (2% FREE, sin comisión PRO) |
| 5 | `feature/mp-qr-dinamico` | ✅ v0.82.0 | QR de cobro en POS — cliente escanea con app MP y paga al instante |
| 5 | `feature/mp-point` | Pendiente | Integración con terminal física MP Point para cobros con tarjeta presencial |
| 6 | `feature/barcode-cache` | ✅ v0.77.0 | Tabla `BarcodeCache` en Prisma. Lookup → guarda hit en cache |
| 5 | `feature/notifications-ui` | Pendiente | Bell de tienda (vencimientos, órdenes, stock crítico) movido a StoreHeaderToolbar + `AccountNotification` en Prisma (eventos de empleados, plan, suscripción) + bell global en PrivateHeader |
| 6 | `feature/navi-context-persistence` | Pendiente | Chat state en Zustand global + selector de tienda desde /dashboard + contexto empleado |
| 7 | `feature/navi-knowledge-v1` | Pendiente | FAQ/guía in-app en system prompt. Recién aquí, cuando UX de la app esté fija |

---

---

## Detalle: Product Form UX v1 (`feature/product-form-ux-v1`)

**Por qué:** El formulario de creación acumuló decisiones de distintas épocas y ya se nota en el uso. Hay 9 ítems de deuda UX documentados en el audit. Esta rama los cierra y sienta las bases para la creación rápida (quickcreate).

**Contexto clave del audit (`agent-os/audits/product-form-polish.md`):** el mayor problema no es un bug sino flujo mental — el Step 3 mezcla tipo de producto, vencimientos y precio/stock/sku en la misma pantalla, lo que confunde al usuario sobre qué decidir primero.

### Alcance de la rama

#### 🔴 Crítico — fix en esta rama
| Item | Dónde | Qué hacer |
|------|-------|-----------|
| Validación prematura de precio | `options-variants-step.tsx` | Mostrar "El precio es obligatorio" solo después del primer blur o intento de avanzar, no al entrar al step |
| Placeholder engañoso en valores de variantes | `options-variants-step.tsx` | Cambiar "Ej: S, M, L o Rojo, Azul" a "Ej: S" (singular). El campo acepta UN valor, no lista |
| Input de valores de variantes: convertir a tag input | `options-variants-step.tsx` | Enter crea un chip/badge y limpia el campo para el siguiente. Elimina la necesidad de clickear "+ Agregar valor" por cada valor |

#### 🟡 Mejora visual — ordenar la experiencia
| Item | Dónde | Qué hacer |
|------|-------|-----------|
| "Control de vencimientos" parece un tercer tipo de producto | `options-variants-step.tsx` | Separarlo con un divider o línea `"─── Opciones adicionales ───"` para que quede claro que es un toggle independiente, no una opción de tipo |
| Status del producto enterrado en "Avanzado" | `basic-info-step.tsx` | Mover el selector de Status (Borrador/Activo) fuera del collapsible, o agregar un hint visible: "El producto se crea como Borrador. Podés cambiarlo aquí." con link al campo dentro del collapsible |
| "Avanzado (próximamente)" ocupa espacio sin valor | `basic-info-step.tsx` | Remover hasta que la feature esté lista |
| `trackInventory` en Step 5 desconectado del stock en Step 3 | `configurations-step.tsx` / `options-variants-step.tsx` | Opción A: mover el toggle de `trackInventory` al Step 3 junto al campo de stock. Opción B: si `trackInventory=false` en Step 5, ignorar el valor de stock ingresado (o mostrarlo como N/A). **Preferir opción A.** |
| "Volver al menú" y "Volver" juntos | `create-product-form-content.tsx` | Colapsar "Volver al menú" a solo ícono (← menú) o quitarlo en steps intermedios |
| `image/jpeg` + `image/jpg` duplicados en uploader | Media upload component | Deduplicar, mostrar solo "JPG, PNG, WebP" |

#### 🟢 Cleanup de deuda técnica (aprovechar la rama)
| Item | Dónde | Qué hacer |
|------|-------|-----------|
| `isOnSale` campo muerto | `get-products.data.ts`, `CREATE_PRODUCT_INITIAL_VALUES`, `GetProductsFilters` | Remover de tipos de filtros y valores iniciales. El campo en Prisma se puede dejar hasta una migration dedicada. |
| Dimensiones 0.00 sin indicar opcionalidad | `product-type-step.tsx` (Step 4) | Agregar "(opcional)" al label o placeholder; considerar si omitir el step para usuarios que no hacen envíos |

### Lo que NO entra en esta rama
- **Modo quickcreate / form colapsado**: es una feature nueva, no deuda. Va a su propia rama (`feature/product-quickcreate`) después.
- Cambios de schema Prisma o migraciones.
- Tocar el flujo de edición (solo creación).

### Estimación
Rama pequeña-media: 8–10 archivos tocados, todos en `features/products/components/create-form/`. Sin cambios de schema ni actions nuevas.

---

## Detalle: Product Quickcreate (`feature/product-quickcreate`) — POST v1 UX

**Por qué:** El 80% de los productos de un negocio típico son "nombre + precio". El form de 5 steps es poderoso pero lento para el caso más común.

**Idea:** Botón "Agregar rápido" que abre un mini-formulario inline (3 campos: nombre, precio, foto opcional). Crea el producto en borrador en 1 click. El form completo de 5 steps sigue para el caso avanzado.

```
┌─ Agregar producto rápido ──────────────────────────┐
│  Nombre:  [__________________________]  📷         │
│  Precio:  $ [________]   Stock: [___]  □ Ilimitado │
│                                    [Crear borrador] │
└────────────────────────────────────────────────────┘
```

Esto + edición inline desde la lista de productos elimina el 90% de la fricción para un comerciante cargando su catálogo por primera vez.

---

## Backlog completo — features diferidas

### Navi / IA
| Feature | Rama sugerida | Notas |
|---------|--------------|-------|
| Navi context persistence | `feature/navi-context-persistence` | Chat state en Zustand, selector de tienda desde /dashboard, contexto empleado |
| Navi knowledge base | `feature/navi-knowledge-v1` | Ver detalle completo más abajo |
| WhatsApp QR pre-fill | `feature/whatsapp-qr-prefill` | QR pre-carga subdomain en mensaje inicial para que el bot arranque con contexto de tienda |
| WhatsApp B2C chatbot | — (análisis previo) | Chatbot de pedidos conversacionales. Analizar valor vs tienda pública antes de encarar |

### Productos
| Feature | Rama sugerida | Notas |
|---------|--------------|-------|
| Barcode lookup al crear producto | `feature/barcode-product-lookup` | ZXing ya está. Stack: Open Food Facts → Open Beauty Facts → UPCitemdb → ez-catalog. Códigos ARG (779*): ez-catalog primero. Límites: 30 lookups/mes plan free, ilimitado en paid. Ver detalle completo más abajo |
| Carga masiva de productos (fast-entry) | `feature/fast-product-entry` | Modal: nombre → precio → stock → Enter → siguiente. Lista acumulativa revisada antes del batch. Soporte de barcode scan para pre-llenar. |
| Crop no destructivo V2 | `feature/nondestructive-crop-v2` | Guardar coordenadas de crop (x, y, w, h, scale) en vez de imagen croppeada. Ya hay groundwork. Ideas extra: frame libre, bg-removal, CDN cropping |
| ESLint conventions V1 | `feature/eslint-conventions` | Reglas AST custom para button/input nativos, types inline, constantes. Sesión conjunta con compañero senior |

### Órdenes y ventas
| Feature | Rama sugerida | Notas |
|---------|--------------|-------|
| QUOTE → OPEN conversion | `feature/orders-quote-flow` | Nueva action con reserva de stock. Para negocios con presupuestos previos a confirmar |
| Restock selectivo por ítem al cancelar | `feature/orders-selective-restock` | Al cancelar orden, elegir qué ítems restockear. Útil con muchos SKUs |
| CSV export de órdenes | `feature/orders-csv-export` | Básico para contabilidad. Rama pequeña |
| Internal notes en órdenes | `feature/orders-internal-notes` | Notas operativas internas, no visibles al cliente |
| /my-orders como tab en perfil | `feature/account-my-orders` | Historial del cliente bajo ProfileAdminSidebar |
| Unclaim de órdenes | `feature/orders-unclaim` | Liberar una orden reclamada (edge case operativo) |
| Reembolso parcial por ítem | `feature/refund-partial-items` | Selector de ítems a reembolsar. V1 de refund-polish asume reembolso total del método de pago. Requiere UI de selección + lógica de prorate para órdenes con múltiples métodos |
| TRANSFER: capturar alias del cliente en checkout | `feature/refund-polish-v2` | Cuando el método es TRANSFER, pedir alias/CBU del cliente al momento del pago (no solo al refund). Se guarda en OrderPayment.metadata para pre-llenar el dialog de devolución |

### MercadoPago — integraciones pendientes

**Webhook unificado:** `https://lanzate.app/api/mercadopago` — ruta a billing (sin `user_id`) o marketplace orders (con `user_id`). Secret: `MP_WEBHOOK_SECRET` en Vercel.
Eventos habilitados en portal MP: ✅ Pagos (legacy) + ✅ Planes y suscripciones + ✅ Contracargos (habilitar en portal MP post-deploy de v0.78.0).

| Feature | Rama sugerida | Notas |
|---------|--------------|-------|
| Contracargos con notificación al owner | `feature/mp-chargebacks` ✅ | Email al owner del local + alerta interna a `LANZATE_ALERT_EMAIL`. Badge en dashboard → diferido a `feature/notifications-ui` |
| Contracargos — UI de disputa | `feature/mp-chargeback-dispute` | Estudiar: ¿ofrecemos el flujo de disputa dentro de Lanzate (action + formulario), o botón que lleva al portal MP donde ocurre el reclamo? Decidir antes de encarar |
| QR Dinámico en POS | `feature/mp-qr-dinamico` | Genera un QR de cobro desde el POS; el cliente lo escanea con la app MP. Elimina el "mandame el alias" presencial |
| MP Point (terminal física) | `feature/mp-point` | Integración con lector de tarjetas MP Point vía Bluetooth. Para negocios con mostrador físico. **IMPORTANTE:** si se implementa, debe ser método `MP_POINT` separado (no reusar `CARD`) — así el refund puede llamar la API de MP con el mpPaymentId almacenado. Hoy `CARD` = cualquier terminal independiente sin API. |
| Split de comisión de plataforma | `feature/mp-split` | Divide automáticamente cada pago entre el vendedor y Lanzate. Requiere definir modelo de comisión antes de encarar |
| POS payment feedback | `feature/pos-payment-feedback` | Ver detalle completo más abajo |
| MP account dashboard | `feature/mp-account-dashboard` | Ver detalle completo más abajo — requiere análisis previo de sync strategy |

### Analytics
| Feature | Rama sugerida | Notas |
|---------|--------------|-------|
| Analytics V2 | `feature/store-analytics-v2` | Category breakdown widget (top 5 + donut), side-by-side branch comparison, PDF report con gráficos y branding |

### Tienda y configuración
| Feature | Rama sugerida | Notas |
|---------|--------------|-------|
| Opening hours UX | `feature/opening-hours-ux` | Wheel picker de horarios, validación de overlaps, copy-schedule entre días |
| Payment methods avanzado | `feature/payment-methods-advanced` | Marcas de tarjeta, QR upload, WhatsApp como método, visibilidad por canal (POS vs tienda pública) |

### Infraestructura
| Feature | Rama sugerida | Notas |
|---------|--------------|-------|
| Recuperación de legales | `feature/legal-recovery` | Contenidos de tabla `Legal` perdidos en reset de DB. Revisar git history/backups app vieja. Si no se recuperan: recrear TyC + Privacidad, evaluar migrar a archivos .md en repo para evitar pérdidas futuras. |
| Legal content i18n | `feature/legal-i18n` | Columna `locale` en tabla de legal content para multi-idioma |
| GDPR anonymization | `feature/gdpr-anonymization` | `cleanup_user_references()` y `cleanup_expired_retention()` — pendiente antes de expansión a mercados con GDPR |
| BatchAdjustmentType `CARGA_ERRONEA` | próxima rama que toque Prisma | Nuevo tipo de ajuste para cuando se activó seguimiento por error. Sin `costAmount`. Cierra los lotes con historial limpio y habilita desactivar tracking. Actualmente el flujo es: reportar con PERDIDA_TOTAL escribiendo motivo en el campo `reason`. |

### Pre-lanzamiento
| Feature | Rama sugerida | Notas |
|---------|--------------|-------|
| Waitlist de pre-lanzamiento | `feature/waitlist-signup` | Landing o sección con form de email → tabla `WaitlistEntry (email, createdAt, locale)` → admin view con lista + trigger de bulk email (Resend) al lanzar. Sin auth para registrarse. Oportunidad: QR WhatsApp podría apuntar al waitlist. |

---

## Detalle: Navi Knowledge Base / In-App FAQ (`feature/navi-knowledge-v1`)

**Por qué:** La app no tiene FAQ ni guía de usuario. Navi puede cubrir ese rol: explicar cómo usar Lanzate Y ofrecer ejecutar la acción en la misma conversación ("¿querés que lo haga yo?"). La documentación vive junto al asistente y se puede extender con el tiempo.

### Paso 1 — Knowledge base en system prompt
- Agregar sección "Guía de Lanzate" a `build-system-prompt.service.ts`
- Cubrir los 10–15 casos más preguntados: habilitar vencimiento, cargar productos, gestionar sucursales, configurar métodos de pago, ver estadísticas, etc.
- Formato: mini-guías en texto estructurado, sin URLs hardcodeadas
- El system prompt crece pero es asumible para 10–15 FAQs

### Paso 2 — Oferta contextual de acción
- Instrucción en system prompt: si el usuario pregunta cómo hacer algo que Navi puede ejecutar (crear producto, editar precio, etc.), al final de la explicación preguntar: *"Si querés, podés decirme los datos y lo hago por vos — nombre, precio y stock son suficientes para empezar."*
- No ejecutar sin datos concretos del usuario; solo ofrecer.

### Versión futura (post-MVP)
- **RAG**: recuperar fragmentos relevantes de documentación completa sin saturar el system prompt
- **Links a secciones de UI**: mostrar rutas reales si se resuelve el hardcoding
- **Docs dinámicos**: base de conocimiento editable desde DB o CMS sin tocar código

---

## Detalle: Barcode Lookup (`feature/barcode-product-lookup`)

Stack de APIs en orden de fallback:

| # | API | Costo | Key | Límite | Cubre |
|---|-----|-------|-----|--------|-------|
| 1 | Open Food Facts | Gratis | No | Sin límite | Alimentos/bebidas global + ARG |
| 2 | Open Beauty Facts | Gratis | No | Sin límite | Cosméticos/cuidado personal |
| 3 | UPCitemdb | Gratis 100/día | Sí (gratis) | 100/día, 6/min | General global (495M+ productos) |
| 4 | ez-catalog (Huggian) | 50/mes gratis | Sí (gratis) | 50/mes | Argentina no-alimenticio |

**Lógica de fallback:**
- Códigos EAN-13 que arrancan en `779` (prefijo ARG) → ez-catalog primero, luego Open Food Facts
- Resto → Open Food Facts → Open Beauty Facts → UPCitemdb → ez-catalog

**Modelo de costos Lanzate:**
- Plan free: 30 lookups/mes por cuenta
- Planes paid: ilimitado (UPCitemdb 100/día cubre bien; ez-catalog paid ~$10-20 USD/mes a escala)

**Descartados:** Go-UPC (pago), BarcodeNest (menos datos), Barcodelookup.com (pago), Brocade.io (archivado dic 2025), EcomSource (10/día sandbox).

**Cobertura ARG:** Open Food Facts cubre marcas masivas (Arcor, Mastellone, Molinos) pero débil en marcas chicas sin código GS1 oficial. ez-catalog es el único con foco local real para no-alimenticios argentinos.

---

---

## Detalle: Barcode Cache (`feature/barcode-cache`)

**Por qué:** Los lookups de la cadena de APIs cubren bien alimentos y productos internacionales, pero los productos argentinos locales (Magistral, Magiclick, CERIUM, etc.) quedan sin cobertura. Construir una base propia con los datos que ya pasan por la app es gratis y mejora con cada carga.

**Mecánica:**
- Cuando la cadena de APIs retorna un hit → guardar en `BarcodeCache` (upsert, no duplicar)
- Al inicio del lookup → consultar `BarcodeCache` primero
- Con el tiempo: la cache acumula los productos que ya buscaron otros comercios de Lanzate

**Scope:**
1. Migración Prisma: tabla `BarcodeCache` (barcode PK, name, brand, description, imageUrl, quantity, source, updatedAt)
2. `find-barcode-cache.data.ts` — lookup por barcode
3. `save-barcode-cache.data.ts` — upsert
4. Actualizar `lookupBarcodeService`: cache first → APIs → save on hit
5. `lookup-barcode.action.ts` no cambia (el service lo absorbe todo)

**Lo que NO entra en esta rama:**
- Guardar datos de productos creados manualmente (riesgo de datos sucios; próxima iteración)
- UI para administrar la cache
- Rate limiting por tienda (el lookup ya es server action, no hay riesgo de abuso directo)
- Sugerencia de precios de otros locales (ver `feature/price-intelligence` abajo)

**Estimación:** ~60-80 líneas nuevas + 1 migración Prisma. Rama pequeña.

### Privacidad / legal — RESUELTO

El cache almacena **datos de producto** (EAN, nombre, marca, presentación), no datos de usuarios ni de precios. Son datos de catálogo público, equivalentes a lo que devuelve Open Food Facts o SEPA.

- Compartir entre tenants: ✅ sin problema. Un EAN es un identificador de producto, no de cliente.
- Opt-out vs opt-in: **opt-out implícito es correcto**. El usuario que escanea un código de barras usa el lookup para su propio beneficio; que el resultado se guarde para mejorar la cobertura de toda la plataforma es un beneficio colateral alineado con el producto. No hay datos personales en juego.
- TOS: aclarar en los TOS que la plataforma puede usar datos de catálogo de productos en forma agregada y anonimizada para mejorar el servicio. Esto es estándar en cualquier SaaS con funciones compartidas.

### SEPA como seed (opcional, post-implementación)

**SEPA (Precios Claros)** — dataset oficial del gobierno argentino (~70K+ productos de supermercados). Útil para sembrar la cache con productos masivos argentinos desde el inicio.

**Estructura de `productos.csv` (separador: `|`):**
| Campo SEPA | Mapea a `BarcodeCache` |
|-----------|------------------------|
| `id_producto` | `barcode` (EAN-13) |
| `descripcion` | `name` |
| `marca` | `brand` |
| `presentacion` | `quantity` |

No tiene `imageUrl` ni `description` extendida — solo nombre/marca/presentación.

**Modo de uso:** Script one-time (o periódico) de seed que:
1. Descarga el ZIP del día desde `https://datos.produccion.gob.ar/dataset/sepa-precios`
2. Extrae y parsea `productos.csv` con `|` como separador
3. Upsert en `BarcodeCache` con `source: 'sepa'`

Esto da cobertura de base para marcas argentinas masivas sin esperar a que los clientes las escaneen.

**Decisión:** El seed de SEPA va en una sub-tarea o script separado dentro de la misma rama, no es parte del flujo de lookup en tiempo real.

### Sugerencia de precios (diferida → `feature/price-intelligence`)

Mostrar "otros locales cobran entre $X y $Y" implica exponer datos financieros de clientes. Requiere: anonimización, opt-in explícito, mínimo N locales antes de mostrar el rango. Va en rama propia cuando haya tracción suficiente.

---

---

## Detalle: POS Payment Feedback (`feature/pos-payment-feedback`)

**Por qué:** El vendedor genera el QR en el POS, el cliente escanea y paga, pero el POS no da ninguna señal de confirmación. El vendedor tiene que ir a otra pantalla o mirar el celular para saber si llegó el pago. Además, para pagos por alias/transferencia, no hay forma de verificar desde el POS sin salir.

### Alcance

#### 1. Auto-detección de pago en QR block (polling)
- Tras generar el QR, el `MpDynamicQrBlock` inicia polling al server action `checkPosMpPaymentAction(storeId, preferenceId)` cada ~4 segundos
- El action consulta la MP Merchant Orders API: `GET /merchant_orders?preference_id={id}`
- Cuando el status es `paid` (total_amount == paid_amount): reemplazar el QR por un check verde + toast `"¡Pago recibido! $X"` + opción "Limpiar carrito"
- Cancelar polling si el monto cambia (se edita el carrito) o se cierra el drawer
- Timeout de polling: ~5 minutos, luego mostrar mensaje "El QR expiró — generá uno nuevo"

#### 2. "Últimas ventas" drawer en POS
- Botón en el header del POS (ícono `ClipboardList` o similar)
- Drawer con las últimas 10–15 ventas confirmadas del día (cualquier método)
- Muestra: hora, total, método de pago, estado
- Permite al vendedor verificar si llegó una transferencia/alias sin salir del POS
- Read-only; sin paginación en V1

#### 3. Historial de transacciones visible desde el drawer
- Extiende el punto 2: además de las ventas del POS, mostrar pagos recibidos por **cualquier canal** del día (incluyendo alias/transferencia registrados manualmente)
- Requiere que la orden tenga `payment_method` registrado al crear — ya existe en el schema

### Lo que NO entra
- WebSockets o Server-Sent Events (el polling es suficiente para V1)
- Notificaciones push al celular del vendedor
- Sincronización con el saldo real de la cuenta MP (ver `feature/mp-account-dashboard`)

---

## Detalle: MP Account Dashboard (`feature/mp-account-dashboard`) — requiere análisis previo

**Por qué:** El vendedor conecta su cuenta MP para cobrar, pero desde Lanzate no puede ver si le llegó una transferencia por alias, cuánto tiene de saldo, ni sus últimos movimientos. Hoy tiene que abrir la app de MP por separado.

**Tenemos:** el token OAuth del vendedor guardado (`mp_access_token` encriptado). Lo usamos para generar preferencias de pago. **No usamos las APIs de cuenta.**

### MP APIs disponibles con el token del vendedor

| API | Qué devuelve |
|-----|-------------|
| `GET /v1/account/balance` | Saldo disponible y pendiente |
| `GET /v1/collections/search?status=approved` | Pagos recibidos (cobros) |
| `GET /v1/money_transfers` | Transferencias salientes |
| `GET /v1/account/movements` | Todos los movimientos (depende del scope OAuth) |

### Decisión de arquitectura pendiente: pull vs sync

| Estrategia | Pros | Contras |
|-----------|------|---------|
| **Pull en tiempo real** (API call al abrir el panel) | Simple, sin Prisma extra, siempre fresco | Latencia al abrir; falla si token expirado; rate limits MP |
| **Sync periódico en DB** (cron + tabla `MpTransaction`) | Rápido al abrir; histórico propio; offline | Complejidad de sync; datos pueden quedar desactualizados; migración Prisma |

**Recomendación:** empezar con pull en tiempo real (V1) — más simple, sin migraciones. Si la latencia es problema, agregar cache corto (TTL 60s) en la siguiente iteración.

### Scope sugerido V1
- Panel "Cuenta MP" dentro de la configuración de tienda (junto a `MercadoPagoConnectCard`)
- Muestra: saldo disponible, últimos 10 movimientos, indicador de pagos del día
- Accede en tiempo real via token del vendedor
- Requiere analizar los scopes OAuth actuales — ¿el token que pedimos incluye `read_movements`?

### Análisis pendiente antes de arrancar
1. Verificar qué scopes OAuth pide actualmente Lanzate al conectar MP
2. Confirmar si `GET /v1/account/movements` está disponible con el scope actual
3. Si faltan scopes: hay que pedir re-autorización a los vendedores ya conectados (UX delicada)
4. Evaluar si el rate limit de MP (por token) es compatible con el uso esperado

**Bloqueante:** sin análisis de scopes OAuth, no se puede implementar. Abrir como tarea de investigación antes de la rama.

---


---

## Plan de ramas — pendientes verificados (2026-10-19)

Fuente: `agent-os/audits/pending-review-2026-10-19.md`. Orden de ejecución:

| # | Rama | Cubre | Estado |
|---|------|-------|--------|
| 1 | `fix/storefront-fake-reviews` | Rating falso 4.5/23 en página pública de producto; "Cargar más" que no hacía nada; email de reviewers expuesto al cliente | ✅ v0.103.2 |
| 2 | `fix/expiry-batch-validation` (incluye pos-drawer-i18n) | Lote para producto sin `tracksExpiry` ✅; `p.status` crudo en drawer POS (B8) ✅; enable/disable tracking sin service y key `error.noConnection` (B11) ya estaban resueltos | En curso |
| 3 | `refactor/global-components-sweep` | `<button>` (64), `<input>` (24), `<select>`/`<textarea>` (13) nativos → globales; revisar `features/shadcn/` (bottom-menu, dynamic-toolbar, discover-button) | Auditoría hecha: `audits/global-components.md` (sub-ramas 3a–3l). 3a ✅ v0.103.4, 3b ✅ v0.103.5, 3c ✅ (v0.104.1, 4 tandas) |
| 3m | `refactor/industrial-table-shared` | Globals `IndustrialTableHeader` / `IndustrialTableRow` (junto a `IndustrialTableShell`); 10 cabeceras y 10 filas migradas (empleados, invitaciones, productos, órdenes, sucursales, activity-log, vencimientos x2, billing, mis órdenes); borrados los 14 `{false && …}` y los componentes huérfanos `DashboardHeader`, `StorePageHeader`, `ProfilePageHeader`. **No toca la tienda pública** (`tienda.lanzate.app`, el compañero le dará otro estilo) | En curso |
| 3n | `refactor/industrial-badges` | `Badge` global con estética industrial (opción A elegida: rectángulo, mono en mayúsculas, punto cuadrado de estado en success/danger/warning/info). Variants nuevos `primary`, `violet`, `teal`. Mapas de color de empleados, campañas, activity-log, pagos, suscripción y MP pasaron a variants (sin clases `bg-*-100` sueltas). Billing, marketplace y POS pasaron del Badge de shadcn al global. **No toca la tienda pública**. Constantes de billing/marketplace/badge movidas a `constants/`; activity-log con i18n | ✅ v0.104.4 |
| 3o | `refactor/badge-leftovers` | Contadores de campanita (`COUNTER_BADGE_CLASSNAME`, `shape="circle"`) y atajos de teclado pasan al `Badge` global; import muerto en `shortcut-hint` y `CATEGORY_COLORS` borrados. Quedan fuera: chips clicables de `options-variants-step` (excepción hasta decidir `SelectableChip` en 3e) y todo `features/storefront` (esperar el nuevo estilo del compañero) | ✅ en PR |
| 3d | `refactor/native-buttons-icon-link` | Grupos A y B: 11 chevrones de expandir de cards/filas pasan a `ExpandToggleButton` (ahora `onToggle` recibe el evento para `stopPropagation`; label i18n por defecto); 9 botones de solo ícono (cerrar/ignorar, copiar, reiniciar, aviso de solapamiento, info de `number-field`) a `Button ghost icon-xs/sm`; 8 links de texto a `Button variant="link"`; 3 triggers de menú (`navi-store-selector`, `surcharge-field`, fila de reembolso) a `Button`. Nota: el `Button` global fuerza `text-foreground` en `ghost`, por eso los íconos con color propio usan el modificador `!` | ✅ en PR |
| 3e | `refactor/native-buttons-c-d` | Por tandas. **Tanda 1 ✅ (`refactor/selectable-chip-toggle-group`):** globals `SelectableChip` y `ToggleGroup` (bandeja con aire, opción A) en `features/global/components/`; migrados `card-brand-selector`, `dashboard-mode-toggle` (constantes y tipo movidos a `constants/` y `types/`) y el toggle Entrega/Retiro de `pos-checkout-footer` (de paso se corrigió el guion largo mal codificado). **`variant-selector` queda afuera a propósito:** también lo usa la tienda pública (`storefront/product-add-to-cart-section`); retomarlo cuando llegue el estilo nuevo del compañero. Excepciones documentadas, no se tocan: `selectable-tile` y `generic-step-indicator`. Pendiente de clasificar: `branch-activity-timeline-bar` (24 celdas por hora), lista de tiendas de `navi-store-selector`, toggle de guía markdown de `store-legal-edit-form`, `CollapsibleTrigger` de `checkout-single-step`, carrito de `storefront-home` (tiene TODO), y el grupo C (cookie-banner, forms legales, Navi, expiry, checkout, acordeón de guía) | Tanda 1 ✅ v0.104.8; análisis del resto en `agent-os/audits/native-buttons-c-d.md` (67 botones en 35 archivos; hallazgo: 5 archivos sin uso, entre ellos el checkout de varios pasos, así que no se crea `SelectableCard`; tandas 0, 2, 3, 5, 6, 7). Resumen general del refactor en `agent-os/refactor-log.md` |
| 3p | `refactor/number-field-stepper-style` | `NumberField` (campo de formulario con − y +) usa el mismo estilo industrial que `NumberStepper` (esquinas rectas, bandeja gris, botones discretos, número en mono). Evaluar aparte la cantidad del carrito del POS (`pos-cart-items`: atajos, animación y sin stock) | ✅ `NumberField` en rama `refactor/number-field-stepper-style`; carrito del POS pendiente |
| 3q | `refactor/number-field-optional-stepper` | `NumberField` con los botones − y + apagados por defecto y una opción para activarlos. Se activan solo en enteros chicos con tope (días, cantidades de lote, transferir stock). Dinero, porcentajes y recargos quedan como campo de escribir | ✅ v0.104.16 |
| 3r | `refactor/number-field-unit-select` | Celda con selector desplegable (`DropdownMenu`) dentro de `NumberField`, para recargo (`%`/`$`), peso y medidas. Reemplaza las 4 copias a mano de `options-variants-step` (y las 4 de `edit-variant-form`) y el selector sin caja de `SurchargeField`. Decidido: cambiar la unidad NO convierte el número | ✅ v0.104.17 |
| 3s | `refactor/payment-method-cards` | Tarjetas de métodos de pago (`PaymentMethodsStep`): `BaseSurface` con esquinas rectas, dos líneas por tarjeta, botón "Configurar" con texto, Cancelar sin rojo y aviso informativo con componente global. | ✅ v0.105.1 |
| Diferido | `feature/custom-payment-methods-and-customer-accounts` | Método propio con nombre en cada pago (migración chica) y cuenta corriente de clientes (`StoreCustomer`, libro de movimientos, fiado, vínculo con la cuenta de Lanzate, límites de crédito). Análisis en `agent-os/audits/custom-payment-methods-and-customer-accounts.md`. Se retoma al terminar el plan de componentes globales | Diferido |
| 3t | `refactor/navi-store-selector-shared` | El panel de Navi y `navi-chat-card` comparten `NaviStoreSelector`; la pantalla de bienvenida pasa a `NaviStorePicker`; textos fijos a i18n. Análisis en `agent-os/audits/duplications-tanda-5.md` | ✅ v0.105.2 |
| 3u | `refactor/markdown-editor-shared` | `useMarkdownOutline` y `MarkdownEditor` globales para los editores legales de plataforma y de tienda (unas 170 líneas menos) | ✅ v0.105.5 |
| 3k | `refactor/locale-formatting` | Formateo de fechas y números según idioma y zona horaria. Análisis completo en `agent-os/audits/locale-formatting.md` (63 archivos: 29 con `es-AR` fijo, 5 con `es-ES`, 14 sin locale, `date-fns` sin locale que muestra "1 day ago"). Propuesta: núcleo en `features/global` con dos tipos de fecha (instante → zona de negocio, calendario → UTC), hook `useDateFormatter`, `formatRelative` con `Intl`; sub-ramas 3k-a (núcleo + tests), 3k-b (copias locales), 3k-c (`date-fns`), 3k-d (sin locale / `es-ES`), 3k-e (números). Decisiones pendientes: zona fija vs por tienda, `en-US` vs `en-GB`, formato numérico en tablas, emails/PDF. Excluye storefront | Análisis hecho, pendiente |
| media | (sin nombre todavía) | Unificar las cargas de imagen: qué capacidades lleva cada una (galería, recorte no destructivo por coordenadas, quitar fondo, borrado con confirmación). Análisis primero. Ver `agent-os/refactor-log.md` | Pendiente |
| 3v | `fix/navi-store-selection` | Navi pregunta la tienda también en el panel flotante y en móvil (antes usaba la primera en silencio); la elección se guarda por sesión del navegador (`sessionStorage`) en vez de para siempre | ✅ v0.105.3 |
| 3w | `fix/navi-language-and-guardrails` | Idioma de respuesta según el mensaje del usuario, saludo y sugerencias de Navi a i18n, reglas de alcance y seguridad en el prompt (con tests) | ✅ v0.105.4 (falta probar con el servicio de IA activo) |
| 3f | `refactor/confirm-dialog-adoption`, `fix/confirm-before-destructive`, `refactor/image-lightbox`, `refactor/contact-form-dialog` (propuestas) | Superficies que se abren encima: 9 diálogos de confirmación armados a mano a `ConfirmDialog`; confirmar antes de desconectar MercadoPago, borrar imagen de la galería y borrar tema; `ImageLightbox` global (con Escape, foco y scroll bloqueado); formulario de contacto al `Dialog`. Los drawers de campana van en la 3g. Análisis en `agent-os/audits/overlays-3f.md` | Rama 1 (`confirm-dialog-adoption`) hecha v0.105.6; rama 2 (`confirm-before-destructive`) hecha v0.105.7; rama 3 (`image-lightbox`, con el formulario de contacto) hecha v0.105.8 |
| 4 | `refactor/design-tokens-and-types` | Colores hardcodeados (87), types dentro de `.tsx` (52), strings sin i18n en Navi y guía (B2/B4) | Pendiente |
| 5 | `refactor/orders-yup-schemas` | `createOrderRefundAction` y filtros de `getStoreOrdersAction` con Yup (B5/B6) | Pendiente |
| 6 | `fix/cleanup-is-on-sale` | `isOnSale` en 17 archivos + migración (agrupar con otra rama que toque Prisma) | Pendiente |
| 7 | `fix/cleanup-todos-and-stubs` | 8 TODOs restantes; página vieja `products/expiry` (solo redirect) | Pendiente |
| — | `feature/eslint-conventions` | Reglas AST para nativos/types/colores, con el compañero senior; evita que 3 y 4 se reacumulen | Diferida |
| — | `feature/waitlist-signup` | Subir antes de la 3 si el lanzamiento es pronto | Diferida |

**Decisiones y notas abiertas de la rama 3 (`global-components-sweep`):**
- Chevrones de expandir sin migrar a `ExpandToggleButton` (3d): `order-card-row`, `payment-card-row`, `product-card-row`, `legal-edit-form`, y otros con `rotate-180`.
- Chips / tiles de selección (`variant-selector`, `card-brand-selector`, `selectable-tile`): decidir antes de 3e si se crea un `SelectableChip`/`ToggleGroup` global o se documentan como excepción.
- ESLint con 2 errores previos en `dev` (no de la rama 3): `BellOff` sin usar en `alert-settings-skeleton.tsx` y `StoreThemesManagerHandle` sin usar en `store-themes-manager.tsx`.
- Archivo local corrupto y gitignored (regla `access-*`): `features/employees/__tests__/access-gating.test.ts` rompe `tsc`/`bun test` en local; borrarlo o rehacerlo.
- Strings fijos en los diálogos de empleados ("Quitar todos" / "Seleccionar todos", `PERMISSION_LABELS`, placeholder de email): van a la rama de i18n.
- 3c por tandas ✅ cerrada en v0.104.1: (1) empleados v0.103.7, (2) sale-events v0.103.8, (3) legal + vencimientos v0.103.9, (4) checkout/POS/alertas/filtros v0.104.1. `CheckboxField` global agregado en la tanda 1.

- Tests de unidad (v0.105.38): al día. `bun run test` corre cada archivo en su propio proceso (237 archivos, 1521 tests, 0 fallos, ~1 min). `bun test` junto da ~75 fallos por filtraciones de `mock.module` entre archivos: no usarlo. Regla para tests nuevos: no mockear `next-intl`, `nuqs` ni `@/i18n/navigation`; usar `__tests__/helpers/render-with-intl.tsx` y `mock-barrel-exports.ts`.
- **Base de pruebas (deuda, antes de lanzar):** 49 tests de integración (`*.dbtest.ts`: pagos, stock, órdenes, reembolsos, límites por plan, MercadoPago) quedaron fuera de `bun test` en v0.105.31 porque escribían en la base oficial. No se ejecutan hoy. Armar una base de pruebas aparte (por ejemplo un proyecto de Supabase gratuito) y correrlos con `TEST_DATABASE_URL=... bun run test:db`. Pasos, opciones y qué esperar de la primera corrida: `agent-os/test-database.md`.

Aparte: tests manuales de `navi-reliability` (ver memoria `project_navi_reliability_pending_tests`).

## Versión actual
**v0.103.0** — dev estable

---

## Deuda técnica — Pendiente de ramas recientes

> Items diferidos en audits desde v0.95.0 en adelante. Ordenados por prioridad.

### MEDIA — Resolver antes de la próxima feature mayor

| # | Problema | Origen | Rama sugerida |
|---|----------|--------|--------------|
| M1 | `lookupBarcodeAction` sin `requireAuth` — cualquier usuario puede consultar barcodes sin estar autenticado | audit/barcode-cache | `fix/barcode-auth` |
| M2 | Actions de expiry (`createBatchAction`, `approveBatchAdjustmentAction`, `resolveBatchHoldAction`) usan patrón viejo sin check de tienda cerrada/deshabilitada | audit/product-expiry | `fix/product-expiry-auth` |
| M3 | `cancelInvitationAction` sin check de ownership — cualquier empleado puede cancelar la invitación de otro | audit/employee-lifecycle | `fix/employee-cancel-invitation` |
| M4 | `isOnSale` campo muerto en DB — se sigue incluyendo en queries y tipos aunque ya no se usa | audit/product-form-polish | `fix/cleanup-is-on-sale` |
| M5 | Validación prematura de precio en Step 3 — muestra error antes del primer blur | audit/product-form-polish | `fix/product-form-price-validation` |
| M6 | "Control de vencimientos" visualmente parece un tercer tipo de producto en el form | audit/product-form-polish | `fix/product-form-expiry-placement` |
| M7 | Status del producto enterrado en "Avanzado" — no visible sin expandir | audit/product-form-polish | `fix/product-form-status-visibility` |
| M8 | `trackInventory` en Step 5 desconectado del campo Stock en Step 3 | audit/product-form-polish | `fix/product-form-inventory-flow` |

### BAJA — Backlog técnico

| # | Problema | Origen | Rama sugerida |
|---|----------|--------|--------------|
| B1 | `BUBBLE_MESSAGES_BY_ROUTE['/orders']` con mensajes genéricos de placeholder | audit/navi-bubble-lies | `feature/navi-orders-tool` (cuando llegue el tool) |
| B2 | Bubble messages/chips de Navi hardcodeados en español, no en i18n | audit/navi-bubble-lies | `feature/navi-i18n-strings` |
| B3 | Guide inline links — agregar chips "Ir a →" en respuestas de la guía | audit/navi-guide | `feature/guide-inline-links` |
| B4 | Guide content hardcodeado en español (no en messages/*.json) | audit/navi-guide | `feature/guide-i18n` |
| B5 | `createOrderRefundAction` validaciones inline en inglés, no usa schema Yup | audit/orders-lifecycle | `refactor/orders-refund-schema` |
| B6 | `getStoreOrdersAction` filtros sin validación Yup | audit/orders-lifecycle | `refactor/orders-filters-schema` |
| B7 | Órdenes de ex-empleados sin indicador visual en UI | audit/orders-lifecycle | `feature/orders-employee-indicator` |
| B8 | Estado de cobros MP en drawer POS usa strings crudos en inglés | audit/mp-pos-media | `feature/pos-ux-polish` |
| B9 | Balance null en sidebar MP sin feedback de error visible | audit/mp-pos-media | `feature/mp-account-v2` |
| B10 | "Cuenta MP" en sidebar siempre visible (spec: solo si CONNECTED) | audit/mp-pos-media | `feature/mp-account-v2` |
| B11 | `error.noConnection` — key i18n huérfana | audit/mp-pos-media | próxima rama que toque POS |
| B12 | Double ez-catalog lookup para prefijo 779 (bug: se consulta dos veces) | audit/barcode-cache | `fix/barcode-cache-779` |
| B13 | `findBarcodeCache` hace 2 queries separadas en vez de 1 | audit/barcode-cache | `fix/barcode-cache-779` |
| B14 | SEPA URL hardcodeada en código | audit/barcode-cache | próxima rama barcode |
| B15 | `'Alguien'` hardcodeado en mensajes de empleado | audit/employee-lifecycle | próxima rama employee |
| B16 | Sesión Supabase no invalidada al dar de baja empleado | audit/employee-lifecycle | `feature/employee-lifecycle-v2` |
| B17 | Sin tests de integración para `transferInventoryAction` / `transferInventoryService` | audit/inventory-flux | próxima rama expiry |
| B18 | `variantId` opcional en `createBatchSchema` (riesgo de regresión null) | audit/product-expiry | próxima rama expiry |

### Mejoras anotadas: traspaso de sesión a las tiendas (2026-11-27)

Salen de la prueba manual de la etapa 3 de `agent-os/specs/2026-11-26-store-session-handoff/`. No están en el plan actual ni en `requirements.md`. Hablarlas con Horacio.

| # | Mejora | Detalle | Rama sugerida |
|---|---|---|---|
| S1 | Elegir cuenta al iniciar sesión en una tienda | Hoy, con la raíz logueada, "Iniciar sesión" en la tienda entra **sin preguntar** con la cuenta de la raíz, incluso después de cerrar sesión en la tienda. Para comprar con otra cuenta hay que cerrar también el panel. Opción: pantalla intermedia en la raíz «Continuar como X / Usar otra cuenta» (como la de Google). **En curso (2026-11-28):** plan en `agent-os/specs/2026-11-28-store-login-context/`; etapa 1 (contexto de la tienda en el login, ff95f500d) y etapa 2 (marca de cierre a propósito, 805b61f5d) hechas; etapa 3 (la pantalla, rama `feature/store-continue-screen`) en revisión. | `feature/store-login-context`, `feature/store-logout-mark`, `feature/store-continue-screen` |
| S2 | Conexión automática, sin clic | Hoy se toca "Iniciar sesión" una vez por tienda y navegador. Investigar un chequeo silencioso de «hay sesión en Lanzate». Medir antes de decidir: tokens y límites de Supabase (A1), que generar un token invalida un enlace de recuperación pendiente (P-E), y el costo de redirecciones en la primera carga de la tienda. Resolver junto con S1 (comparten interfaz). | spike de medición, después rama propia |
| S3 | Marca «cerré sesión a propósito» sin `AUTH_HANDOFF_SECRET` | Sin el secreto, la persona entra por el enlace de hoy y `complete` no corre, así que la marca (`lz-store-logout`) no se borra y dura 7 días. Cuando exista la pantalla «Continuar como…» (etapa 3 de S1), esa persona la vería una vez de más. No rompe nada y en producción el secreto va a estar. Decidir si `start` borra la marca en la salida «sin secreto». **Resuelta (2026-11-28):** sí, `start` devuelve `clearLogoutMark: true` en la salida «sin secreto» (mismos atributos y `Expires` en el pasado). Ver «Lo que cambió al implementar» en `agent-os/specs/2026-11-28-store-login-context/spec.md`. | etapa 3 de S1 (`feature/store-continue-screen`) |
| S4 (resuelta, 2026-11-28, rama `refactor/store-session-cookie-test`) | Test de la mezcla de cookies con Supabase | Next descarta `Max-Age=0` cuando Supabase escribe sus cookies `sb-` en la misma respuesta (se corrigió con `Expires` en el pasado, ver `reviews/stage-2-tests-1.md` y `spec.md` de `2026-11-28-store-login-context`). Los tests unitarios no pasan por esa mezcla y no lo habrían visto. Un test de integración del camino exitoso de `complete` con el cliente real de Supabase fijaría los `Set-Cookie` finales. Vigilar el mismo patrón si otro borrado de cookie convive con Supabase. | hecha: `__tests__/features/auth/store-session/store-session-cookie-merge.test.ts` (5 casos, con `appendMutableCookies` y `MutableRequestCookiesAdapter` reales de Next; sin `expires` en los borrados fallan 4 de 5; un caso documenta que un borrado con solo `maxAge: 0` se pierde, para enterarnos si Next lo cambia) |
| S5 (hecha en código, 2026-11-28, rama `feature/password-change-close-sessions`) | Cambiar la contraseña cierra las otras sesiones («etapa 4» opcional del traspaso, decisión T18, propuesta 4.5) | El cambio de contraseña del perfil y «olvidé mi contraseña» llaman a `signOut({ scope: 'others' })` con el mismo cliente, por medio de `closeOtherSessionsService`; si falla, la contraseña igual cambia y sale el mensaje corto. `handle-setup-password` y los logouts no cambian. Plan y estado en `agent-os/specs/2026-11-28-password-change-sessions/` (etapa 1 revisada; faltan tests, prueba manual con dos navegadores y la revisión de Horacio antes del merge). | `feature/password-change-close-sessions` |

---

### Deuda técnica abierta de `feature/mp-order-refund` (audit 2026-10-14)

Resuelta en `feature/refund-polish` — BAJA items incluidos en el scope de esa rama. Audit limpio ✅.

---

## Backlog: Reseñas de producto (`feature/product-reviews-ui`) — análisis 2026-10-19

**Estado en Prisma/código:**
- `ProductReview` existe: rating, título, cuerpo, `status` (`PENDING` / `APPROVED` / `REJECTED`). `@@unique([userId, orderItemId])`: solo opina quien compró, una vez por ítem.
- Existe `create-review.service` / `create-review.data`, pero ningún flujo lo llama.
- Lectura lista: la página de producto muestra reseñas `APPROVED` con paginación (v0.103.2). Hoy sale vacía.

**Qué falta (rama de tamaño medio, sin migración):**
1. Action pública de crear reseña con schema Yup + auth.
2. Formulario visible para el comprador en órdenes completadas.
3. Vista de moderación en la tienda (aprobar / rechazar), con permiso a definir.

**Reseñas de Google Maps (descartado para producto):**
- Places API devuelve pocas reseñas por lugar (unas 5, a confirmar), son del local y no del producto, y los términos de Google exigen atribución y limitan guardarlas.
- Solo tendría sentido en una página de la tienda, no en productos.
- **Recomendación:** UI propia.
