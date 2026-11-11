# Etapa 1: revisión de código, vuelta 1

Fecha: 2026-11-10. Revisó: `feature-code-reviewer`.

Alcance: `git show e8316551f` (esquema, migración `20261111003049_add_cash_registers`, ícono del aviso) y los archivos sin
commitear que informó el implementador (`features/cash-registers/**`, `create-store.service.ts`,
`create-branch.service.ts`, `features/subscriptions/{types/subscription.ts,config/*}`).

## Resultado

**LISTO.** Sin bloqueantes ni importantes. La etapa pasa a `en tests`.

## Verificación

- `bunx eslint` sobre todos los archivos de la etapa (incluido `notification-display.constants.ts`): limpio.
- `bunx tsc --noEmit`: sin errores fuera de `__tests__/`, salvo cinco de `.next/dev/types/validator.ts` (tipos generados
  por el servidor de desarrollo, que apuntan a páginas que no existen; no tienen que ver con esta etapa). Ningún error
  menciona cajas ni `AccountLimits`.
- Migración contra 3.6: los 7 puntos están, en orden; todo es aditivo (tablas nuevas, columnas opcionales, tres
  booleanos por tabla `NOT NULL DEFAULT`, un valor de enum). Índices parciales y los dos `CHECK` de 3.4 tal cual. Los
  `onDelete` coinciden con 3.5.
- Base real, solo lectura (2026-11-10): 15 cajas, todas "Caja principal"; ninguna sucursal activa sin caja activa;
  ninguna sucursal con más de una caja activa.

## Lo que se miró

- **Caminos de escritura de `Branch` y `Store`.** En código de la app solo hay dos: `createStoreService` y
  `createBranchService` (más `backup/`, que no corre). Los dos crean la caja en la misma transacción. Las demás altas son
  fixtures de tests con `prisma.branch.create`: esas sucursales no tienen caja (ver la nota para el tester).
- **Bloqueos.** `createBranchService` ya tiene la tienda `FOR UPDATE` y la sucursal es nueva: el insert de la caja pide
  `KEY SHARE` sobre filas que nadie más ve o que ya tiene. `createStoreService` crea tienda y sucursal en la misma
  transacción. `ensureMainCashRegisterData` sigue la fila de 4.0: tienda `KEY SHARE` → sucursal `KEY SHARE`
  (`lockOpenBranchForStockData`, abierta) → advisory `cash_registers:<branchId>` → cuenta → insert. Dos llamadas a la vez
  se serializan en el advisory y la segunda ve la caja (READ COMMITTED, sentencia nueva).
- **Bandera.** `getStoreCashSettingsData` devuelve `DISABLED` fuera de `isCashRegistersAvailable`, aunque la fila diga
  otra cosa; sin fila, los valores por defecto de 3.2 sin escribir. Lista de prueba: `lo-de-mauri`.
- **Constantes.** `RESULT_CATEGORY_TREATMENT` coincide con 4.14 (restan `STORE_EXPENSE`, `SALARY_ADVANCE`,
  `OTHER_EXPENSE`; el resto no). `CASH_MOVEMENT_CATEGORIES_BY_TYPE` incluye `CLOSING_WITHDRAWAL` en egresos, con el
  comentario de que los esquemas lo excluyen (4.7 lo pide así).
- **`blockedRegistersByPlan`.** Límite 0 bloquea todas; empate de `createdAt` (el relleno las creó todas con el mismo
  `now()`) se desempata por id. Para una tienda FREE con la caja del relleno y otra creada después, la bloqueada es la
  nueva, como pide el test.
- **Límites.** 1 / 5 / 20; el único lector de `AccountLimits` campo por campo es `plan-card.tsx`, que no lista cajas (con
  la bandera apagada está bien; cuando se encienda, puede sumarse la fila).

## Hallazgos que trajo el coordinador

- **Relleno en tiendas cerradas** → hallazgo 1. Son **4 tiendas y 5 cajas**, no 3 como dice `HANDOFF.md`.
- **Bloqueos en línea en `ensure-main-cash-register.data.ts`** → hallazgo 2. Aceptado con la tarea nueva en la etapa 3.
- **Ícono de `CASH_REGISTER_ALERT` adelantado** → no es hallazgo: `NOTIFICATION_DISPLAY` es
  `Record<NotificationType, …>` (`notification-display.constants.ts:31`), así que sin la entrada `tsc` falla apenas el
  enum tiene el valor nuevo. Tenía que entrar en esta etapa. `format-notification-message.ts` usa un `switch` con
  `default` y no obliga a nada. Anotado en `spec.md`, "Lo que cambió al implementar".

## Hallazgos

