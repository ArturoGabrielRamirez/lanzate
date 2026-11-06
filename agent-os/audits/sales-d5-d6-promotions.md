# D5 y D6 — Precio fijo en toda la tienda, 100% de descuento, y fechas de promo

**Estado: implementado (2026-11-03).** Se confirmó el único punto abierto del plan (sección "⚠️ Un alcance..."): el inicio pasa a ser fecha de calendario igual que el fin, por consistencia. El resto se siguió tal cual.

- `features/global/utils/time-zone.ts`: nuevo, con `formatDateInTimeZone`/`startOfDayInTimeZone`/`endOfDayInTimeZone` (truco de Intl, sin agregar date-fns-tz). Tests en `__tests__/features/global/time-zone.test.ts` (5 casos).
- D5: regla cruzada en el esquema + filtro reactivo en el selector de alcance + `ConfirmDialog` para el 100%. Tests en `sale-event-schema-values.test.ts`.
- D6: `startAt`/`endAt` pasan de `Date` a `string` ('YYYY-MM-DD') en el esquema y los tipos inferidos; los inputs del formulario pasan de `datetime-local` a `date`; el guardado (`create-sale-event.data.ts`/`update-sale-event.data.ts`) ancla cada fecha con la utilidad nueva. `datetime-local.ts` se borró (sin otro uso). De paso, `get-products.data.ts` pasó de `gte` a `gt` para que todo el código compare el fin de la misma forma.
- Tests actualizados para fechas de calendario: `sale-event-actions.test.ts` (test 5 + caso nuevo 5b de "mismo día"), `derive-sale-event-display-status.test.ts` (caso nuevo de borde con `endOfDayInTimeZone`), `campaign-dates.test.ts` (se sacó el describe de `datetime-local`, que ya no existe).
- Verificado sin regresiones: `bun test` sobre los archivos de bun, y `vitest run --config vitest.unit.config.ts` sobre los de vitest (hay una mezcla de los dos en `features/sale-events/__tests__/`). Las 6 fallas que ya existían en ese directorio antes de este cambio (un archivo `bun:test` corrido con vitest, datos de prueba incompletos en otro, y el test 6 de combos ya roto porque los combos están deshabilitados) siguen fallando igual que antes — no las toqué, no son mías.
- `tsc --noEmit` y `eslint` limpios sobre todo lo tocado.

Auditoría: `sales-full-audit-2026-10-28.md`, D5 y D6.

> **Para quien implemente:** antes de tocar nada, volvé a leer los archivos citados. Si alguna línea ya no coincide, ajustá el plan y anotalo al final.

---

## Decisiones (2026-11-01, recordadas)

**D5:**
- **"Precio fijo" con alcance "toda la tienda": no se permite.** Sigue disponible para un producto o una variante.
- **100% de descuento: se permite, con confirmación** ("Esta promo regala los productos. ¿Seguro?").

**D6:**
- **Una sola zona horaria, la de Argentina** (`DEFAULT_TIME_ZONE`), la misma que usan los lotes. No se crea una por tienda.
- **El fin de una promo es inclusivo:** "hasta el 15" termina el 15 a las 23:59:59 hora de Argentina. El servidor hace la cuenta, no el navegador del dueño.

---

## Auditoría contra el código (revisado 2026-11-03)

| Lo que dice la auditoría | Hoy en el código | ¿Sigue? |
|---|---|---|
| D5: `sale-event.schema.ts` acepta `FIXED_PRICE` con `ALL_STORE` | Confirmado, `sale-event.schema.ts:14-22`: no hay ninguna regla cruzada entre `discountType` y `scope` | Sí |
| D5: el 100% de descuento se acepta sin aviso | Confirmado, `sale-event.schema.ts:36-43`: `value.max(100)` inclusive, sin pedir confirmación en ningún lado | Sí |
| D6: las fechas usan la zona del navegador del dueño | Confirmado: `sale-event-form.tsx:341-361` usa `<input type="datetime-local">` para **las dos** fechas (inicio y fin), y `datetime-local.ts` las lee/escribe en la hora **local del navegador** | Sí |
| D6: el fin es exclusivo | Confirmado en 4 de 5 lugares (`compute-effective-price.ts:104`, `get-running-events-for-store.data.ts:32`, `count-active-sale-events.data.ts`, `resolve-effective-prices-batch.service.ts:63`, todos con `>`/`gt`) — **pero** `get-products.data.ts` usa `gte` (inclusive) en 3 lugares: hoy estos dos grupos ya no están de acuerdo entre sí | Sí, y encontramos además una inconsistencia que no estaba en la auditoría |

