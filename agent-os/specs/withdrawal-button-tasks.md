# Tasks: botón de arrepentimiento

Spec: `agent-os/specs/withdrawal-button.md`. Este archivo detalla la **etapa 1** (`feature/withdrawal-request-form`). Las etapas 2 y 3 se detallan al terminar la anterior.

Feature nueva: `features/withdrawal-requests/` (`actions/`, `data/`, `services/`, `schemas/`, `constants/`, `types/`, `components/`, `utils/`, `__tests__/`, `index.ts`). Los tipos van en `*.types.ts` y las constantes en `constants/`.

---

## Bloque 1 — Modelo y migración

### T01 — Schema de Prisma
**Archivo:** `prisma/schema.prisma`
- Enum `WithdrawalRequestStatus { RECEIVED IN_PROGRESS RESOLVED REJECTED }`.
- Modelo `WithdrawalRequest` con los campos del spec, `@@map("withdrawal_requests")`, `@@unique([code])`, `@@index([storeId, status, createdAt])`.
- Relaciones inversas en `Store` y `Order` (`withdrawalRequests`).

### T02 — Migración
**Archivo:** `prisma/migrations/<timestamp>_add_withdrawal_requests/migration.sql`
- Solo `CREATE TYPE`, `CREATE TABLE`, índices y claves foráneas. Sin tocar tablas existentes.
- **No se aplica sola.** Se corre `bunx prisma migrate status` y, con el OK del usuario, `bunx prisma migrate deploy` (base compartida; nunca `migrate dev/reset`).

---

## Bloque 2 — Núcleo (sin UI)

### T03 — Constantes
**Archivo:** `features/withdrawal-requests/constants/withdrawal-request.constants.ts`
- `WITHDRAWAL_WINDOW_DAYS = 10`, `WITHDRAWAL_CODE_PREFIX = 'ARR-'`, `WITHDRAWAL_CODE_LENGTH = 8`, alfabeto sin caracteres ambiguos, `MAX_REQUESTS_PER_IP_PER_HOUR = 5`, `MAX_REQUESTS_PER_EMAIL_PER_DAY = 3`, `MAX_COMMENT_LENGTH = 1000`.
- `features/withdrawal-requests/constants/withdrawal-request.messages.ts`: claves de error y éxito (i18n).

### T04 — Tipos
**Archivo:** `features/withdrawal-requests/types/withdrawal-request.types.ts`
- `CreateWithdrawalRequestInput`, `CreateWithdrawalRequestResult { code, isLate }`, props de los componentes.

### T05 — Generador de código
**Archivo:** `features/withdrawal-requests/utils/generate-withdrawal-code.ts`
- Función pura con `crypto.randomInt`; devuelve `ARR-XXXXXXXX`. Test: formato, solo caracteres del alfabeto, no repite en 1000 corridas.

### T06 — Cálculo de "fuera de plazo"
**Archivo:** `features/withdrawal-requests/utils/is-withdrawal-late.ts`
- `isWithdrawalLate(orderDate: Date | null, now: Date): boolean`: `true` si pasaron más de `WITHDRAWAL_WINDOW_DAYS` días corridos; `false` si no hay fecha. Test: 9, 10 y 11 días, sin fecha.

### T07 — Schema de validación
**Archivo:** `features/withdrawal-requests/schemas/create-withdrawal-request.schema.ts`
- yup: `subdomain` o `storeId`, `customerName` (obligatorio), `customerEmail` (formato email, obligatorio), `orderReference` (opcional), `comment` (opcional, máx. `MAX_COMMENT_LENGTH`). Mensajes como claves i18n.

### T08 — Datos
**Archivos:** `features/withdrawal-requests/data/*.data.ts`
- `create-withdrawal-request.data.ts` (con reintento si el código choca con el índice único).
- `find-open-withdrawal-for-order.data.ts` (solicitud abierta del mismo pedido).
- `count-recent-withdrawal-requests.data.ts` (por `clientIpHash` y por email, con ventana).
- `find-order-for-withdrawal.data.ts`: busca el pedido por id o número dentro de la tienda y devuelve fecha y datos mínimos. Nunca cruza tiendas.

### T09 — Servicio
**Archivo:** `features/withdrawal-requests/services/create-withdrawal-request.service.ts`
1. Resuelve la tienda por subdominio.
2. Aplica los límites por IP y por email (error si se exceden).
3. Si indicó pedido: lo vincula si es de esa tienda; si ya hay una solicitud abierta para él, devuelve su código.
4. Calcula `isLate`, genera el código y guarda.
5. Devuelve `{ code, isLate }`.

---

## Bloque 3 — Acción y mail

### T10 — Acción pública
**Archivo:** `features/withdrawal-requests/actions/create-withdrawal-request.action.ts`
- `'use server'`, `actionWrapper`, `checkBotId()` (igual que el checkout de invitado), validación yup, `getClientIpHash()`, llama al servicio, envía el mail y devuelve `formatSuccess` con el código. Si el mail falla, la solicitud igual queda guardada: se registra el error y la pantalla muestra el código.

