# Etapa 7: informe de tests (vuelta 1)

Resultado: **LISTO**. Los tests de la etapa pasan. Hay un incidente de proceso (corrida accidental contra la base real), ya verificado y sin rastro.

Nota: el agente `feature-tester` devolvió este informe en su mensaje y no en un archivo; lo transcribió el coordinador.

## Incidente de proceso (resuelto)

Al verificar los tests, el tester corrió `bun run test resolve-payment sales-paths sale-to-shift-rules order-replay`. El filtro `order-replay` agarró `__tests__/features/sales/order-replay-alias-snapshot.integration.test.ts`, que escribe en la base de `.env` (la real). No se sabe si el archivo pasó o falló (la salida se cortó con `tail`).

Verificación independiente del coordinador (2026-11-12, consulta de solo lectura contra la base real): 0 usuarios con email `order-replay-alias-test@example.com`, 0 tiendas con subdominio `order-replay-alias-test`, 0 productos con slug `remera-order-replay-alias`. Sin rastro, no hay nada que borrar. Lección: antes de usar un filtro con `bun run test`, listar qué archivos agarra (regla ya escrita en `feature-pipeline.md` §4); el agente no lo hizo con ese filtro.

## Hallazgos

1. **Menor** (ya anotado en la revisión de código). `features/sales/services/add-order-payment.service.ts:88`: la transacción del cobro posterior no hace `SET LOCAL lock_timeout = '10s'`. El test de orden (`sales-paths-lock-order.test.ts`) no depende de esa línea, así que sigue pasando si se agrega en la etapa 8a.
2. **Menor, a recordar en la etapa 9.** `resolve-payment-cash-shift.service.ts:43`: con turno abierto en el servidor y `expectedShiftId: null` da `CASH_SHIFT_CHANGED`. La pantalla del POS tiene que mandar siempre `string | null`; `undefined` no compara. Cubierto por un test unitario.
3. **Menor, previo a la etapa.**
   - `__tests__/features/sales/order-replay-side-effects.test.ts`: el mock de `requireStoreAccessForAction` devolvía `undefined` y dos tests del POS fallaban con `TypeError` porque la acción ahora lee el contexto de caja. Se corrigió el mock (devuelve `{ store: {}, isOwner: true, permissions: null }`). El código de la app está bien.
   - Siguen fallando, sin relación con la etapa: "storefront order actions › logged-in: notifies a new order, not a replay" (no mockea `getAuthUser`; la tienda pública no se tocó) y `fulfillment-action-buttons.test.tsx` (usa `vi.mock` de vitest bajo bun).

## Tests escritos

- `__tests__/features/cash-registers/resolve-payment-cash-shift.test.ts`: 38 casos, todas las filas de la tabla de 4.0, con `tx` falso.
- `__tests__/features/cash-registers/lock-order/sales-paths-lock-order.test.ts`: 16 casos de orden de bloqueos de venta y cobro (los de cambio y reembolso se suman en la 8a).
- `__tests__/features/cash-registers/sale-to-shift.dbtest.ts`: 28 casos contra la base de pruebas. Venta en línea, `REQUIRED` sin turno, otra sucursal, `CHANGED`, sin conexión a turno cerrado/abierto/desconocido/ajeno, cobro posterior, "Sin cajas" y fuera de la bandera (nada cambia salvo `paidAt` sin conexión), y carrera venta ↔ cierre (5 rondas).
- `__tests__/features/cash-registers/sale-to-shift-rules.test.ts`: 8 casos (`sumPaymentsByMethod`, `cashShiftId` en el esquema, avisos nuevos, claves es/en).
- Modificado solo el mock de `order-replay-side-effects.test.ts`.

## Corridas

| Qué | Resultado |
|---|---|
| `bun run test cash-registers` (18 archivos, ninguno `.integration`) | 18/18, 166 tests |
| `pos-order-schema`, `pos-order-rules`, `offline-queue-rules` | 10, 47 y 16 pasan |
| 44 archivos unitarios de `__tests__/features/sales` y `activity-log`, uno por uno | 42 pasan; fallan los dos del hallazgo 3 |
| `test:db sale-to-shift` | 28/28 |
| `test:db later-payments` | 22/22 |
| `test:db create-pos-order.data` | 9/9 |
| `test:db payment-surcharges` | 14/14 |
| `test:db cash-registers` (6 dbtests) | 6/6 |
| `bunx tsc --noEmit` (archivos tocados) | sin errores nuevos |
| ESLint sobre los 5 archivos de test | limpio |

Todas las corridas `test:db` fueron con `TEST_DATABASE_URL` apuntando a `127.0.0.1:54322/lanzate_test`. No se corrió `offline-replay.integration.test.ts` (escribe en la base real); su cobertura la dan `sale-to-shift.dbtest.ts`, `later-payments.dbtest.ts` y `offline-queue-rules.test.ts`.

## Prueba manual

La etapa 7 es solo servidor: todavía no hay pantalla para abrir turno en el POS (etapa 9). A mano se prueba que nada cambió; los casos con turno los cubren los dbtests.

1. **Tienda real, dueño, `/stores/<subdomain>/pos`.**
   1. Vender un producto en efectivo y otro con tarjeta: cobran igual que antes, con el ticket normal.
   2. Vender con dos métodos (efectivo más tarjeta) y comprobar que el total cierra.
   3. Hacer una venta "Pagar después" y reservar con seña.
   4. En Ventas, abrir la "Pagar después" y usar "Registrar pago" en efectivo: queda pagada. Repetir con tarjeta sobre otra.
   5. En el detalle de cada venta, los pagos tienen la hora de hoy y no hay ningún aviso nuevo de turno.
2. **Tienda real, empleado con "Crear órdenes" y "Editar órdenes" sin permisos de caja.** Repetir una venta y un "Registrar pago" en efectivo: funcionan igual, sin mensajes de turno ni de caja.
3. **`lo-de-mauri` con Cajas en "Sin cajas"** (Operaciones → Cajas → modo). Vender y cobrar después como en el punto 1: igual, sin errores de turno.
4. **Sin conexión (modo avión del navegador), dueño, POS de una tienda real.**
   1. Cargar dos ventas en efectivo con el modo avión prendido.
   2. Esperar un par de minutos, apagar el modo avión y dejar que se sincronicen.
   3. Las ventas aparecen en Ventas con su hora original (no la de la sincronización) y la hora del pago coincide con la de la venta.
   4. En el detalle no aparece ningún aviso nuevo ("turno desconocido" ni "sin turno"), solo los de siempre.
   5. Comparar con una venta en línea de hoy: esa lleva la hora del cobro.
5. **Celular.** Una venta en efectivo en el POS desde el celular; el pago aparece con la hora correcta en el detalle desde la compu.
6. **Ticket y mail.** El ticket de una venta normal y de una sincronizada sin conexión se imprime igual que antes. Una venta digital con mail sigue mandando el link al cobrarse.
