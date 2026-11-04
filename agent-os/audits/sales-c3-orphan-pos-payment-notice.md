# C3 (resto) — Avisar al dueño de un pago del QR del POS que queda sin venta

**Estado: implementado (2026-11-04).** Se siguió el plan tal cual, sin desvíos.

Auditoría: `sales-full-audit-2026-10-28.md`, C3 (nota "⏳ Decisión (de `pos-pending-mp-verification.md`, pregunta 3; decidido 2026-11-01, falta implementar)") y la fila C3 de "Qué queda: código". La decisión en sí vive en `pos-pending-mp-verification.md` (pregunta 3, opción (a)), pero ese documento quedó desactualizado: todavía dice "Sin decidir — no implementada" porque la decisión se tomó después, directamente en el audit principal — este plan la retoma de ahí.

> **Para quien implemente:** antes de tocar nada, volvé a leer los archivos citados (otra sesión puede haber cambiado algo desde el 2026-11-04) y ajustá lo que no coincida, anotándolo al final de este documento.

El resto de C3 (firma del webhook, conciliación programada, botón "Verificar pago", que nada se pierda) ya está implementado — `sales-block1-mp-webhooks.md`. Esto es solo el pedazo que quedó pendiente dentro de C3: el aviso del pago huérfano del QR del POS.

---

## Auditoría contra el código (revisado 2026-11-04)

| Lo que dice la nota del audit | Hoy en el código | ¿Sigue? |
|---|---|---|
| "Un pago del QR del POS sin venta asociada hoy solo queda anotado como error en el aviso; nadie se entera." | `apply-mp-payment-to-order.service.ts:101-104`: si el external_reference empieza con `pos:` y no hay ninguna `OrderPayment` que lo encuentre, se llama `markWebhookEventErrorData` con el texto "POS QR payment — verified by the POS when the sale is created" y se devuelve `{ kind: 'pos' }`. Nada se notifica a nadie. | ✅ Sigue |
| "En la conciliación (`reconcile-mp-payments`): busca pagos `pos:` aprobados hace más de 15 minutos que siguen sin venta" | `reconcile-order-mp-payments.service.ts` (`reconcilePendingMpPaymentsService`) solo mira filas `OrderPayment` `PENDING` de **pedidos online abiertos** — nunca pagos del POS, porque un pago huérfano de POS no tiene ninguna fila `OrderPayment` que buscar (la venta nunca se creó). No hay ningún código que busque pagos `pos:` sin fila asociada. | ⏳ Falta hacer |
| "una sola vez por pago" | No existe ningún mecanismo de deduplicación para esto, porque no existe el aviso. | ⏳ Falta hacer |
| "notificación al dueño" | El sistema de notificaciones (`fireNotification`, sin `permission` → solo el dueño) ya existe y se usa para casos similares (`ORDER_PAYMENT_ISSUE`, `ORDER_PAID`). Falta el tipo nuevo. | ⏳ Falta hacer |

---

### Todos los caminos revisados