### T11 — Mail al comprador
**Archivos:** `features/global/components/email-templates/WithdrawalRequestReceivedEmail.tsx`, export en `index.ts` de esa carpeta, props en `features/global/types/email.types.ts`.
- Con `EmailLayout`: saludo, tienda, código destacado (`EmailCode`), qué pasa ahora (la tienda responderá), y una frase que aclara que el código es la constancia.
- `features/withdrawal-requests/services/send-withdrawal-request-email.service.ts`: usa `sendEmail`, nunca lanza (como `sendDigitalDownloadEmailService`).
- Texto sin guion largo (el tono se revisa al final con Arturo).

---

## Bloque 4 — Interfaz pública

### T12 — Página y formulario
**Archivos:**
- `app/[locale]/s/[subdomain]/withdrawal/page.tsx` (servidor): carga la tienda con `getStorePublicDataAction`, lee `?order=`, y renderiza el contenedor. Estilo de la tienda con las variables `--sf-*`.
- `features/withdrawal-requests/components/withdrawal-request-form.tsx` (cliente): `react-hook-form` + `yupResolver`, `InputField` (con `placeholder`), `mode: 'onChange'`, botón deshabilitado hasta que sea válido. Sin `<button>` ni `<input>` nativos: usar los componentes globales.
- `features/withdrawal-requests/components/withdrawal-request-confirmation.tsx`: muestra el código, el aviso de "te enviamos un mail" y un enlace de vuelta a la tienda.
- Texto legal de la parte A del documento 05, en i18n.

### T13 — Mensajes
**Archivos:** `messages/es.json` y `messages/en.json`, namespace `storefront.withdrawal`: título, derecho, cómo se ejerce, devolución, reintegro, casos en que no aplica, campos, errores, confirmación.

---

## Bloque 5 — Pruebas y cierre

### T14 — Tests (`bun run test --jobs N withdrawal`)
- Unidad: generador de código, `isWithdrawalLate`, schema (email inválido, comentario largo).
- Servicio con prisma simulado: límite por IP, límite por email, pedido de otra tienda (se ignora), solicitud abierta repetida (misma respuesta), código repetido (reintento).
- Componente con `render-with-intl`: el botón queda deshabilitado hasta completar nombre y email válidos; muestra el código al confirmar.
- Nada de `*.dbtest.ts` contra la base compartida.

### T15 — Gate
- `node_modules/.bin/tsc.exe --noEmit`, `npx eslint` de los archivos nuevos, `bun run test --jobs N withdrawal`, `git checkout bun.lock` si cambió.
- Fila nueva en `agent-os/refactor-log.md` si corresponde y en `agent-os/legal/06` la marca de avance de la sección 3.

### T16 — Prueba manual (pasos para el usuario)
1. Abrir `/es/s/<tienda>/withdrawal` sin sesión: completar nombre y email; ver el código.
2. Revisar que llegó el mail con el mismo código.
3. Repetir con un número de pedido de la tienda y con uno de otra tienda.
4. Enviar 6 veces seguidas: la sexta debe frenar por límite.

---

## Etapas siguientes

- **Etapa 2:** `NotificationType.WITHDRAWAL_REQUESTED`, aviso (`fireNotification`, `can_update_orders`) y mail al dueño, pestaña "Arrepentimientos" con `ToggleGroup` en pedidos, acciones de estado, marca de 24 h.
- **Etapa 3:** enlace en el encabezado y el menú móvil, y enlace desde el seguimiento con el pedido precargado (minor al mergear).


---

## Etapa 2a (hecha)

- Migración: valor `WITHDRAWAL_REQUESTED` en `NotificationType` (aplicada con `migrate deploy`).
- `isOrderEmailMatch`, `verified` y `orderNumber` en el servicio de alta; `notifyStoreOfWithdrawalService` (campanita y mail al dueño, solo verificadas y solo la primera vez); mail `WithdrawalRequestStoreEmail`.
- Datos: `listWithdrawalRequestsData`, `countOpenWithdrawalRequestsData`, `getWithdrawalRequestDetailData` (siempre con `storeId`).
- Pantallas: `orders/withdrawals` (lista) y `orders/withdrawals/[requestId]` (detalle); selector `OrdersViewToggle` en Pedidos y en Arrepentimientos.
- Tests: utilidades, servicio de aviso, alta con `verified`, componentes del panel (65 en total del feature).

## Etapa 2b (pendiente)

- Tabla `withdrawal_request_messages` (migración aditiva) y acciones del panel: responder por mail (con `replyTo` del email de la sucursal principal o, si no hay, el del dueño), pasar a en curso, resolver, rechazar con motivo.
- Mails al comprador en cada cambio de estado y el historial de mensajes dentro del detalle.
- Rama aparte y prioritaria: cerrar la solicitud al reembolsar el pedido vinculado.
