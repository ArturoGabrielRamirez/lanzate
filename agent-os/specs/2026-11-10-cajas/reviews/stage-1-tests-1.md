# Etapa 1: tests, vuelta 1

Fecha: 2026-11-10 / 2026-11-11 (la corrida se cortó por el límite de uso y se retomó). Corrió: `feature-tester`.

Alcance: `features/cash-registers/**`, `features/stores/services/create-store.service.ts`,
`features/stores/services/create-branch.service.ts`, `features/subscriptions/{types/subscription.ts,config/*}`.

## Resultado

**LISTO.** Todos los tests nuevos de la etapa pasan: 28 unitarios en 4 archivos y 6 de base. Los cuatro dbtests
de tiendas y sucursales que nombra el revisor se corrieron contra la base de pruebas. `branch.data` pasa. Los otros
tres (`branch-limits`, `data-and-services` y `branch-store.service`) fallan, pero en los tres casos confirmé que ya
fallaban igual con los servicios de `HEAD`, sin ningún cambio de cajas. Son tests viejos y no una regresión de esta
etapa. La etapa pasa a `lista para QA manual`.

## Tests escritos

### Unitarios (`bun run test cash-registers`)

Antes de correr, verifiqué qué archivos agarra el filtro. Son los 4 de abajo y ninguno es `.integration.`.

- **`__tests__/features/cash-registers/is-cash-registers-available.test.ts`**
  - tienda fuera de la lista de preview → `false`;
  - tienda en la lista de preview (`lo-de-mauri`) → `true`;
  - con `CASH_REGISTERS_RELEASED` en `true` (se simula con `mock.module` el archivo de constantes, que no es un
    barril) → `true` para cualquier tienda.
- **`__tests__/features/cash-registers/get-store-cash-settings.data.test.ts`**. La función recibe el `db` por
  parámetro, así que se le pasa uno falso y no hace falta simular ningún módulo.
  - bandera apagada y fila con `OPTIONAL` → `DISABLED`; el resto de los campos de la fila se devuelve igual;
  - bandera apagada y sin fila → valores por defecto (`DISABLED`, tolerancia 0, cierre ciego, sin umbral);
  - tienda de preview con fila `OPTIONAL` → `OPTIONAL`;
  - tienda de preview sin fila → `DISABLED`.
- **`__tests__/features/cash-registers/blocked-registers-by-plan.test.ts`**
  - FREE (límite 1) con 2 cajas en la misma sucursal → bloquea la más nueva;
  - por debajo del límite → no bloquea nada;
  - límite 0 → bloquea todas;
  - dos cajas con el mismo `createdAt` → desempata por id;
  - el límite es por sucursal: una sucursal por debajo del límite no se ve afectada por otra que lo supera.
- **`__tests__/features/cash-registers/account-limits-cash-registers.test.ts`** (nuevo en esta vuelta; cubre
  `cashRegistersPerBranch` y `hasReachedCashRegistersPerBranchLimit`, que no tenían test). Sigue el estilo de
  `features/subscriptions/__tests__/account-limits-employees.test.ts`.
  - `getCashRegistersPerBranchLimit` devuelve lo configurado en `ACCOUNT_LIMITS` para cada plan;
  - todos los planes permiten al menos la caja principal (límite ≥ 1);
  - cada plan más grande permite más cajas;
  - en cada plan, `hasReached…` da `true` cuando el conteo es igual al límite o lo supera, y `false` cuando está uno
    por debajo;
  - FREE con solo la caja principal ya no puede sumar otra;
  - la regla depende del plan: el conteo que llena FREE todavía deja lugar en PRO.

**Resultado:** `[test] 4/4 files passed · 28 tests passed, 0 failed`.

También corrí el test vecino de límites, porque la etapa toca `accountLimits.*`:
`bun test features/subscriptions/__tests__/account-limits-employees.test.ts` → **16 pass, 0 fail**.

### De base: `__tests__/features/cash-registers/main-register-on-branch.dbtest.ts`

Se corrió con `TEST_DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:54322/lanzate_test" bun run test:db
main-register-on-branch`. El script imprimió `against 127.0.0.1/lanzate_test`.

El archivo usa su propio dueño (`test-cash-registers-main-user-id`) y su propia tienda (subdominio
`cash-registers-main-test-store`). Limpia en `beforeAll` y `afterAll`, siempre filtrando por ese dueño y esa
tienda. No hace consultas dentro de un `afterEach`.

