# Webhooks y tareas programadas (crons)

Relevamiento del 2026-10-30, rama `refactor/pos-storefront-sales`. Fuentes: `vercel.json`, `app/api/**/route.ts`, `supabase/migrations/*.sql`, `agent-os/audits/sales-block1-mp-webhooks.md` y una consulta al proyecto de Supabase conectado por MCP (`cron.job`, extensiones, Edge Functions).

Horarios en UTC. Argentina es UTC−3: `0 3 * * *` = 00:00 hora argentina.

## Resumen

| Tipo | Cantidad | Dónde viven |
|---|---|---|
| Crons de Vercel (`vercel.json`) | 7 | Vercel → rutas `app/api/...` |
| Ruta de cron sin programar | 1 | `/api/ai/evict` |
| pg_cron en Supabase (SQL puro) | 1 activo | Postgres de Supabase |
| pg_cron en Supabase que llaman a Vercel (cada 10 min) | 3 documentados, **no instalados** | Supabase → rutas `app/api/...` |
| Webhooks entrantes | 3 | Mercado Pago, Meta (WhatsApp), Meta (Facebook Login) |
| Callbacks OAuth que hay que registrar | 1 | Mercado Pago Connect |
| Edge Functions de Supabase | 1 (`feed-socket`), **no está en el repo** | Supabase |
| Database Webhooks de Supabase | 0 | — |

---

## 1. Crons de Vercel

Todas las rutas usan `isAuthorizedCronRequest` (`features/global/utils/verify-cron-request.ts`), que acepta:

- `Authorization: Bearer $CRON_SECRET` (lo que manda Vercel Cron, por `GET`), o
- `x-internal-secret: <secreto propio de la ruta>` por `GET` o `POST`, para dispararla a mano o desde pg_cron.

Sin ninguno de los dos secretos cargados, responden 401 a todo.

| # | Ruta | Horario | Qué hace | Secreto propio (`x-internal-secret`) | Otras env que usa el servicio |
|---|---|---|---|---|---|
| 1 | `/api/stores/close-abandoned` | `30 3 * * *` | Cierra las tiendas cuyo dueño ya fue anonimizado y revalida su storefront | `STORE_CLOSURE_SECRET` | DB |
| 2 | `/api/billing/cancel-anonymized-subscriptions` | `30 3 * * *` | Cancela en Mercado Pago la preapproval de suscripciones de cuentas anonimizadas | `BILLING_SUBSCRIPTION_CLEANUP_SECRET` | `MP_ACCESS_TOKEN` |
| 3 | `/api/profile/purge-anonymized-media` | `30 3 * * *` | Borra avatar/banner de Storage de cuentas anonimizadas | `PROFILE_MEDIA_PURGE_SECRET` | `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SUPABASE_URL` |
| 4 | `/api/profile/purge-anonymized-auth-users` | `30 3 * * *` | Borra el usuario de Supabase Auth de cuentas anonimizadas | `AUTH_USER_PURGE_SECRET` | `SUPABASE_SERVICE_ROLE_KEY`, `NEXT_PUBLIC_SUPABASE_URL` |
| 5 | `/api/marketplace/mercadopago/refresh-tokens` | `0 4 * * *` | Renueva los tokens OAuth de MP de tiendas conectadas que vencen en ≤ 15 días | `MP_TOKEN_REFRESH_SECRET` | `MP_MARKETPLACE_CLIENT_ID`, `MP_MARKETPLACE_CLIENT_SECRET`, `MP_TOKEN_ENCRYPTION_KEY` |
| 6 | `/api/sales/reconcile-mp-payments` | `0 5 * * *` (respaldo diario) | Consulta a MP los pagos de órdenes online pendientes hace > 10 min | `MP_RECONCILE_SECRET` | `MP_TOKEN_ENCRYPTION_KEY` (token de cada tienda) |
| 7 | `/api/sales/expire-reservations` | `30 5 * * *` (respaldo diario) | Cancela órdenes online impagas con reserva vencida y libera stock | `MP_RECONCILE_SECRET` (comparte) | `MP_TOKEN_ENCRYPTION_KEY` |
| — | `/api/ai/evict` | **no programado** | Borra conversaciones viejas del asistente IA según el plan | `AI_EVICTION_SECRET` | DB |

