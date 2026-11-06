# M17 (resto) — Interruptor "Reservas" nuevo, y el bug que encontramos al planificarlo

**Estado: implementado (2026-11-03).** Se siguió el plan tal cual, sin ajustes.

- Migración: `20261103132025_add_reservations_enabled_to_checkout_settings`.
- Tests: `pos-order-rules.test.ts` (nuevo `describe` de 4 casos puros), `later-payments.test.ts` (nuevo `describe` de "Reservas" apagada, 4 casos, y uno más confirmando el arreglo del bug de la tienda online, 3 casos) — los 22 del archivo pasan contra la base real, y los 47 de `pos-order-rules.test.ts`.
- `tsc --noEmit` y `eslint` limpios sobre todos los archivos tocados (los errores que quedan son preexistentes, ajenos a este cambio).
- Nada quedó distinto del plan: mismo nombre de campo, mismos textos, el bug se arregló en el mismo cambio.

Auditoría: `sales-full-audit-2026-10-28.md`, M17 (nota "Falta implementar — un interruptor 'Reservas' nuevo" y "Falta implementar — renombrar el interruptor de 'Pagar después'").

> **Para quien implemente:** antes de tocar nada, volvé a leer los archivos citados. Si alguna línea ya no coincide, ajustá el plan y anotalo al final.

---

## Decisión (2026-11-03)

El dueño puede querer que los cajeros **siempre cobren**, sin poder apartar mercadería ni con seña. Se agrega un interruptor nuevo, **"Reservas"** (`reservationsEnabled`), independiente de "Pagar después":

- **"Reservas" apagado:** "Reservar" desaparece del POS (menú y atajo `3`) y el servidor lo rechaza siempre — con seña o sin ella. No hay reemplazo: solo quedan "Cobrar ahora" y, si "Pagar después" está prendido, "Sin cobrar".
- **"Reservas" prendido (default):** todo sigue como hoy. Reservar con seña siempre se permite; reservar sin seña sigue dependiendo de "Pagar después", como ya está.
- **Sin efecto retroactivo:** apagar el interruptor no toca las reservas que ya existen, solo bloquea crear una nueva.
- **Solo POS.** La tienda online no tiene un botón "Reservar": cada pedido online *es* técnicamente una reserva (es cómo se aparta stock mientras el comprador paga), con su propio vencimiento (30 min Mercado Pago / 48 h el resto, D4). Apagar "Reservas" en el POS no debe afectar la tienda online — si la afectara, cerraría la tienda. Ver el hallazgo de abajo: esto ya es un problema con el interruptor que existe hoy.
- **Sin aviso en ventas sin conexión:** a diferencia de "Pagar después" (que deja una nota y sigue si la venta es sin conexión), "Reservar" con el interruptor apagado se rechaza siempre, incluso en el camino offline. Es intencional: si el cajero pudiera marcarla "sin conexión" para esquivar el bloqueo, el interruptor no serviría para nada.

**Además, en el mismo cambio:** renombrar el interruptor de "Pagar después" — hoy se llama "Envíos/retiros sin pago" y no se entiende que es ese (nota ya decidida, sin implementar).

---

## 🔴 Hallazgo (2026-11-03): "Envíos/retiros sin pago" apagado ya rompe la tienda online, hoy

Esto no estaba en el pedido original; apareció al revisar el código para planificar "Reservas". Lo marco en rojo porque es un bug activo en algo que la auditoría da por ✅ Resuelto (M17).

- **Por qué:** `create-order-transaction.service.ts:354-369` llama a `checkPayLaterAllowed` para **cualquier canal**, con `checkoutMode` y `payments` tal como vienen. La tienda online (`map-storefront-order-input.ts`) siempre manda `checkoutMode: 'RESERVED', payments: []`. Si `payLaterEnabled` está apagado, la regla ve "RESERVED sin seña" y devuelve `RESERVED_WITHOUT_DEPOSIT`. Como un pedido de la tienda nunca es "sin conexión" (`moment.offline` solo lo pone el POS), esto no queda como aviso: **tira el error y el pedido no se crea.**
- **Quién lo pisa:** cualquier tienda que apague "Envíos/retiros sin pago" (el interruptor existe y está prendido por default, así que hoy puede estar pasando desapercibido, pero cualquiera que lo apague rompe su tienda online por completo).
- **Por qué nadie lo vio:** `sales-m17-pay-later-server.md` (el plan original de M17) dice "la tienda online no está afectada: siempre crea RESERVED con su propio vencimiento" — cierto **antes** de que `checkPayLaterAllowed` se conectara a la transacción compartida; nadie volvió a mirarlo después. No hay ningún test que pruebe `createStorefrontOrderService` con el ajuste apagado.
- **Arreglo (va en este mismo cambio, es la misma función):** en `create-order-transaction.service.ts`, no llamar a `checkPayLaterAllowed` cuando `channel !== 'POS'`. La regla es, por su propio comentario, "el gemelo del servidor de la regla de la pantalla del POS" — la tienda online no tiene esa pantalla ni ese botón, no debería pasar por ahí. Con esto, ni "Pagar después" ni la nueva "Reservas" afectan nunca a la tienda online.

