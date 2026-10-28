# Pendiente — La fecha de una campaña se corre al editarla

Guía general: `agent-os/audits/pos-money-integrity-plan.md` (pendientes sueltos, "Campañas") · Estado: **implementado (2026-10-28), falta la prueba manual**.

## Resultado

- **Formulario de campañas:** `features/sale-events/utils/datetime-local.ts` (`toDatetimeLocalValue` / `fromDatetimeLocalValue`, con date-fns en hora local) reemplaza `toDatetimeLocal`, que usaba `toISOString()`.
- **Flyer:** `formatFlyerDateRange` en `features/sale-events/utils/format-flyer-date-range.ts`, con `timeZone` fijo. Reemplaza el `formatDateRange` local de `generate-flyer.service.ts`.
- **Zona fija:** la constante nueva `DEFAULT_TIME_ZONE` (`features/global/constants/time-zone.constants.ts`) es la "zona fija para momentos" del análisis 3k. `format-order-date.ts` tiene su propia constante; no se tocó.
- **Vencimientos:** `isBatchExpired` compara el día de calendario del vencimiento (UTC) con el día de hoy en Argentina. Lo usan el disponible y el descuento de lotes del punto 11.
- **Carga de lotes:** `create-batch-dialog.tsx` propone como "hoy" la fecha local.
- **Tests:**
  - `__tests__/features/sale-events/campaign-dates.test.ts`: 8 casos (ida y vuelta del campo en Argentina y en UTC, flyer en UTC, vencimiento a las 22:00 y a las 00:30 de Argentina, con el servidor en dos zonas);
  - `plan-batch-movements` sigue en 13/13.
  - **Red de seguridad, corridos solos:** stock y lotes 16/16, campañas por variante 16/16, regla de precio 21/21, destinos de campaña 12/12.
- **`tsc --noEmit`:** 0 errores. **eslint:** sin errores.
- **Campañas ya corridas:** no se tocaron en la base (decisión 1).
- **Pruebas manuales:** sección "Pendiente — Fechas de campañas y vencimientos" de `pos-manual-test-plan.md` (6 escenarios).

## Objetivo

Que editar una campaña no le cambie las fechas. Hoy, cada vez que se guarda una edición, el inicio y el fin se corren 3 horas más tarde, aunque no se toquen. Como la regla única de precio decide qué campaña está vigente por esas fechas (puntos 2, 5, 8 y 10), una fecha corrida cobra un precio equivocado en los dos canales.

---

## Qué encontré

### La causa
En `features/sale-events/components/sale-event-form.tsx:46-51`, el campo de fecha y hora (`<input type="datetime-local">`) se llena así:

```ts
function toDatetimeLocal(date) {
  return new Date(date).toISOString().slice(0, 16)  // ← hora UTC
}
```

- **`toISOString()` devuelve la hora en UTC,** pero el campo `datetime-local` muestra y lee la hora **local** del navegador.
- **Al guardar,** `register('startAt', { setValueAs: v => new Date(v) })` interpreta ese texto como hora local.

**Ejemplo en Argentina (UTC-3):**
1. Se crea una campaña que empieza el 05/11 a las 12:00. En la base queda 15:00 UTC, que es correcto.
2. Al abrir "Editar", el campo muestra **15:00**, la hora UTC, no la local.
3. Se cambia el nombre y se guarda. El campo se lee como 15:00 local, que son 18:00 UTC: la campaña ahora empieza **a las 15:00**.
4. Cada edición suma 3 horas más, al inicio y al fin.

**Crear una campaña está bien.** Solo falla el camino de editar, que es el que vuelve a llenar el campo con una fecha guardada.

### Dos casos parecidos que encontré de paso
1. **El flyer muestra el día en la zona del servidor.** `generate-flyer.service.ts:109-120` usa `toLocaleDateString('es-AR')` sin zona horaria, y el flyer se genera en el servidor, que está en UTC. Una campaña que termina el 05/11 a las 23:00 (hora argentina) aparece en el flyer como "hasta el 6 de noviembre".
2. **Los lotes vencen 3 horas antes (afecta el punto 11).**
   - El vencimiento de un lote es una fecha de calendario y se guarda como medianoche UTC (`2026-11-05T00:00Z`). Eso coincide con lo decidido en el análisis de fechas del refactor (3k): "UTC para fechas de calendario".
   - El problema es el "hoy": `isBatchExpired` (`plan-batch-movements.ts`) lo toma en la zona del servidor (UTC). Entre las 21:00 y las 24:00 de Argentina, el servidor ya está en el día siguiente.
   - Por eso un lote que vence el 04/11 pasa a "vencido" el 04/11 a las 21:00 hora argentina. Desde ese momento la tienda online deja de venderlo y el POS pide confirmación.
   - En el mismo tema, `create-batch-dialog.tsx:41-43` propone como fecha de recepción "hoy" en UTC: después de las 21:00 propone mañana.