- **Quién genera el `external_reference` `pos:`:** solo `generatePosMpQrAction` (`features/marketplace/actions/generate-pos-mp-qr.action.ts:32`), con el formato `pos:{storeId}:{nanoid}`. No se guarda en ninguna tabla — vive solo en memoria del navegador hasta que el cajero cobra o cierra. Por eso la búsqueda tiene que ser "¿qué pagó el dueño en Mercado Pago?", no "¿qué referencias generé?".
- **Quién verifica un pago del POS hoy:** `verifyPosMpPaymentsService` (`features/marketplace/services/verify-pos-mp-payments.service.ts`), llamado desde `createOrderTransaction` **antes** de crear la venta. Si la verificación falla o nunca se llama (pestaña cerrada, compu colgada), el pago queda aprobado en Mercado Pago sin ninguna fila `OrderPayment`.
- **Quién más mira pagos "sueltos" de una cuenta de Mercado Pago:** `getPosMpTransferCandidatesService` (transferencias sin referencia, para que el cajero las elija a mano) y `getMpRecentPaymentsService` (tabla de "Pagos recientes" en Configuración). Los dos usan el mismo patrón: `Payment.search({ options: { sort: 'date_created', criteria: 'desc', limit: 20 } })` sin filtro de fecha en la búsqueda (un intento anterior con `range`/`begin_date` volvía vacío sin avisar — comentario en `get-pos-mp-transfer-candidates.service.ts:29-36`) y todo el filtrado se hace en código. Este plan reusa exactamente ese patrón, con status `approved` y `external_reference` que empieza con `pos:{storeId}:` en vez de "sin referencia".
- **Qué pasa si el cajero termina cobrando la venta más tarde** (encuentra el QR pagado y carga la venta a mano con otro medio, o el pago aparece en "Transferencias recibidas" — aunque ese selector excluye justamente los que tienen `external_reference`, así que un pago `pos:` no puede reaparecer ahí): si para entonces ya se mandó el aviso de huérfano, el aviso queda como lo que fue: avisó de un momento real en que la plata entró sin venta. No hay manera de "retractar" el aviso, y no hace falta — el dueño ya sabe que tiene que revisarlo, y si lo carga a mano el pago deja de estar huérfano pero el aviso ya cumplió su función.
- **Qué pasa si el pago nunca se usa** (el cliente pagó por error, o pagó dos veces): el dueño decide devolver la plata desde el panel de Mercado Pago. Esto no lo hace Lanzate, es lo que dice la nota original ("El dueño decide si carga la venta o devuelve la plata").
- **Reservas de stock:** un pago huérfano del POS nunca reservó nada (las reservas son de pedidos online, C4) — no hay nada que liberar.
- **Multi-tienda:** la búsqueda se hace con el token de cada tienda conectada, una por una (mismo patrón que `reconcilePendingMpPaymentsService` ya usa para sus conexiones). Un pago de la tienda A nunca puede aparecer en la búsqueda de la tienda B, porque Mercado Pago solo devuelve los pagos de la cuenta del token usado.
- **Costo de la búsqueda:** una llamada a `Payment.search` por tienda conectada, cada 10 minutos (o una vez por día si falta el pg_cron). Mismo orden de magnitud que `refresh-tokens`, que ya recorre todas las conexiones.

---

## Cambio

### 1. Notificación nueva — `prisma/schema.prisma`

Agregar al enum `NotificationType`:

```prisma
// Pago de MercadoPago del QR del POS, aprobado, que sigue sin venta asociada (block 1, audit C3)
ORPHAN_POS_PAYMENT
```

Migración (`npx prisma migrate dev --name orphan_pos_payment_notification`), mismo formato que `20261029211808_order_payment_issue_notification/migration.sql`:

```sql
-- AlterEnum
ALTER TYPE "NotificationType" ADD VALUE 'ORPHAN_POS_PAYMENT';
```

Si `prisma migrate dev` muestra drift inesperado (no solo este `ALTER TYPE`), **parar y avisar** — no resolverlo solo (la base de dev es compartida).

### 2. Payload — `features/notifications/types/notification.types.ts`

```ts
export interface OrphanPosPaymentPayload {
  storeId: string;
  storeName: string;
  mpPaymentId: string;
  amount: number;
  approvedAt: string; // ISO
}
```

### 3. Servicio nuevo — `features/sales/services/notify-orphan-pos-mp-payments.service.ts`

Mismo estilo que `reconcile-order-mp-payments.service.ts` (prisma directo, sin capa `data/` separada, porque es un job de cron).

```ts
const ORPHAN_POS_PAYMENT_MIN_AGE_MS = 15 * 60 * 1000

export type NotifyOrphanPosMpPaymentsResult = { checked: number; notified: number; failed: number }

export async function notifyOrphanPosMpPaymentsService(now = new Date()): Promise<NotifyOrphanPosMpPaymentsResult> {
  const connections = await prisma.storeMercadoPagoConnection.findMany({
    where: { status: 'CONNECTED', accessTokenEncrypted: { not: null }, store: { deletedAt: null } },
    select: { storeId: true, accessTokenEncrypted: true, store: { select: { name: true } } },
  })

  const result = { checked: 0, notified: 0, failed: 0 }

  for (const connection of connections) {
    result.checked += 1
    try {
      const accessToken = decryptToken(connection.accessTokenEncrypted!)
      const config = getMercadoPagoConfigForToken(accessToken)
      const search = await new Payment(config).search({ options: { sort: 'date_created', criteria: 'desc', limit: 20 } })
      const prefix = `${MP_QR_EXTERNAL_REFERENCE_PREFIX}:${connection.storeId}:`

      const candidates = (search.results ?? []).filter((p) => {
        if (p.id == null || p.status !== 'approved' || !p.external_reference?.startsWith(prefix)) return false
        const approvedAt = p.date_approved ?? p.date_created
        if (!approvedAt) return false
        return now.getTime() - new Date(approvedAt).getTime() >= ORPHAN_POS_PAYMENT_MIN_AGE_MS
      })
      if (candidates.length === 0) continue

      const ids = candidates.map((p) => String(p.id))
      const used = await prisma.orderPayment.findMany({ where: { mpPaymentId: { in: ids } }, select: { mpPaymentId: true } })
      const usedIds = new Set(used.map((u) => u.mpPaymentId))

      for (const candidate of candidates) {
        const mpPaymentId = String(candidate.id)
        if (usedIds.has(mpPaymentId)) continue

        const alreadyNotified = await prisma.notification.findFirst({
          where: { storeId: connection.storeId, type: 'ORPHAN_POS_PAYMENT', payload: { path: ['mpPaymentId'], equals: mpPaymentId } },
          select: { id: true },
        })
        if (alreadyNotified) continue

        fireNotification({
          storeId: connection.storeId,
          type: 'ORPHAN_POS_PAYMENT',
          payload: {
            mpPaymentId,
            amount: candidate.transaction_amount ?? 0,
            approvedAt: candidate.date_approved ?? candidate.date_created ?? now.toISOString(),
          },
          // no permission: this one goes to the owner only, per the decision ("se avisa al dueño")
        })
        result.notified += 1
      }
    } catch (error) {
      result.failed += 1
      console.error(`[notify-orphan-pos-mp] store ${connection.storeId}:`, errorMessageOf(error))
    }
  }

  return result
}
```