---

## Auditoría contra el código (revisado 2026-11-03)

| Lo que dice la auditoría/el chat | Hoy en el código | ¿Sigue? |
|---|---|---|
| Reservar con seña siempre permitido, sin mirar ningún interruptor | `check-pay-later-allowed.ts:25`: `RESERVED` sin seña (`!payments.some(p => p.amount > 0)`) es lo único que mira; con seña, `return null` sin más preguntas | Sí, y es la base de "Reservas apagado" también debe mirarlo antes que nada |
| "Reservar" nunca se esconde en el menú del POS | `checkout-single-step.tsx:79-85`: `availableModes` solo filtra `UNPAID`; `pos-checkout-form-content.tsx:444-447`: el atajo `3` (RESERVED) nunca está condicionado | Sí, hay que agregar el filtro y el condicional |
| La tienda online siempre reserva sin seña | `map-storefront-order-input.ts`: `checkoutMode: 'RESERVED', payments: []`, siempre | Sí — y por eso el hallazgo de arriba |
| `payLaterEnabled` tiene de todo: UI, servidor, tests | `payment-settings-card.tsx`, `check-pay-later-allowed.ts`, `pos-order-rules.test.ts`, `later-payments.test.ts` | Sí, es el patrón a copiar para `reservationsEnabled` |

---

## Cambio

### 1. Esquema y migración

`prisma/schema.prisma`, modelo `StoreCheckoutSettings`: un campo más, al lado de `payLaterEnabled`.

```prisma
reservationsEnabled Boolean @default(true) @map("reservations_enabled")
```

Migración nueva (mismo patrón que `20260419003446_add_per_branch_payment_methods_to_checkout_settings`):

```sql
-- AlterTable
ALTER TABLE "store_checkout_settings" ADD COLUMN     "reservations_enabled" BOOLEAN NOT NULL DEFAULT true;
```

### 2. Capa de datos

- `get-checkout-settings.data.ts`: sumar `reservationsEnabled` al `select` y al `create` del upsert (default `true`, igual que `payLaterEnabled`).
- `upsert-checkout-settings.data.ts`: sumarlo al `select`, `create` y `update`.

### 3. Tipos y esquema

- `checkout-settings.types.ts`: `reservationsEnabled: boolean` en `CheckoutSettingsRow` y en `UpdatePaymentCheckoutSettingsInput`.
- `checkout-settings.schema.ts`: `reservationsEnabled: yup.boolean().required()`.

### 4. Acción — `update-store-payment-checkout-settings.action.ts`

Sumar `reservationsEnabled: input.reservationsEnabled` al objeto que recibe `upsertCheckoutSettingsData` (mismo lugar que `payLaterEnabled`).

### 5. Regla del servidor — `check-pay-later-allowed.ts` + `create-order-transaction.service.ts`

- **El carve-out del hallazgo:** en `create-order-transaction.service.ts`, envolver el bloque de `checkPayLaterAllowed` (líneas 354-369) en `if (channel === 'POS') { ... }`. Ni esta regla ni la nueva corren para `STOREFRONT`.
- **`CheckPayLaterAllowedInput`** (`pos-order-rules.types.ts`): sumar `reservationsEnabled: boolean`.
- **`checkPayLaterAllowed`**: antes de la rama de `RESERVED_WITHOUT_DEPOSIT`, agregar:
  ```ts
  if (checkoutMode === 'RESERVED' && !reservationsEnabled) return 'RESERVED_DISABLED'
  ```
  (con seña o sin seña — no mira `payments`). Si `reservationsEnabled` es `true`, sigue exactamente como hoy.
- **`PayLaterViolation`**: sumar `'RESERVED_DISABLED'` a la unión.
- **En el llamador:** `if (payLaterViolation === 'RESERVED_DISABLED') throw new PosOrderError(ORDER_ERROR_MESSAGES.RESERVATIONS_NOT_ENABLED)` — **siempre** tira error, incluso si `moment.offline` es `true` (a propósito: sin esto, un cajero podría esquivar el bloqueo marcando la venta como "sin conexión"). No hay código de aviso nuevo en `OfflineSaleWarning`.

### 6. Pantalla del POS