**Buena noticia encontrada en esta revisión:** todos los lugares que comparan una promo contra "ahora" (los 5 archivos de la fila de arriba) ya comparan **instantes** (`Date` contra `Date`), no fechas de calendario — eso ya es correcto y no hay que tocarlo. El problema entero está en **cómo se guarda** `startAt`/`endAt` al crear o editar la promo, no en cómo se las lee. Arreglando el guardado (punto 4 de "Cambio"), todas esas comparaciones empiezan a dar bien solas.

---

## Cambio — D5

### 1. Esquema — `sale-event.schema.ts`

Regla cruzada nueva en `scope`, mismo estilo que `at-least-one-target` (línea 86-94, lee un campo hermano con `this.parent`):

```ts
scope: yup
  .mixed<SaleEventScope>()
  .oneOf(VALID_SCOPES, 'Alcance inválido')
  .required('El alcance es obligatorio')
  .test(
    'no-fixed-price-all-store',
    'El precio fijo no se puede aplicar a toda la tienda',
    function (scope) {
      const { discountType } = this.parent as { discountType?: SaleEventDiscountType };
      if (scope !== SaleEventScope.ALL_STORE) return true;
      return discountType !== SaleEventDiscountType.FIXED_PRICE;
    },
  ),
```

El `value.max(100)` (línea 36-43) **no cambia**: el 100% sigue siendo válido a nivel esquema; la confirmación es solo de pantalla (punto 3).

### 2. Pantalla — `sale-event-form.tsx`, el select de "Alcance"

Mismo patrón que ya usa el checkbox `combinable` (líneas 130-137 y 226-232: mirar un campo con `useWatch`, deshabilitar/filtrar, resetear con un `useEffect`):

- En el `SelectField` de `scope` (línea 235-242), sumar al filtro: quitar `ALL_STORE` de las opciones cuando `discountType === SaleEventDiscountType.FIXED_PRICE`.
- `useEffect` nuevo: si queda `discountType === FIXED_PRICE && scope === ALL_STORE` (por ejemplo, el dueño tenía "toda la tienda" elegido y cambia el tipo a "precio fijo"), resetear `scope` a `SPECIFIC_PRODUCTS`.
- No se toca el `SelectField` de `discountType`: "Precio fijo" sigue siempre ofrecido: la restricción es sobre el alcance, no sobre el tipo.

### 3. Pantalla — confirmación del 100%

- Estado nuevo en `SaleEventForm`: `const [pendingSubmit, setPendingSubmit] = useState<CreateSaleEventInput | null>(null)`.
- `handleFormSubmit` (línea 159-170): antes de llamar a `onSubmit(data)`, si `data.discountType === SaleEventDiscountType.PERCENTAGE && data.value === 100`, guardar `data` en `pendingSubmit` y devolver sin llamar a `onSubmit` todavía.
- `<ConfirmDialog>` nuevo (mismo componente que ya usa el resto de la app, `features/global/components/dialog/confirm-dialog.tsx`), `open={pendingSubmit !== null}`, `title={t('form.giveawayConfirmTitle')}`, `description={t('form.giveawayConfirmDescription')}`, `onConfirm` limpia el borrador (si aplica), llama a `onSubmit(pendingSubmit)` y cierra (`setPendingSubmit(null)`).
- Mensajes nuevos, bloque `store.saleEvents.form` (`messages/es.json`/`en.json`, al lado de `valueFixedPlaceholder`):
  - `giveawayConfirmTitle`: *"¿Regalar los productos?"* / *"Give the products away?"*
  - `giveawayConfirmDescription`: *"Esta promo deja el precio en $0. Confirmá que es lo que querés (por ejemplo, para un sorteo)."* / *"This promo brings the price down to $0. Confirm that's what you want (for a giveaway, say)."*

No se toca `compute-effective-price.ts` ni los servidores de creación/edición: `createSaleEventAction`/`updateSaleEventAction` ya validan contra el esquema (único punto de entrada, confirmado) y el esquema no cambia su regla del 100%.

---

## Cambio — D6

### 4. Utilidad nueva — `features/global/utils/time-zone.ts`

Mismo principio que `plan-batch-movements.ts` (Intl con `timeZone` fijo), pero resolviendo un **instante exacto**, no solo una fecha de calendario. Usa el truco estándar de "adivinar en UTC, medir el corrimiento con `Intl`, corregir" — funciona para cualquier `timeZone` (no asume que Argentina no tiene horario de verano, aunque hoy no lo tenga):