Notas sobre el diseño:
- **No en el webhook, solo en la conciliación** — ya decidido en el audit: en un cobro normal el pago de Mercado Pago llega *antes* que la venta (el cajero recién crea la venta cuando ve el pago confirmado), así que mirar esto en el webhook avisaría en cada QR cobrado normalmente. Este servicio es nuevo y separado de `applyMpPaymentToOrderService`; no se toca el camino `kind: 'pos'` que ya existe ahí.
- **Dedup con una lectura antes de notificar, no con una tabla nueva.** Se reusa `Notification.payload` con el mismo patrón que ya existe en el código (`get-deletion-state-by-code.data.ts:26-29`, filtro Prisma por `path` + `equals` sobre JSON). `fireNotification` es "fire-and-forget" por diseño (no se espera su promesa, mismo patrón que `fireLog`): entre que se decide notificar y que la fila queda en la base pasan milisegundos, muy por debajo de los 10 minutos entre corridas, así que el próximo ciclo ya la va a encontrar. Si dos corridas se superponen (el cron diario de Vercel y el pg_cron de Supabase disparan casi juntos), existe un margen chico para notificar el mismo pago dos veces — igual de aceptable que otros límites ya documentados en el audit (📌), y se anota como tal.
- **Por qué `limit: 20` sin filtro de fecha en la búsqueda:** mismo motivo documentado en `get-pos-mp-transfer-candidates.service.ts` — un filtro de fecha en la llamada a Mercado Pago volvía vacío sin ningún error. Si una tienda hace más de 20 pagos de Mercado Pago en una corrida de 10 minutos, un huérfano podría quedar afuera de la ventana antes de ser detectado; es el mismo riesgo aceptado que ya corre "Transferencias recibidas".
- **Por qué no hay límite superior de antigüedad** (a diferencia de `reconcilePendingMpPaymentsService`, que corta a los 7 días): no hace falta — el dedup por `Notification` ya evita renotificar, y los primeros 20 resultados de una tienda poco activa simplemente van a seguir trayendo el mismo pago viejo hasta que algo más nuevo lo saque de la lista (y para entonces ya fue notificado, así que no importa).

### 4. Ruta — `app/api/sales/reconcile-mp-payments/route.ts`

Se llama junto a `reconcilePendingMpPaymentsService`, en la misma corrida (misma frecuencia, mismo secreto, sin agregar un cron nuevo):

```ts
const [pending, orphans] = await Promise.all([
  reconcilePendingMpPaymentsService(),
  notifyOrphanPosMpPaymentsService(),
])
console.log(`[reconcile-mp] checked=${pending.checked} paid=${pending.paid} failed=${pending.failed}`)
console.log(`[notify-orphan-pos-mp] checked=${orphans.checked} notified=${orphans.notified} failed=${orphans.failed}`)
return Response.json({ ...pending, orphanPosPayments: orphans })
```

Si uno de los dos tira (no debería — cada uno ya atrapa sus propios errores por conexión/orden), que la ruta responda 500 sigue siendo correcto: Mercado Pago no reintenta esta ruta (no es un webhook de MP), es un cron que se vuelve a llamar solo en 10 minutos.

### 5. Mensajes — `features/notifications/constants/notification-display.constants.ts`, `utils/format-notification-message.ts`, `messages/es.json`, `messages/en.json`