- `checkout-single-step.tsx`: `availableModes` filtra también `RESERVED` cuando `reservationsEnabled` es `false` (mismo patrón que el filtro de `UNPAID`).
- `pos-checkout-form-content.tsx`:
  - el atajo `3` no hace nada si `!reservationsEnabled` (igual que el atajo `2` con `payLaterEnabled`);
  - un `useEffect` nuevo: si se apaga el interruptor con `checkoutMode === 'RESERVED'` ya elegido, vuelve a `PAID` (mismo patrón que el de `UNPAID`→`PAID`).
- 📌 **Nice-to-have, no bloqueante:** el selector de "modo de venta por default" (`pos-checkout-card.tsx`, `StorePosSettings.defaultCheckoutMode`) sigue ofreciendo "Reservado" aunque el interruptor esté apagado. Si se elige y el interruptor está apagado, el POS lo corrige solo (por el `useEffect` de arriba) al abrir una venta nueva. Se puede dejar así o sacar la opción de ese selector también; no es necesario para que ande bien.

### 7. Pantalla de Ajustes — `payment-settings-card.tsx`

- Un `<Item>` nuevo, mismo patrón que `payLater`/`fiado`: `useState(checkoutSettings.reservationsEnabled)`, su línea en el chequeo de `isDirty`, su `Switch`, y se manda en `handleSave`.
- **Rename del interruptor existente** (decisión ya tomada, sin implementar): el texto de `payLater.label` pasa de "Envíos/retiros sin pago" a **"Pagar después"**, con descripción **"Permite guardar una venta sin cobrarla, o reservar sin seña, para completar el pago más tarde."** (texto a confirmar/ajustar).

### 8. Mensajes

- `messages.ts`, `ORDER_ERROR_MESSAGES`: `RESERVATIONS_NOT_ENABLED: 'errors.order.reservationsNotEnabled'`.
- `es.json` / `en.json`, bloque `errors.order`:
  - `reservationsNotEnabled`: *"La tienda no tiene habilitadas las reservas: cobrá la venta completa."* / *"This store doesn't allow reservations: charge the sale in full."*
- `es.json` / `en.json`, `store.settings.payments.globalSettings`:
  - `payLater.label`: *"Pagar después"* (antes "Envíos/retiros sin pago"); `payLater.description` ajustada (ver punto 7).
  - `reservations.label`: *"Reservas"*; `reservations.description`: *"Permite apartar stock para un cliente sin cobrar todo en el momento, con o sin seña. Apagado, la caja no ofrece \"Reservar\" y siempre pide cobrar entero."*

### 9. Tests

- `pos-order-rules.test.ts`: un `describe` nuevo junto al de `checkPayLaterAllowed`, mismo estilo sin base de datos:
  - `reservationsEnabled: false` + `RESERVED` con seña → `RESERVED_DISABLED`;
  - `reservationsEnabled: false` + `RESERVED` sin seña → `RESERVED_DISABLED` (no `RESERVED_WITHOUT_DEPOSIT`);
  - `reservationsEnabled: true` → sin cambios, los casos de hoy siguen iguales;
  - `reservationsEnabled: false` + `PAID`/`UNPAID` → sin efecto.
- `later-payments.test.ts`: un `describe` nuevo ("Reservas" apagado), mismo armado que el de "Envíos/retiros sin pago" (`turnReservationsOff()`, `sale({ checkoutMode: 'RESERVED', ... })`, `expectError(..., RESERVATIONS_NOT_ENABLED)`), incluido un caso **offline** que confirma que se rechaza igual (no se registra como aviso).
- **Nuevo, por el hallazgo:** un test de `createStorefrontOrderService` (no existía ninguno así) con `payLaterEnabled: false` **y** con `reservationsEnabled: false` → en los dos casos, el pedido de la tienda se crea igual, sin error. Este test falla con el código de hoy (confirma el bug) y pasa con el arreglo del punto 5.

### 10. Documentación (al terminar)

- `sales-full-audit-2026-10-28.md`, M17: la nota pasa a ✅ con fecha, linkeando este plan; sumar el hallazgo del bug de la tienda online como su propio punto (🔴 o ya resuelto, según cuándo se lea).
- `pos-manual-test-plan.md`: sección M17 (ya existe, sección "X") suma los casos de "Reservas" apagada y el de la tienda con "Pagar después" apagado (manual, para confirmar el bug antes del arreglo si se quiere verlo en vivo).
- Este archivo: estado a "implementado (fecha)".

---

## Límites que quedan (📌)

- El selector de "modo de venta por default" del POS no oculta "Reservado" cuando el interruptor está apagado (ver punto 6) — cosmético, el POS se corrige solo.
- Nada de esto toca reservas que ya existen; solo bloquea crear una nueva.
