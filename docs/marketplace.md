# Marketplace con split payments

> Parte de la documentación de ciclo de vida de Cuenta/Tienda/Sucursal. Ver el [índice](./account-store-branch-lifecycle.md) para el resumen general y el mapa de qué hallazgo vive en qué archivo.

**Estado: implementado** (plan en `C:\Users\spame\.claude\plans\swirling-wibbling-cherny.md`). Cada tienda conecta su propia cuenta de MercadoPago por OAuth; los pedidos pagados por MercadoPago en el checkout online se cobran directo a esa cuenta (menos la comisión de la plataforma), no a la cuenta única de la app. `BranchPaymentMethod.aliasMp`/`qrImageUrl` (alias/QR manual, sólo POS) no se tocó — es un mecanismo aparte que sigue igual.

## Dónde vive
- **Schema**: `StoreMercadoPagoConnection` (1:1 con `Store`, mismo patrón que `StoreCheckoutSettings`) + enum `MpConnectionStatus` (`PENDING`/`CONNECTED`/`NEEDS_REAUTH`/`DISCONNECTED`).
- **Feature nueva `features/marketplace/`**: cifrado de tokens (`utils/token-encryption.ts`, AES-256-GCM), `state` de OAuth firmado por HMAC (`utils/connect-state.ts`), config de MP por token de vendedor (`utils/get-mercadopago-config-for-token.ts`, sin singleton), comisión por plan (`constants/commission.constants.ts` — **porcentajes placeholder**, ajustar con el negocio), servicios de connect/disconnect/refresh/status.
- **Rutas nuevas**: `GET /api/marketplace/mercadopago/callback` (destino del redirect OAuth) y `POST /api/marketplace/mercadopago/refresh-tokens` (cron diario 04:00 UTC, `x-internal-secret`/`MP_TOKEN_REFRESH_SECRET`, renueva tokens antes de que venzan).
- **UI**: tarjeta "MercadoPago" en `/stores/[subdomain]/settings/payments` (`features/marketplace/components/mercadopago-connect-card.tsx`) — conectar/desconectar/estado de verificación.
- **Checkout** (`create-mp-bricks-preference.action.ts`): la `Preference` se crea con el token del vendedor + `marketplace_fee` calculado del plan del dueño (`resolveSellerCheckoutCredentialsService`). Si la tienda no está conectada, MercadoPago directamente no aparece como opción (`get-storefront-payment-methods.data.ts` lo filtra) — no hay fallback a la cuenta única.
- **Webhook de pedidos** (`app/api/mercadopago/webhooks/orders/route.ts` → `process-mp-order-payment-webhook.service.ts`): resuelve la tienda por el `user_id` (collector) que MercadoPago agrega como query param en la notificación, y usa el token de esa tienda para pedir el detalle del pago. Si no hay `user_id` o no matchea ninguna conexión, cae al token de plataforma (sólo pensado para pedidos en vuelo de antes del corte) y lo loguea.
- **Borrado de cuenta / cierre de tienda**: ver [store-delete.md](./store-delete.md) — al cerrar una tienda huérfana (cierre **forzado**) o manual, `disconnectMercadoPagoService` desconecta su `StoreMercadoPagoConnection` si tenía una activa (los dos paths, desde el fix del hallazgo #15/#46 — ver abajo).

## Punto de mayor incertidumbre
Que MercadoPago efectivamente mande `?user_id=<collector_id>` en la query string de la URL de notificación para apps marketplace (no confirmado contra sandbox real, sólo contra el comportamiento documentado/esperado del SDK). **Verificar esto apenas haya credenciales de test** — si el comportamiento real difiere, el routing del webhook es el lugar a ajustar.

## Pendiente del usuario (fuera de código)
Generar y cargar en Vercel: `MP_MARKETPLACE_CLIENT_ID`, `MP_MARKETPLACE_CLIENT_SECRET` (dashboard de MercadoPago, confirmar Marketplace habilitado), `MP_TOKEN_ENCRYPTION_KEY` (`openssl rand -base64 32`), `MP_TOKEN_REFRESH_SECRET`. Sin esto el flujo de conexión no funciona (falla con error claro, no silenciosamente).

## Explícitamente fuera de esta primera versión
- Reembolso automático vía token del vendedor (`createOrderRefundService` sigue siendo sólo contable) — ya no hace falta para el caso de borrado de cuenta: con el bloqueo de POS durante la gracia (ver [account-delete.md](./account-delete.md)), no puede aparecer un pedido nuevo sin resolver en ese escenario. Seguiría haciendo falta si en el futuro se quiere automatizar reembolsos por otros motivos (ej. disputas, cancelaciones masivas) — ver también hallazgo #49 abajo (reembolsos bloqueados tras cierre de tienda).
- POS con MercadoPago programático (confirmado fuera de alcance — el vendedor no puede loguearse a MP desde la PC del local).
- `create-mercadopago-order-checkout.service.ts`/`.action.ts` (Checkout Pro redirect) — código muerto preexistente, no se tocó.

---

## Hallazgos relacionados

Estos hallazgos (numeración global del documento) viven documentados con su detalle completo en [store-delete.md](./store-delete.md), porque surgieron de la misma auditoría del cierre de tienda — acá sólo el resumen y el link, para no duplicar el texto largo dos veces.

- **#15** ✅ Cerrar tienda manualmente no desconectaba MercadoPago (asimetría con el cierre forzado) — [detalle completo](./store-delete.md#hallazgos).
- **#46** ✅ Esa asimetría era más grave de lo documentado: el token huérfano se usaba activamente desde el webhook de pagos — [detalle completo](./store-delete.md#hallazgos).
- **#47** 🔴 Un webhook de pago que llega después del force-close se pierde sin reintento (sin filtro de `x-signature` tampoco, ver #51) — [detalle completo](./store-delete.md#hallazgos).
- **#48** ✅ `accountType` no volvía a `FREE` al cancelarse la suscripción — fuga de comisión de marketplace permanente — [detalle completo](./store-delete.md#hallazgos).
- **#49** 🟡 Reembolsos bloqueados tras cualquier cierre de tienda, sin excepción de dueño activo — [detalle completo](./store-delete.md#hallazgos).
- **#50** 🟡 Mapeo de reembolso/contracargo de MercadoPago roto en general (`mapMpStatusToOrderPaymentStatus.ts`) — [detalle completo](./store-delete.md#hallazgos).
- **#51** ⚪ Ninguno de los dos webhooks de MercadoPago valida `x-signature` — [detalle completo](./store-delete.md#hallazgos).
- **#43** 🟡 `refresh-mercadopago-tokens.service.ts` no serializa corridas concurrentes (riesgo de `NEEDS_REAUTH` falso) — ver [account-delete.md](./account-delete.md#hallazgos).