- **Icono:** mismo que `ORDER_PAYMENT_ISSUE` (`CreditCard`, variant `warning`) — ya importado en ese archivo.
- **Mensaje**, con el texto de la nota original ("Entró un pago de Mercado Pago de $X por QR de la caja, sin venta registrada (pago #id)"), formateando el monto con `formatCurrency` (`features/global/utils/format-currency.ts`), igual unidad (pesos, no centavos) que usa `candidate.transaction_amount`:

```ts
case 'ORPHAN_POS_PAYMENT':
  return t('ORPHAN_POS_PAYMENT', {
    amount: formatCurrency(Number(payload.amount ?? 0)),
    mpPaymentId: String(payload.mpPaymentId ?? '?'),
    storeName: String(payload.storeName ?? '?'),
  });
```

- `es.json` (junto a `ORDER_PAYMENT_ISSUE`, dentro de `global.accountNotifications.types`):
  `"ORPHAN_POS_PAYMENT": "Entró un pago de Mercado Pago de {amount} por QR de la caja en {storeName}, sin venta registrada (pago #{mpPaymentId})"`
- `en.json`, mismo lugar:
  `"ORPHAN_POS_PAYMENT": "A MercadoPago payment of {amount} came in through the POS QR at {storeName} with no sale on record (payment #{mpPaymentId})"`

No hace falta tocar `notification-item-row.tsx`: no linkea a ningún pedido (no hay ninguno) y el componente ya no hace nada específico por tipo más allá de icono + mensaje + nombre de tienda.

---

### Tests

**Nuevo:** `__tests__/features/sales/services/notify-orphan-pos-mp-payments.service.test.ts` — unitario, mismo estilo que `__tests__/features/marketplace/services/get-pos-mp-transfer-candidates.service.test.ts` (se mockea el módulo `mercadopago`, `@/lib/prisma` y `@/features/notifications/utils/fire-notification`; nunca contra la base real, porque no hay nada de dominio que verificar más allá del filtro y la deduplicación):

- encuentra un pago `pos:{storeId}:...` aprobado hace más de 15 minutos, sin `OrderPayment` y sin notificación previa → llama `fireNotification` una vez, sin `permission`, con el `mpPaymentId` y el monto correctos;
- no notifica un pago aprobado hace menos de 15 minutos;
- no notifica un pago cuyo `mpPaymentId` ya está en `OrderPayment` (la venta se terminó cargando);
- no notifica un pago para el que ya existe una `Notification` con ese `mpPaymentId` (dedup);
- no notifica un pago sin `external_reference` o con uno que no empieza con `pos:{storeId}:` (por ejemplo, de otra tienda o una transferencia sin referencia — ese caso es de "Transferencias recibidas", no de este punto);
- no notifica un pago que no está `approved`;
- recorre varias tiendas conectadas, cada una con su propio token, y un fallo en una (la búsqueda de Mercado Pago tira) no frena a las demás (`failed` cuenta, `checked` sigue avanzando);
- no revienta ni notifica si no hay tiendas conectadas.

**Existentes que tienen que seguir pasando** (no se tocan, pero comparten archivos/rutas):
- `__tests__/features/sales/mp-payments-block1.integration.test.ts` (la ruta y `reconcilePendingMpPaymentsService` no cambian de comportamiento, solo se les suma un paso nuevo en el mismo `route.ts`);
- `__tests__/features/marketplace/services/get-pos-mp-transfer-candidates.service.test.ts` (mismo patrón de búsqueda, pero archivo distinto, sin tocar);
- `__tests__/features/marketplace/services/verify-pos-mp-payments.service.test.ts` (no se toca `verifyPosMpPaymentsService`).

---

## Documentación (al terminar)

- **Este documento:** `Estado` a `implementado (<fecha>)`, con `## Lo que cambió al implementar` si algo se desvió del plan.
- **`sales-full-audit-2026-10-28.md`:**
  - la nota de C3 (línea ~240, "⏳ Decisión... falta implementar") pasa a `✅ Hecho (<fecha>): ...` con el link a este documento;
  - la fila `C3` de la tabla "Qué queda: código" (línea ~103) se saca, porque no queda nada pendiente de C3;
  - el título de C3 ya dice "✅ Resuelto (2026-10-29)" — no cambia, porque el estado del título mira el problema original (avisos que se pierden), no esta nota que apareció después;
  - la línea de "Qué queda: probar" que menciona C3 (sandbox) sigue aplicando — este pedazo también necesita probarse en sandbox (no se puede generar un pago huérfano real sin cobrar con un QR de verdad y dejarlo sin cargar la venta).