```ts
import { DEFAULT_TIME_ZONE } from '@/features/global/constants/time-zone.constants'

/** 'YYYY-MM-DD' calendar date of `date` in `timeZone` (default: Argentina). */
export function formatDateInTimeZone(date: Date, timeZone = DEFAULT_TIME_ZONE): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date)
}

function zonedWallTimeToUtc(y: number, m: number, d: number, h: number, mi: number, s: number, ms: number, timeZone: string): Date {
  const guess = new Date(Date.UTC(y, m - 1, d, h, mi, s, ms))
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  }).formatToParts(guess)
  const get = (type: string) => Number(parts.find((p) => p.type === type)?.value ?? 0)
  const hour = get('hour') === 24 ? 0 : get('hour') // Intl quirk: midnight can format as "24"
  const asIfUtc = Date.UTC(get('year'), get('month') - 1, get('day'), hour, get('minute'), get('second'), ms)
  return new Date(guess.getTime() - (asIfUtc - guess.getTime()))
}

/** 00:00:00.000 of `dateStr` ('YYYY-MM-DD') in `timeZone` (default: Argentina), as a UTC instant. */
export function startOfDayInTimeZone(dateStr: string, timeZone = DEFAULT_TIME_ZONE): Date {
  const [y, m, d] = dateStr.split('-').map(Number)
  return zonedWallTimeToUtc(y, m, d, 0, 0, 0, 0, timeZone)
}

/** 23:59:59.999 of `dateStr` ('YYYY-MM-DD') in `timeZone` (default: Argentina), as a UTC instant — the inclusive end of that day (D6). */
export function endOfDayInTimeZone(dateStr: string, timeZone = DEFAULT_TIME_ZONE): Date {
  const [y, m, d] = dateStr.split('-').map(Number)
  return zonedWallTimeToUtc(y, m, d, 23, 59, 59, 999, timeZone)
}
```

### 5. Esquema — `sale-event.schema.ts`, `startAt`/`endAt`

Pasan de `yup.date()` a fechas de calendario en texto (`'YYYY-MM-DD'`), **no datetimes**: el dueño elige un día, el servidor decide la hora exacta (el "fin a las 23:59:59" de la decisión).

```ts
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/

startAt: yup
  .string()
  .required('La fecha de inicio es obligatoria')
  .matches(DATE_ONLY, 'Ingresá una fecha válida'),

endAt: yup
  .string()
  .nullable()
  .optional()
  .matches(DATE_ONLY, { message: 'Ingresá una fecha válida', excludeEmptyString: true })
  .test(
    'end-after-start',
    'La fecha de fin debe ser posterior o igual a la de inicio',
    function (endAt) {
      const { startAt } = this.parent as { startAt?: string };
      if (!endAt || !startAt) return true;
      return endAt >= startAt; // 'YYYY-MM-DD' compara bien como texto
    },
  ),
```

⚠️ **Cambio de comportamiento, a propósito:** antes `endAt > startAt` (estricto) porque eran datetimes con horas distintas. Con fechas de calendario, una promo de un solo día (inicio y fin el mismo día) tiene que valer — por eso pasa a `>=`. Antes, para lograr "un solo día" había que poner la misma fecha con distinta hora; ahora simplemente se elige la misma fecha dos veces.

### 6. Pantalla — `sale-event-form.tsx`, fechas

- Los dos `<Input type="datetime-local">` (líneas 341-349 y 351-361) pasan a `type="date"`.
- `register('startAt', { setValueAs: ... })` y `register('endAt', { setValueAs: ... })` ya no convierten a `Date` en el navegador — el valor que viaja es la fecha de calendario tal cual (`'YYYY-MM-DD'`, que es exactamente lo que devuelve un `<input type="date">`). Sacar los `setValueAs` de `fromDatetimeLocalValue`.
- `defaultValue` de cada campo: en vez de `toDatetimeLocalValue(...)`, usar `formatDateInTimeZone(...)` (punto 4) sobre el valor existente — así una promo vieja se **muestra** en la fecha de calendario de Argentina, no la del navegador de quien edite.
- `datetime-local.ts` queda sin uso (confirmado: solo lo usa este archivo) — se borra, junto con su test si tiene uno dedicado.

### 7. Tipos — `CreateSaleEventInput`/`EditSaleEventInput`

Se infieren solos del esquema (`yup.InferType`), así que `startAt`/`endAt` pasan de `Date`/`Date | null` a `string`/`string | null` sin tocar ningún otro archivo de tipos.

### 8. Datos — `create-sale-event.data.ts` y `update-sale-event.data.ts`

Acá es donde literalmente "el servidor hace la cuenta" — nunca se guarda la fecha de calendario tal cual, siempre se calcula el instante exacto en Argentina:

```ts
import { endOfDayInTimeZone, startOfDayInTimeZone } from '@/features/global/utils/time-zone'
...
startAt: startOfDayInTimeZone(startAt),
endAt: endAt ? endOfDayInTimeZone(endAt) : null,
```

(reemplaza `startAt: new Date(startAt)` / `endAt: endAt ? new Date(endAt) : null` en los dos archivos).

### 9. Consistencia — `get-products.data.ts`

Los 3 lugares con `endAt: { gte: now } }` pasan a `{ gt: now } }`, para que las 6 consultas de la app (las 5 de la tabla de arriba + estas 3) usen siempre **exclusivo** — con `endAt` anclado a `23:59:59.999`, la diferencia práctica es de 1 milisegundo, pero conviene que todo el código esté de acuerdo en la misma regla.

### 10. `derive-sale-event-display-status.ts`, `compute-effective-price.ts`, etc.

**No se tocan.** Ya comparan instantes correctamente (`now = new Date()` contra `event.endAt`, ambos instantes reales); una vez que `endAt` se guarda bien anclado a Argentina, estas comparaciones empiezan a dar el resultado correcto sin cambiar una línea.

---

## ⚠️ Un alcance que la decisión no menciona explícitamente — confirmar antes de implementar

La decisión habla del **fin** de la promo ("hasta el 15 termina el 15 a las 23:59:59"). No dice nada sobre el **inicio**. En este plan, `startAt` también pasa a ser una fecha de calendario (sin hora), anclada al inicio del día en Argentina — por consistencia (una sola zona horaria para las dos puntas, y porque hoy el inicio tiene el mismo bug de zona horaria que el fin) y porque sería raro que el inicio siguiera siendo un datetime exacto mientras el fin pasa a ser una fecha.

Si en cambio se quiere poder elegir una **hora exacta de arranque** (por ejemplo, "la promo arranca a las 00:00 del Black Friday en punto, ni un minuto antes"), este plan lo cambia sin querer: hoy se puede elegir la hora de inicio, con este plan deja de poderse. **Confirmar si esto está bien antes de implementar**, o si el inicio debe quedarse como datetime exacto y solo el fin pasar a fecha de calendario (en ese caso, el punto 6 solo cambia el campo `endAt`, no `startAt`, y el punto 5 deja `startAt` como `yup.date()` igual que hoy).

---

## Tests

- `features/sale-events/__tests__/sale-event-schema-values.test.ts`: casos nuevos para `no-fixed-price-all-store` (rechaza `FIXED_PRICE` + `ALL_STORE`, acepta `FIXED_PRICE` + `SPECIFIC_PRODUCTS`, acepta `PERCENTAGE` + `ALL_STORE`); la prueba existente que acepta un 100% sigue pasando (el esquema no cambia esa regla).
- `features/sale-events/__tests__/sale-event-actions.test.ts`: el test 5 ("endAt antes que startAt") pasa a comparar fechas de calendario (`'2026-01-10'` antes que `'2026-01-15'`) en vez de objetos `Date`; sumar un caso de "mismo día" (`startAt === endAt`) que ahora pasa.
- Nuevo: tests de `time-zone.ts` (`startOfDayInTimeZone('2026-11-15')` da el instante `2026-11-15T03:00:00.000Z`; `endOfDayInTimeZone('2026-11-15')` da `2026-11-16T02:59:59.999Z` — Argentina es UTC-3 todo el año).
- `features/sale-events/__tests__/derive-sale-event-display-status.test.ts`: agregar un caso de borde: una promo con `endAt` guardado como el fin de "hoy" en Argentina sigue `RUNNING` hasta las 23:59:59 Argentina, no hasta la medianoche UTC (que en Argentina es las 21:00).
- Verificar que `features/sale-events/__tests__/get-sale-events-data.test.ts` y `resolve-effective-price.test.ts` sigan pasando sin cambios (comparan instantes, no deberían verse afectados).

## Documentación (al terminar)

- `sales-full-audit-2026-10-28.md`: D5 y D6 pasan a ✅, con el link a este plan; los dos bajos de promociones y el bajo de fechas de promo también.
- Este archivo: estado a "implementado (fecha)".

## Límites que quedan (📌)

- Sigue sin existir `timeZone` en `Store`: si algún día hay una tienda fuera de Argentina, hay que agregarlo y dejar de asumir `DEFAULT_TIME_ZONE` en los puntos 4 y 8.
- `resolveDisplayTimeZone()` (el plan 3k, `locale-formatting.md`) sigue sin existir — este cambio no lo necesita, calcula siempre con la zona del negocio, nunca con la de quien mira la pantalla.