**Desplegar en:** Vercel (proyecto de producción). Hace falta cargar `CRON_SECRET` en Vercel; los secretos por ruta son opcionales si solo los llama Vercel Cron, pero hacen falta para los que también llama pg_cron (6 y 7).

**A tener en cuenta:**
- Plan Hobby de Vercel: solo una ejecución por día y el horario no es exacto (corre en algún momento dentro de esa hora). Por eso 6 y 7 se programan una vez por día como respaldo y la frecuencia real depende de pg_cron (sección 3).
- 1–4 dependen de que la anonimización de Supabase (03:00) haya corrido antes. Con la imprecisión de Hobby pueden caer antes; no rompe nada, solo se procesan al día siguiente.
- `/api/ai/evict` está lista pero nadie la llama. Para activarla: agregar `{ "path": "/api/ai/evict", "schedule": "0 3 * * *" }` a `vercel.json`.

## 2. pg_cron de Supabase (SQL puro, sin HTTP)

| Job | Horario | Qué hace | Estado |
|---|---|---|---|
| `process-pending-deletions` | `0 3 * * *` | `SELECT anonymize_pending_deletions();` — anonimiza cuentas con el período de gracia de borrado vencido, borra invitaciones pendientes y desactiva membresías de empleado | **Activo** en el proyecto conectado, 7 corridas OK en los últimos 7 días |

**Desplegar en:** Postgres de Supabase (editor SQL), una vez por entorno. Requiere la extensión `pg_cron`. No necesita env keys.

**Ojo con `supabase/migrations/add_deletion_cron.sql`:**
- El archivo deja **activo** el horario de prueba `anonymize-deletions-test` cada minuto (`* * * * *`) y comentado el de producción. Si alguien lo corre tal cual en producción, anonimiza cada minuto.
- El nombre del job que existe en la base (`process-pending-deletions`) no es ninguno de los dos del archivo, así que las instrucciones de `cron.unschedule(...)` del archivo no aplican.
- No es una migración de Prisma; se corre a mano.

## 3. pg_cron de Supabase que llaman a rutas de Vercel (cada 10 min)

Documentados en `agent-os/audits/sales-block1-mp-webhooks.md` → "Supabase pg_cron". Usan `pg_net` para hacer `GET` a la ruta con `x-internal-secret`, leyendo el secreto de Vault (`mp_reconcile_secret`).

| Job | Horario | Llama a |
|---|---|---|
| `reconcile-mp-payments` | `*/10 * * * *` | `https://<dominio>/api/sales/reconcile-mp-payments` |
| `expire-reservations` | `*/10 * * * *` | `https://<dominio>/api/sales/expire-reservations` |
| `revalidate-campaigns` | `*/10 * * * *` | `https://<dominio>/api/storefront/revalidate-campaigns` |

**Estado: no instalados** en el proyecto conectado (solo existe `process-pending-deletions`). Las extensiones ya están: `pg_cron 1.6`, `pg_net 0.14.0`, `supabase_vault 0.3.1`.

**Desplegar en:** Supabase de producción (SQL del documento de auditoría), apuntando al dominio de producción de Vercel.
**Necesita:** el mismo valor de `MP_RECONCILE_SECRET` cargado en Vercel y guardado en Vault con `vault.create_secret('<secreto>', 'mp_reconcile_secret')`.

Hasta que estén, un pago de MP cuyo aviso no llegó o una reserva vencida pueden quedar sin resolver hasta el respaldo diario de Vercel (05:00 / 05:30 UTC).

`revalidate-campaigns` (M28) regenera las páginas de la tienda pública de las tiendas con una campaña que empezó o terminó en los últimos 15 minutos. No tiene cron de Vercel: sin pg_cron, las páginas se regeneran solas cada 10 minutos (`revalidate = 600`). SQL, con el mismo secreto:

```sql
select cron.schedule(
  'revalidate-campaigns',
  '*/10 * * * *',
  $$
  select net.http_get(
    url := 'https://<dominio>/api/storefront/revalidate-campaigns',
    headers := jsonb_build_object(
      'x-internal-secret',
      (select decrypted_secret from vault.decrypted_secrets where name = 'mp_reconcile_secret')
    )
  );
  $$
);
```

## 4. Webhooks entrantes

### 4.1 Mercado Pago — `POST /api/mercadopago`

Único endpoint para todos los avisos de MP (MP permite una sola URL por aplicación). Rutea internamente:

- **Órdenes de tiendas (marketplace):** si el aviso trae `user_id` de una tienda conectada y es de tipo `payment` → `handleMpOrderPaymentWebhookService`. Idempotente (hash del cuerpo en `order_payment_webhook_events`). Si no es de ninguna orden, cae a facturación.
- **Facturación de Lanzate:** `payment.created`, `payment.updated`, `subscription_preapproval(.updated)`, `chargeback(s)` (este último manda mail de alerta).

Verifica `x-signature` + `x-request-id` (HMAC-SHA256, formato oficial de MP). Sin secreto: en dev/test saltea la verificación; en cualquier otro entorno responde 503 para que MP reintente. Procesa **antes** de responder; un error transitorio responde 500 para forzar el reintento.

| Env | Para qué |
|---|---|
| `MP_WEBHOOK_SECRET` | Clave secreta de la app de Lanzate en el panel de MP (Webhooks → Clave secreta) |
| `MP_WEBHOOK_URL` | `https://<dominio>/api/mercadopago`; se pone como `notification_url` en los links de pago de tiendas |
| `MP_ACCESS_TOKEN` | Leer pagos y preapprovals de facturación |
| `MP_TOKEN_ENCRYPTION_KEY` | Descifrar el token de la tienda para leer el pago de una orden |
| `LANZATE_ALERT_EMAIL` + `RESEND_API_KEY` | Mail de alerta de contracargos (opcional; sin él solo loguea) |

**Configurar en:** panel de Mercado Pago (Tus integraciones → la app de Lanzate → Webhooks), modo producción, URL `https://<dominio>/api/mercadopago`, temas `payment`, `subscription_preapproval` y contracargos. Las suscripciones (preapproval) **no** mandan `notification_url`, así que dependen de esta configuración del panel.

Pendiente según la auditoría: confirmar en sandbox que los avisos de pagos cobrados por tiendas conectadas llegan firmados con el secreto de la app de Lanzate.

### 4.2 WhatsApp (Meta Cloud API) — `GET|POST /api/whatsapp/webhook`

- `GET`: desafío de verificación de Meta (`hub.verify_token`).
- `POST`: mensajes entrantes; verifica `X-Hub-Signature-256`, responde 200 y procesa el mensaje con IA (Gemini) y contesta por la API de WhatsApp.

| Env | Para qué |
|---|---|
| `WHATSAPP_VERIFY_TOKEN` | Token que se escribe en el panel de Meta al registrar el webhook |
| `WHATSAPP_APP_SECRET` | Firma HMAC de los avisos |
| `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID` | Enviar la respuesta |
| `GOOGLE_GENERATIVE_AI_API_KEY`, `AI_MODEL_ID` | Modelo que genera la respuesta |
| `NEXT_PUBLIC_WHATSAPP_PHONE_NUMBER` | Número que se muestra en la UI |

**Configurar en:** Meta for Developers → app → WhatsApp → Configuration → Webhook, URL `https://<dominio>/api/whatsapp/webhook`, campo `messages`.

**Riesgo:** el procesamiento queda "fire-and-forget" después de responder. En Vercel, el trabajo que sigue a la respuesta puede no terminar (el mismo motivo por el que la ruta de MP procesa antes de responder). Lo correcto sería envolverlo en `after()` de `next/server`. Si se pierde, el cliente no recibe respuesta y Meta no reintenta porque ya recibió 200.

### 4.3 Facebook Login — `POST /api/auth/facebook/data-deletion`

Callback obligatorio de Meta para apps con Facebook Login: cuando alguien quita la app de su cuenta, Meta manda un `signed_request`; se verifica y se agenda el borrado de la cuenta.

| Env | Para qué |
|---|---|
| `FACEBOOK_APP_SECRET` | Verificar el `signed_request` (sin él responde 500) |
| `NEXT_PUBLIC_APP_URL` | Arma la URL de estado que se devuelve a Meta |
| `NEXT_PUBLIC_FACEBOOK_LOGIN_ENABLED` | Muestra u oculta el login con Facebook |

**Configurar en:** Meta for Developers → app → Settings → Basic → "Data Deletion Request URL" = `https://<dominio>/api/auth/facebook/data-deletion`.

## 5. Callbacks OAuth (no son webhooks, pero hay que registrarlos)