### Lo que está bien
- **El servidor evalúa la vigencia de una campaña por instante** (`startAt ≤ ahora < endAt`): eso no depende de la zona. Si la fecha guardada es la correcta, se cobra bien.
- **La tabla y el detalle de campañas** se ven en el navegador, con la hora local.

---

## Qué se hace

### A. El campo de fecha usa la hora local (la causa)
- **Utilidad nueva** `features/sale-events/utils/datetime-local.ts`:
  - `toDatetimeLocalValue(date)`: el texto `YYYY-MM-DDTHH:mm` en la hora local del navegador. Usa `format` de date-fns, que ya está en el proyecto.
  - `fromDatetimeLocalValue(text)`: el instante que ese texto representa en la hora local.
- **`sale-event-form.tsx`** usa las dos funciones para llenar y leer los campos de inicio y fin. El borrador del formulario de crear ya guarda el instante, así que con esto también se restaura bien.

### B. El flyer en hora argentina
- **`formatDateRange`** formatea con `timeZone: 'America/Argentina/Buenos_Aires'`. Es la "zona fija para momentos" que ya decidió el análisis 3k del refactor; cuando exista `resolveDisplayTimeZone()`, se reemplaza por esa función.

### C. El "hoy" de los vencimientos en hora argentina (según la pregunta 2)
- **`isBatchExpired`** compara la fecha de calendario del vencimiento (UTC) con la fecha de **hoy en Argentina**, en lugar de usar el día de la zona del servidor.
- **`create-batch-dialog.tsx`** propone como "hoy" la fecha local.

### D. Tests (antes que el código)
- **`datetime-local`:**
  - ida y vuelta con el proceso en `TZ=America/Argentina/Buenos_Aires` y en UTC: el instante no cambia;
  - el texto que muestra es la hora local (15:00 UTC → "12:00" en Argentina).
- **Flyer:** una campaña que termina 02:00 UTC del 06/11 aparece "5 de noviembre".
- **Vencimientos:** un lote que vence el 04/11 no está vencido el 04/11 a las 22:00 de Argentina (01:00 UTC del 05/11), y sí lo está el 05/11 a las 00:30 de Argentina.
- **Red de seguridad:** los tests de campañas (punto 10) y de stock y lotes (punto 11).

---

## Archivos

| Archivo | Cambio |
|---|---|
| `features/sale-events/utils/datetime-local.ts` (nuevo) + `utils/index.ts` | hora local para el campo |
| `features/sale-events/components/sale-event-form.tsx` | usa las funciones nuevas |
| `features/sale-events/services/generate-flyer.service.ts` | zona argentina en las fechas |
| `features/product-expiry/utils/plan-batch-movements.ts`, `components/create-batch-dialog.tsx` | "hoy" en Argentina (pregunta 2) |

**Sin cambios de base de datos.**

## Fuera de este punto
- **La zona horaria por tienda o por persona** (análisis 3k del refactor). Acá se usa la zona argentina fija, como decidió ese análisis para la primera versión.
- **Otros campos de fecha y hora de la app:** busqué este mismo error (`toISOString().slice(0, 16)`) y solo está en el formulario de campañas.

---

## Decisiones (2026-10-28)

1. **Campañas ya corridas:** no se tocan en la base. Son de prueba; se corrigen a mano al editarlas.
2. **"Hoy" de los vencimientos:** se arregla acá (punto C).

## Preguntas (respondidas, se dejan como referencia)

**1. ¿Qué hacemos con las campañas que ya se editaron y quedaron corridas?**
No hay forma de saber cuántas veces se editó cada una, ni cuál era su hora original.
- **(a) Nada en la base.** La app todavía no está en producción y son campañas de prueba. Con el arreglo, la próxima edición muestra la hora real guardada, y si está corrida, se corrige a mano en ese momento.
- **(b) Listar las campañas editadas** (las que tienen `updatedAt` posterior a `createdAt`) para revisarlas a mano.
- **Recomiendo (a),** por la misma razón que el punto 9.

**2. ¿Arreglamos también el "hoy" de los vencimientos (caso 2)?**
- **(a) Sí, acá.** Son dos cambios chicos. Toca una regla del punto 11, que hoy deja de vender un lote 3 horas antes de que venza, y tiene su test.
- **(b) No, queda para el análisis de zona horaria (3k).**
- **Recomiendo (a),** porque afecta lo que se cobra y se vende, igual que las campañas.