- **`pos-pending-mp-verification.md`:** la pregunta 3 pasa de "Sin decidir — no implementada" a "Implementada (`sales-c3-orphan-pos-payment-notice.md`)", y la línea de "Pendiente real" se actualiza.
- **`pos-manual-test-plan.md`:** una fila nueva en la sección "Auditoría 2026-10-28 · Bloque 1 — Avisos de Mercado Pago" (sigue la numeración `W.`, la siguiente después de `W.9` es `W.10`): cobrar con el QR del POS, cerrar la pantalla antes de que el cajero cargue la venta (o directamente no cargarla), esperar más de 15 minutos y que corra la conciliación → llega la notificación al dueño con el monto y el id del pago, una sola vez aunque la conciliación vuelva a correr.
- **`sales-block1-mp-webhooks.md`:** la línea que documenta el `kind: 'pos'` del webhook como "la pregunta 3, sin decidir, de `pos-pending-mp-verification.md`" (línea 222) se actualiza para apuntar a este documento, y la entrada de "Fuera de alcance" que menciona la misma pregunta se marca como implementada.
- **`sales-block3-reservations-and-abuse.md`:** su propia entrada de "Fuera de alcance" que menciona la pregunta 3 también se marca como implementada.

---

## Fuera de alcance

- **Retractar o "resolver" el aviso cuando el dueño carga la venta a mano más tarde.** El aviso cumplió su función (avisar que hubo plata sin venta en ese momento); no hay una UI de "marcar como resuelto" para este tipo de notificación, igual que no la hay para `ORDER_PAYMENT_ISSUE`.
- **Una acción para que el dueño cargue la venta directamente desde la notificación.** La nota original dice "el dueño decide si carga la venta o devuelve la plata" — las dos siguen siendo manuales, por fuera de Lanzate (devolver desde el panel de Mercado Pago) o adentro (cobrar una venta nueva a mano, eligiendo "Mercado Pago (alias) · sin verificar" o dejándola sin método de pago exacto).
- **Transferencias al alias sin referencia** (la opción (a) de la pregunta 1 de `pos-pending-mp-verification.md`): esas ya se manejan con "Transferencias recibidas" (`getPosMpTransferCandidatesService`), que de hecho excluye justo lo que este punto busca (pagos **con** `external_reference`). No se tocan.
- **Un botón o pantalla para ver la lista de pagos huérfanos sin cargar.** Solo la notificación de la campanita, como pide la decisión original.

---

## Lo que cambió al implementar

Nada se desvió del plan. Para que quede trazado con lo que de verdad quedó en el código:

- Migración `20261104105410_orphan_pos_payment_notification` (`ALTER TYPE "NotificationType" ADD VALUE 'ORPHAN_POS_PAYMENT'`), aplicada sin drift.
- Servicio nuevo `features/sales/services/notify-orphan-pos-mp-payments.service.ts` (`notifyOrphanPosMpPaymentsService`), llamado desde `app/api/sales/reconcile-mp-payments/route.ts` junto a `reconcilePendingMpPaymentsService`, con `Promise.all` (misma corrida, mismo secreto, sin cron nuevo). La respuesta de la ruta ahora incluye `orphanPosPayments: { checked, notified, failed }`.
- `features/notifications/types/notification.types.ts`: `OrphanPosPaymentPayload`.
- `features/notifications/constants/notification-display.constants.ts`: mismo ícono y color que `ORDER_PAYMENT_ISSUE` (`CreditCard`, `warning`).
- `features/notifications/utils/format-notification-message.ts`: nuevo caso, con el monto formateado por `formatCurrency` (pesos, no centavos — `candidate.transaction_amount` ya viene en pesos de Mercado Pago).
- `messages/es.json` y `messages/en.json`: texto nuevo en `global.accountNotifications.types.ORPHAN_POS_PAYMENT`.
- Tests: `__tests__/features/sales/notify-orphan-pos-mp-payments.service.test.ts` (9 casos, unitarios — mock de `mercadopago`, `@/lib/prisma` y `fireNotification`, sin tocar la base real, mismo patrón que `get-pos-mp-transfer-candidates.service.test.ts`).
- `bunx tsc --noEmit`: 0 errores nuevos (los preexistentes de `showInStorefront` en fixtures de tests, sin tocar). `eslint`: 0 errores en los archivos tocados. `bun test` del archivo nuevo (9/9) y de `mp-payments-block1.integration.test.ts` (22/22, sin regresiones, ya que ese archivo cubre la misma ruta y el mismo `reconcilePendingMpPaymentsService`).