| Ruta | Proveedor | Env | Configurar en |
|---|---|---|---|
| `GET /api/marketplace/mercadopago/callback` | Mercado Pago Connect (la tienda autoriza a Lanzate a cobrar por ella) | `MP_MARKETPLACE_CLIENT_ID`, `MP_MARKETPLACE_CLIENT_SECRET`, `MP_TOKEN_ENCRYPTION_KEY`, `NEXT_PUBLIC_APP_URL` | Panel de MP → app de marketplace → Redirect URL `https://<dominio>/api/marketplace/mercadopago/callback` |

## 6. Otros hallazgos

- **Edge Function `feed-socket`** (Supabase, activa, versión 1, creada en agosto de 2025, `verify_jwt: true`): no hay código en el repo (`supabase/functions/` no existe). Probablemente sea un resto de una prueba; conviene revisarla y borrarla si nadie la usa.
- **Database Webhooks de Supabase:** no hay (`supabase_functions.hooks` no existe) ni triggers que llamen por HTTP.
- **`backup/app/api/webhooks/supabase-auth.ts`:** webhook viejo de cambio de email de Supabase Auth. Está en `backup/`, no se rutea; no hace falta configurarlo.
- **`/api/email-change-confirm`:** no es un webhook; lo llama la propia página `/auth/email-confirmed`.
- **Pruebas locales de webhooks:** `next.config.ts` permite `*.trycloudflare.com` como origen de desarrollo, para exponer `localhost` con un túnel de Cloudflare.
- **`MP_PAYER_EMAIL_OVERRIDE`** se usa en `create-subscription-checkout.service.ts` (fuerza el email del pagador, para sandbox) pero no figura en `.env.example`.

## 7. Env keys por destino

**Vercel (producción):**
- Crons: `CRON_SECRET`, `MP_RECONCILE_SECRET` (también lo usa pg_cron). Opcionales para dispararlos a mano: `STORE_CLOSURE_SECRET`, `BILLING_SUBSCRIPTION_CLEANUP_SECRET`, `PROFILE_MEDIA_PURGE_SECRET`, `AUTH_USER_PURGE_SECRET`, `MP_TOKEN_REFRESH_SECRET`, `AI_EVICTION_SECRET`.
- Mercado Pago: `MP_WEBHOOK_SECRET`, `MP_WEBHOOK_URL`, `MP_ACCESS_TOKEN`, `MP_MARKETPLACE_CLIENT_ID`, `MP_MARKETPLACE_CLIENT_SECRET`, `MP_TOKEN_ENCRYPTION_KEY`.
- Meta: `WHATSAPP_VERIFY_TOKEN`, `WHATSAPP_APP_SECRET`, `WHATSAPP_ACCESS_TOKEN`, `WHATSAPP_PHONE_NUMBER_ID`, `FACEBOOK_APP_SECRET`.
- Generales que usan estos servicios: `NEXT_PUBLIC_APP_URL`, `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `PRISMA_DATABASE_URL`, `RESEND_API_KEY`, `LANZATE_ALERT_EMAIL`, `GOOGLE_GENERATIVE_AI_API_KEY`, `AI_MODEL_ID`.

**Supabase:**
- Extensiones `pg_cron`, `pg_net`, `supabase_vault` (ya habilitadas).
- Vault: `mp_reconcile_secret` (= `MP_RECONCILE_SECRET`), solo cuando se instalen los jobs de la sección 3.

**Paneles externos:** URL del webhook de MP, Redirect URL de MP Connect, webhook de WhatsApp y Data Deletion URL de Facebook (secciones 4 y 5).

## 8. Checklist de despliegue

- [ ] `CRON_SECRET` cargado en Vercel y los 7 crons respondiendo 200 en Vercel → Settings → Cron Jobs.
- [ ] Decidir si se programa `/api/ai/evict`.
- [ ] Instalar en Supabase de producción los jobs `reconcile-mp-payments` y `expire-reservations` (sección 3).
- [ ] Confirmar que el job de anonimización de producción es el diario (03:00) y no el de prueba cada minuto.
- [ ] `MP_WEBHOOK_SECRET` y `MP_WEBHOOK_URL` cargados; webhook configurado en el panel de MP con los temas correctos.
- [ ] Redirect URL de MP Connect registrada.
- [ ] Webhook de WhatsApp y Data Deletion URL de Facebook registrados, si esas funciones están activas.
- [ ] Revisar y borrar la Edge Function `feed-socket` si no se usa.
- [ ] Pasar el procesamiento del webhook de WhatsApp a `after()`.