- `createStoreService` crea exactamente una caja activa "Caja principal" en la sucursal principal.
- `createBranchService` crea exactamente una caja activa "Caja principal" en una sucursal secundaria.
- `ensureMainCashRegisterData`, sobre una sucursal creada a mano con `prisma.branch.create` (el camino viejo que
  esta función viene a cubrir):
  - la primera llamada crea la caja;
  - llamada dos veces seguidas → la segunda devuelve `false` y no duplica;
  - llamada dos veces en paralelo con `Promise.allSettled` → ninguna rechaza, exactamente una devuelve `true` y
    queda una sola caja activa (lo que serializa las llamadas es el advisory lock);
  - sobre una sucursal archivada (con `deletedAt`) → no crea nada.

**Resultado:** `6 pass, 0 fail, 17 expect() calls` · `[test:db] 1/1 files passed`.

### Tests existentes de alta de tienda y de sucursal (nota del revisor)

Todos se corrieron con `bun run test:db` contra `127.0.0.1/lanzate_test`. Ninguno es `.integration.`.

| Archivo | Resultado | ¿Por la etapa? |
|---|---|---|
| `__tests__/features/stores/branch.data.dbtest.ts` | **pasa** (3/3) | No toca los servicios. |
| `__tests__/features/stores/data-and-services.dbtest.ts` | **10 pass / 2 fail** | No. Ver el hallazgo 3: con el servicio de `HEAD` falla igual. |
| `__tests__/features/stores/branch-limits.dbtest.ts` | **0 pass / 2 fail** | No. Ver el hallazgo 1: con el servicio de `HEAD` falla igual. |
| `__tests__/features/stores/services/branch-store.service.dbtest.ts` | **12/12 `(pass)`, pero el proceso sale con código 127 y sin resumen** | No. Ver el hallazgo 2: con los servicios de `HEAD` falla igual. |

Las líneas `prisma:error … Unique constraint failed` de `branch-store.service` vienen de los tests que prueban los
índices únicos ("the partial unique index backstops…"). Son errores esperados, no fallas.

## Verificación

- `bunx tsc --noEmit`: aparecen los mismos 5 errores de antes, todos en `.next/dev/types/validator.ts` (los genera
  el servidor de desarrollo y apuntan a páginas que no existen). No hay errores nuevos y ninguno tiene que ver con
  cajas, suscripciones ni los servicios de tiendas.
- `bunx eslint __tests__/features/cash-registers/`: limpio. Con `--fix` se corrigió el orden de un import en el
  archivo nuevo.
- La base real nunca se tocó: todo corrió contra `127.0.0.1:54322/lanzate_test`.

## Hallazgos

1. **menor, de antes de la etapa** · `__tests__/features/stores/branch-limits.dbtest.ts`.
   - **Qué pasa.** El test asume que FREE tiene `branchesPerStore` = 3, pero vale 2 desde `4fa55577a`, un commit
     anterior a cajas. El servicio rechaza la "Branch 3" antes de llegar al caso que se quiere probar.
   - **Segundo test.** Espera que `createBranchService` rechace con `errors.store.notFound` una tienda de otro
     dueño. Ese control no está en el servicio: lo hace la acción (`requireStoreAccessForAction`), como dice el
     JSDoc del servicio. En esta corrida, encima, termina con
     `Transaction API error: Unable to start a transaction in the given time`, que se encadena con la falla anterior.
   - **Por qué no es de la etapa.** Con `create-branch.service.ts` de `HEAD` falla exactamente igual. El archivo se
     restauró enseguida.
   - **Propuesta.** Una rama aparte `fix/stale-db-tests-stores`, como sugiere `agent-os/test-database.md`. Los
     límites son zona compartida con Arturo.
2. **menor, de antes de la etapa** · `__tests__/features/stores/services/branch-store.service.dbtest.ts`.
   - **Qué pasa.** Los 12 tests imprimen `(pass)`, pero el proceso termina con código 127 sin imprimir el resumen,
     y `run-db-tests.ts` lo cuenta como fallado. Pasa siempre, en cada corrida.
   - **Por qué no es de la etapa.** Con los dos servicios de `HEAD` pasa lo mismo, y se restauraron. Coincide con el
     problema conocido de bun y Prisma con los `afterAll` asíncronos.
   - **Propuesta.** La misma rama aparte.
3. **menor, de antes de la etapa (nuevo en esta vuelta)** ·
   `__tests__/features/stores/data-and-services.dbtest.ts:231` y `:279`.
   - **Qué pasa.** Los tests "should allow PRO user to create up to 5 stores" y "should treat users without
     subscription as FREE (2 store limit)" asumen 5 tiendas para PRO y 2 para FREE. Hoy `ACCOUNT_LIMITS.stores` es
     FREE 1, PRO 3 y ENTERPRISE 10, también desde `4fa55577a`.
   - **Entrada:** crear la 4.ª tienda de un usuario PRO.
   - **Esperado por el test:** que se cree.
   - **Obtenido:** `errors.store.limitReached.pro`, que es lo correcto según los límites actuales. Lo mismo pasa con
     la 2.ª tienda de un usuario sin suscripción (`errors.store.limitReached.free`).
   - **Por qué no es de la etapa.** Esta etapa no tocó `stores` en `ACCOUNT_LIMITS`. Reemplacé temporalmente
     `create-store.service.ts` por el de `HEAD` y fallan los mismos 2 tests (10 pass / 2 fail). Restauré el archivo
     y `git diff --stat` volvió a mostrar las mismas +13/−1 líneas de la etapa.
   - **Propuesta.** La misma rama `fix/stale-db-tests-stores`.

