# Spec: Botón de arrepentimiento (derecho de revocación) en la tienda pública

**Ramas** (tres PRs encadenados, cada uno contra `dev`):
1. `feature/withdrawal-request-form` — modelo, formulario público, código y mail al comprador.
2. `feature/withdrawal-request-panel` — avisos a la tienda y pestaña "Arrepentimientos" en pedidos.
3. `feature/withdrawal-link-visibility` — enlace siempre visible en el encabezado y desde el seguimiento del pedido.

**Base**: `dev` (v0.110.3)
**Estado**: Planificación (decisiones aprobadas el 25/11/2026)
**Documentos relacionados**: `agent-os/legal/05-arrepentimiento.md` (Parte C), `agent-os/legal/06-propuesta-de-cambios-en-la-app.md` sección 3.

---

## Contexto

La Disposición 954/2025 (Boletín Oficial, 4/9/2025) reemplazó a la Res. 424/2020 y exige, para ventas a distancia, un enlace destacado "Botón de Arrepentimiento" visible desde el primer acceso, a un clic, sin registro ni otro trámite previo, y un código de identificación de la solicitud. Hoy las tiendas de Lanzate no tienen nada de eso, y los Términos (cláusula 20.4) prometen incorporarlo durante la beta.

Quién responde: la **tienda** es la proveedora y decide sobre la solicitud y el reintegro. **Lanzate** solo provee la herramienta (página, código, registro y avisos). No se reintegra dinero de forma automática.

## Decisiones aprobadas

| Decisión | Elección | Razón |
|---|---|---|
| ¿Se puede tocar la tienda pública? | Sí, en esta rama y las siguientes | La reformulación del storefront ya está en curso; el botón debe vivir en el encabezado |
| Dato de contacto | **Email obligatorio** | Es el único canal para entregar el código por escrito; no hay mensajería saliente |
| Alcance | **Todas las tiendas**, sin opción de apagarlo | Es lo más seguro; la validación sobre tiendas solo presenciales está con la abogada |
| Lista en el panel | Pestaña "Arrepentimientos" en la sección de pedidos, con `ToggleGroup` (Pedidos / Arrepentimientos) | Reutiliza el componente global; la ruta tiene varias secciones |
| Quién recibe el aviso | Los mismos destinatarios que `ORDER_RECEIVED` (permiso `can_update_orders`) | Mismo criterio que un pedido nuevo |
| Solicitud fuera de los 10 días | Se registra igual y se marca (`isLate`); la tienda decide | La plataforma no siempre sabe la fecha de entrega |
| Migración | Aditiva (tabla nueva), con `prisma migrate deploy` a la base compartida tras OK | Nunca `migrate dev/reset` |

## Fuera de alcance

Logística de devolución, cálculo del plazo a partir de la entrega real, reembolso automático, y el botón de baja de las suscripciones de Lanzate (rama aparte).

---

## Etapa 1 — Modelo y formulario público

### Modelo `WithdrawalRequest` (tabla `withdrawal_requests`)

| Campo | Tipo | Nota |
|---|---|---|
| `id` | cuid | |
| `code` | String único | Formato `ARR-XXXXXXXX` (8 caracteres de un alfabeto sin ambiguos, generado en el servidor) |
| `storeId` | FK `Store` (cascade) | |
| `orderId` | FK `Order` opcional (SetNull) | Solo si el comprador lo indicó y el pedido es de esa tienda |
| `customerName` | String | |
| `customerEmail` | String | |
| `orderReference` | String opcional | Texto libre si no se pudo vincular un pedido |
| `comment` | String opcional | Máximo 1000 caracteres |
| `status` | enum `WithdrawalRequestStatus` | `RECEIVED`, `IN_PROGRESS`, `RESOLVED`, `REJECTED` |
| `rejectionReason` | String opcional | Se usa en la etapa 2 |
| `isLate` | Boolean | `true` si el pedido vinculado tiene más de 10 días desde su alta o entrega |
| `clientIpHash` | String opcional | HMAC de la IP, nunca la IP (mismo util que los pedidos) |
| `createdAt` / `updatedAt` / `respondedAt` | DateTime | |

Índices: `(storeId, status, createdAt)` y `code` único.

### Flujo del formulario

1. Ruta pública `app/[locale]/s/[subdomain]/withdrawal/page.tsx`, sin login. Acepta `?order=<orderId>` para precargar el pedido (etapa 3 enlaza desde el seguimiento).
2. Campos: nombre, email, número de pedido (opcional), comentario (opcional). Con `InputField` y `react-hook-form` + yup, como el checkout.
3. Acción `createWithdrawalRequestAction` (pública, con `actionWrapper`): verifica bot con `checkBotId()`, valida con yup, aplica límites por IP y por email (patrón de `check-storefront-order-limits.service`), crea la solicitud y devuelve el código.
4. Pantalla de confirmación: muestra el código en pantalla.
5. Mail al comprador con el código (`WithdrawalRequestReceivedEmail`), con el nombre de la tienda y qué pasa ahora.
6. Si el pedido se vincula y tiene más de 10 días, `isLate = true`; igual se registra.

### Límites contra abuso

- Máximo de solicitudes por IP por hora y por email por día, en `features/storefront/orders/constants/` o una constante nueva del feature (valores a definir en tareas; sugeridos 5 por hora por IP y 3 por día por email y tienda).
- Un mismo pedido no admite una segunda solicitud abierta: se devuelve el código de la existente.

### Textos

Todo en i18n (`es` y `en`). Los textos legales de la página salen de `agent-os/legal/05-arrepentimiento.md` Parte A, sin los campos `[COMPLETAR]` de cada tienda (la tienda se informa con su nombre y su email de contacto si lo tiene).

---

## Etapa 2 — Lado de la tienda (resumen, se detalla al llegar)

- `NotificationType` nuevo `WITHDRAWAL_REQUESTED` (migración del enum), disparado con `fireNotification({ permission: 'can_update_orders' })`, más mail al dueño.
- Pestaña "Arrepentimientos" con `ToggleGroup` en la sección de pedidos: lista con estado, marca `isLate`, y marca "sin respuesta hace más de 24 h" calculada al leer (sin cron).
- Acciones: pasar a en curso, resolver, rechazar con motivo; acceso al pedido para cancelar o reembolsar con lo que ya existe.

## Etapa 3 — Visibilidad (resumen)

- Enlace "Botón de arrepentimiento" en el encabezado de la tienda (siempre visible, aunque el pie esté apagado) y en el menú móvil.
- Enlace con el pedido precargado desde la página de seguimiento.
- Sube como **minor**, porque es una capacidad nueva visible para el comprador.

---

## Riesgos y puntos abiertos

1. La obligación de las 24 horas para el código y el alcance sobre plataformas están en la lista de dudas para la abogada; el código se entrega en el momento, así que se cumple de todos modos.
2. Sin mail de confirmación de pedido al comprador: el enlace por mail del documento 05 (C.1.2) depende de crear ese mail, que queda fuera de esta serie.
3. Tiendas solo presenciales: el botón igual se muestra (decisión de alcance); si la abogada dice otra cosa, se agrega una opción por tienda.
