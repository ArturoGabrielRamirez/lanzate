# Cajas: hallazgos acumulados

Registro corrido de los hallazgos que van encontrando los agentes `feature-*` (revisión de código, tests, lo que
aparezca de paso), para no tener que ir a buscarlos etapa por etapa. Se agrega una entrada por hallazgo, nunca se
borra; si se resuelve, se marca el estado y se deja el enlace a dónde se resolvió. Orden: el más nuevo arriba.

Formato de cada entrada:

```
## <fecha> · etapa <k> · <gravedad> · <dónde>

**Qué:** ...
**Por qué no bloquea / qué se decidió:** ...
**Estado:** abierto | aceptado así | resuelto en <dónde>
**Fuente:** reviews/stage-<k>-...-<n>.md
```

---

## 2026-11-11 · etapa 2 · menor · `features/stores/data/get-store-access-context.data.ts:53,59`

**Qué:** `bunx eslint` marca `'_' is assigned a value but never used` en los dos `const { employees: _, ...storeData } = store;` (el patrón para descartar `employees` del objeto). No lo tocó esta etapa; solo cambió `EMPLOYEE_PERMISSIONS_SELECT` más arriba en el mismo archivo.
**Por qué no bloquea:** confirmado preexistente — está igual en `HEAD` (`git show HEAD:...`), sin relación con las claves de permisos nuevas.
**Estado:** abierto, ajeno a cajas.
**Fuente:** `reviews/stage-2-code-review-1.md`.

## 2026-11-11 · etapa 2 · menor · `__tests__/features/analytics/analytics-top-products.test.tsx`

**Qué:** 3 de 4 tests fallan en `bun run test analytics-top-products` por una búsqueda de DOM con `testing-library` que no encuentra el nodo esperado; no tiene que ver con permisos de empleados ni con `StoreEmployeePermissions`.
**Por qué no bloquea:** confirmado preexistente y ajeno a esta etapa (ni el componente ni el test tocan empleados o cajas).
**Estado:** abierto, ajeno a cajas.
**Fuente:** `reviews/stage-2-code-review-1.md`.

## 2026-11-10 · etapa 1 · menor · `branch-store.service.dbtest.ts`

**Qué:** las 12 pruebas pasan, pero el proceso de `bun test` termina con código de salida 127 y nunca imprime el
resumen final, así que `run-db-tests.ts` lo cuenta como fallado aunque ningún `expect()` haya fallado.
**Por qué no bloquea:** confirmado preexistente — corre igual con `create-branch.service.ts` y
`create-store.service.ts` restaurados a la versión de `HEAD` (sin los cambios de cajas). Compatible con el problema
conocido de `bun`/Prisma y `afterAll` asíncronos contra la base real.
**Estado:** abierto. Candidato a una rama aparte `fix/stale-db-tests-stores`, sin tocar en el flujo de cajas.
**Fuente:** `reviews/stage-1-tests-1.md`

## 2026-11-10 · etapa 1 · menor · `branch-limits.dbtest.ts`

**Qué:** falla por dos motivos ajenos a cajas: (1) el test asume `branchesPerStore = 3` para FREE pero es `2` desde
el commit `4fa55577a`; (2) espera que `createBranchService` rechace por dueño ajeno, pero esa verificación la hace
el llamador (`requireStoreAccessForAction`), no el servicio.
**Por qué no bloquea:** confirmado preexistente de la misma forma (reproducido con el código de `HEAD`). Es una
zona compartida con Arturo (`accountLimits.constants.ts`).
**Estado:** abierto. Candidato a la misma rama `fix/stale-db-tests-stores`, avisando a Arturo.
**Fuente:** `reviews/stage-1-tests-1.md`

## 2026-11-10 · etapa 1 · menor · `get-store-cash-settings.data.ts:26-29`

**Qué:** para una tienda fuera de la bandera, igual consulta `store_cash_settings` aunque el resultado siempre sea
`DISABLED`. Desde la etapa 7 la llaman todas las ventas, cobros y reembolsos de todas las tiendas: una consulta de
más por operación mientras la bandera esté apagada.
**Por qué no bloquea:** optimización, no corrección; se puede hacer ahora o en la etapa 7 sin romper nada.
**Estado:** abierto.
**Fuente:** `reviews/stage-1-code-review-1.md`, hallazgo 5.

## 2026-11-10 · etapa 1 · menor · `ensure-main-cash-register.data.ts:39`

**Qué:** bloquea la tienda pero no mira `deleted_at`: para una sucursal activa de una tienda cerrada, crearía la
caja. Hoy no pasa porque todas ya tienen caja y los llamadores pasan por un guard que rechaza tiendas cerradas.
**Por qué no bloquea:** no tiene llamador real todavía.
**Estado:** aceptado así por ahora. Se suma a la tarea de la etapa 3 (reemplazar los bloqueos en línea).
**Fuente:** `reviews/stage-1-code-review-1.md`, hallazgo 4.

## 2026-11-10 · etapa 1 · menor · `ensure-main-cash-register.data.ts:35-37`

**Qué:** cuando no recibe `tx`, abre su propia transacción sin `SET LOCAL lock_timeout = '10s'` ni
`STOCK_TRANSACTION_OPTIONS`, que la regla de bloqueos (4.0 del spec) pide para toda transacción de cajas.
**Por qué no bloquea:** todavía no hay llamadores que abran su propia transacción (recién etapas 3 y 6).
**Estado:** aceptado así. Se resuelve en la etapa 3, misma tarea que el hallazgo anterior.
**Fuente:** `reviews/stage-1-code-review-1.md`, hallazgo 3.

## 2026-11-10 · etapa 1 · menor · `ensure-main-cash-register.data.ts:25-26,39,48`

**Qué:** los bloqueos de tienda y del advisory lock van en SQL en línea, con un `TODO(stage 3)`, en vez de usar
`lockStoreForCashData` / `lockBranchCashRegistersAdvisoryData`.
**Por qué no bloquea:** esas funciones todavía no existen (se crean en `cash-locks.data.ts` de la etapa 3); el SQL
en línea ya sigue la regla de 4.0.
**Estado:** aceptado así. Se resuelve en la etapa 3.
**Fuente:** `reviews/stage-1-code-review-1.md`, hallazgo 2.

## 2026-11-10 · etapa 1 · menor · relleno de la migración (tiendas cerradas)

**Qué:** el relleno de `migration.sql` creó "Caja principal" en 5 sucursales activas de 4 tiendas cerradas
(`deletedAt` en la tienda, no en la sucursal) porque solo filtra por `deleted_at` de la sucursal.
**Por qué no bloquea:** no tienen turnos, `lastClosedCash = 0`, una tienda cerrada no se puede abrir ni ver.
**Estado:** resuelto — decisión del usuario (2026-11-10): no se archivan. Quedan como están; no se suma tarea de
limpieza a la etapa 14b.
**Fuente:** `reviews/stage-1-code-review-1.md`, hallazgo 1; decisión en `HANDOFF.md`.