Ninguno de los tres es bloqueante para la etapa. Ninguno de los tests nuevos encontró un error en el código de la
app.

## Preguntas para el usuario

Ninguna de producto. Sobre los hallazgos 1 a 3: ¿se encaran en una rama `fix/stale-db-tests-stores`, aparte de
cajas? Mi recomendación es que sí, y después de avisarle a Arturo porque son límites por plan.

## Archivos tocados

- `__tests__/features/cash-registers/is-cash-registers-available.test.ts` (nuevo)
- `__tests__/features/cash-registers/get-store-cash-settings.data.test.ts` (nuevo)
- `__tests__/features/cash-registers/blocked-registers-by-plan.test.ts` (nuevo)
- `__tests__/features/cash-registers/account-limits-cash-registers.test.ts` (nuevo)
- `__tests__/features/cash-registers/main-register-on-branch.dbtest.ts` (nuevo)
- `agent-os/specs/2026-11-10-cajas/tasks.md`: estado de la etapa 1 → `lista para QA manual`.
- `agent-os/specs/2026-11-10-cajas/reviews/stage-1-tests-1.md` (este informe).

No quedó modificado ningún archivo de la app. Para diagnosticar los hallazgos 1 a 3 reemplacé
`create-branch.service.ts` y `create-store.service.ts` por su versión de `HEAD` por unos segundos, y los restauré
de inmediato. `git diff --stat` dio lo mismo antes y después.

---

## Prueba manual

La etapa 1 no tiene pantalla: solo hay tablas nuevas, una bandera apagada y la "Caja principal" creada en silencio.
Hoy ningún archivo fuera de `features/cash-registers/` usa la bandera ni lee las cajas, así que lo que se prueba es
que **todo siga igual**. Todo se hace en el servidor que ya tenés levantado y **con el dueño**: la etapa no toca
permisos de empleados.

1. **Alta de sucursal en la tienda de prueba**
   - Entrá como dueño de `lo-de-mauri` y andá a `/es/stores/lo-de-mauri/operations/branches`.
   - Tocá "Nueva sucursal", completá el formulario y guardá.
   - **Tiene que pasar:** la sucursal se crea y aparece en la lista como siempre, sin errores ni avisos nuevos. Si
     el plan no tiene lugar para otra sucursal, tiene que salir el mismo aviso de límite de siempre: eso confirma
     que el límite de sucursales sigue igual.
2. **POS en esa sucursal**
   - Abrí el POS (`/es/new-sale`) en `lo-de-mauri` y elegí la sucursal nueva.
   - **Tiene que pasar:** el POS se ve igual que antes. No hay botones, avisos ni pasos de "abrir caja".
   - Hacé una venta en efectivo y otra con tarjeta. Tienen que cerrarse como siempre y el ticket tiene que salir
     igual que antes.
3. **Alta de tienda**
   - Con una cuenta que todavía tenga lugar para otra tienda (FREE permite 1 y PRO permite 3), creá una tienda
     nueva desde `/es/stores` con el asistente de siempre.
   - **Tiene que pasar:** se crea con su sucursal principal y abre su panel sin errores.
   - Si la cuenta ya está en el límite, tiene que salir el aviso de límite de siempre, sin un error genérico.
4. **Tienda real (fuera de la preview)**
   - En cualquier tienda que no sea `lo-de-mauri`, recorré el panel: inicio, sucursales, empleados (abrí "Invitar
     empleado" y mirá la lista de permisos) y el POS.
   - **Tiene que pasar:** en ningún lado aparece la palabra "caja" ni una opción nueva. Los permisos del diálogo
     son los mismos de antes.
   - Si querés, creá ahí también una sucursal: el resultado tiene que ser el del paso 1.
5. **Otro dispositivo**
   - Repetí el paso 2 desde el celular.
   - **Tiene que pasar:** el POS se ve igual que antes.

No hace falta probar mails, el modo sin conexión ni la tienda pública: esta etapa no tocó esos caminos. Si algo de
lo anterior se ve distinto de antes, o falla crear una tienda o una sucursal, es bloqueante: avisá antes de pasar a
la etapa 2.