1. **menor** · `prisma/migrations/20261111003049_add_cash_registers/migration.sql` (relleno, últimas líneas).
   El filtro mira solo `b.deleted_at`, y hay tiendas cerradas antes de que cerrar una tienda archivara sus sucursales
   (`archive-store-branches.data.ts`), con sucursales todavía activas: el relleno les creó 5 cajas. No hacen daño: no
   tienen turnos, `lastClosedCash = 0`, una tienda cerrada no se puede abrir ni ver (el guard rechaza `CLOSED`), y la
   etapa 14b no archiva cajas al cerrar una tienda (4.12), así que es el mismo estado que tendrá cualquier tienda cerrada
   en el futuro.
   **Propuesta:** no corregir. Si igual se quiere limpiar, una migración nueva solo de datos (no toca el esquema), sin
   riesgo porque no hay turnos:
   `UPDATE cash_registers SET deleted_at = now(), updated_at = now() WHERE deleted_at IS NULL AND store_id IN (SELECT id FROM stores WHERE deleted_at IS NOT NULL);`
   Pero entonces, por coherencia, la etapa 14b también tendría que archivar las cajas al cerrar una tienda. Queda como
   pregunta para el usuario. Mientras tanto, conviene corregir el número en `HANDOFF.md` (dice 3).

2. **menor** · `features/cash-registers/data/ensure-main-cash-register.data.ts:25-26,39,48`.
   Los bloqueos de tienda y del advisory van en SQL en línea, con un `TODO(stage 3)`. El SQL es el de 4.0 y no hay
   llamadores todavía (la red de seguridad se usa recién en las etapas 3 y 6).
   **Propuesta:** aceptarlo así. Se sumó una tarea a la etapa 3 de `tasks.md` para reemplazarlo por
   `lockStoreForCashData` y `lockBranchCashRegistersAdvisoryData` cuando exista `cash-locks.data.ts`.

3. **menor** · `ensure-main-cash-register.data.ts:35-37`.
   Cuando no recibe `tx`, abre `prisma.$transaction` sin `SET LOCAL lock_timeout = '10s'` ni `STOCK_TRANSACTION_OPTIONS`,
   que 4.0 pide para todas las transacciones de cajas.
   **Propuesta (etapa 3, misma tarea):** o hacer `tx` obligatorio (los dos llamadores previstos, listar cajas para abrir
   turno y la pantalla de cajas, pueden abrir su transacción), o agregar el `lock_timeout` y las opciones. De paso, dejar
   el `tx` primero, como `createCashRegisterData(tx, input)` y `getStoreCashSettingsData(db, storeId)`.

4. **menor** · `ensure-main-cash-register.data.ts:39`.
   Bloquea la tienda pero no mira `deleted_at`: para una sucursal activa de una tienda cerrada (el caso del hallazgo 1)
   crearía la caja. Hoy no pasa (todas tienen caja y los llamadores pasan por el guard que rechaza tiendas cerradas).
   **Propuesta:** en la etapa 3, que la lectura de la tienda devuelva `deleted_at` (o que `lockStoreForCashData` devuelva
   si existe y está abierta) y salir con `false` si está cerrada. Se puede unir con el `findFirst` de la línea 45 (que la
   sucursal sea de la tienda).

5. **menor** · `features/cash-registers/data/get-store-cash-settings.data.ts:26-29`.
   Para una tienda fuera de la bandera igual consulta `store_cash_settings`, aunque el resultado siempre sea `DISABLED`.
   Desde la etapa 7 la llaman la venta del POS, los cobros y los reembolsos de **todas** las tiendas: es una consulta de
   más por operación, durante todo el tiempo que la bandera esté apagada.
   **Propuesta:** si `!isCashRegistersAvailable(storeId)`, devolver los valores por defecto sin consultar. El test de
   la etapa ("con la bandera apagada devuelve `DISABLED` aunque la fila diga `OPTIONAL`") sigue valiendo. No bloquea:
   puede hacerse ahora o en la etapa 7.

## Nota para el tester

- Las sucursales creadas en fixtures con `prisma.branch.create` no tienen caja; el `dbtest` de esta etapa tiene que
  pasar por `createStoreService` y `createBranchService`. `data-and-services.dbtest.ts`, `branch-store.service.dbtest.ts`
  y `branch-limits.dbtest.ts` usan esos servicios: conviene correrlos también.
- Para `ensureMainCashRegisterData` dos veces: probar también dos llamadas en paralelo (el advisory es lo que evita la
  segunda caja; el índice parcial de nombre solo frenaría con un `P2002` sin traducir).

## Preguntas para el usuario

1. **¿Se archivan las 5 cajas del relleno en tiendas cerradas?**
   - (a) No; quedan como las sucursales de esas tiendas (recomendado: no hacen daño y es el mismo estado que dejará
     cerrar cualquier tienda).
   - (b) Sí, con una migración nueva solo de datos, y la etapa 14b archiva las cajas al cerrar una tienda.

## Documentación actualizada

- `tasks.md`: etapa 1 `en tests`; casillas de `migrate deploy` y de la base de pruebas marcadas; nota de la lista de
  prueba al día; tarea nueva en la etapa 3 (hallazgos 2 y 3).
- `spec.md`: sección nueva "Lo que cambió al implementar".
- Sin UI: no hay fila en `agent-os/refactor-log.md`. Nada de `agent-os/audits/*.md` ni `docs/*.md` queda cerrado por esta
  etapa (las notas de "cuando exista el cierre de caja" de `pos-point-13-later-payments.md` las cierran las etapas 7 y 8a).
