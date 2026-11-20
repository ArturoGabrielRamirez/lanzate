# Etapa 14b · revisión de código 1

Fecha: 2026-11-13. Rama `feature/cash-branch-store-lifecycle` (desde `dev` v0.107.10), cambios sin commitear.
Persona a cargo: Arturo.

## Resultado

**CON OBSERVACIONES.** Un hallazgo importante (falta revalidar la pantalla de Cajas en las dos acciones de archivar
sucursal) y diez menores. Sin bloqueantes. La etapa queda `en revisión`.

## Qué se verificó

- `bunx tsc --noEmit`: sin errores (ni en `features/` ni en `__tests__/`).
- `bunx eslint` sobre los 21 archivos de la etapa: 0 errores y 1 aviso, anterior a la etapa
  (`force-close-abandoned-stores.service.ts:81`, la interfaz `ForceCloseAbandonedStoresResult` en un servicio).
- Tests unitarios que tenían que seguir pasando, corridos uno por uno: `delete-store-service.test.ts` (8),
  `delete-store-action.test.ts` (3) y `action-wrapper.test.ts` (14). Pasan los tres. Ninguno toca la base.
- No se corrió ningún `dbtest` ni `*.integration.test.ts`: los de la etapa los escribe y corre el tester.

## Los siete puntos pedidos

### 1. Orden de bloqueos: correcto

- **Archivar sucursal y transferir la principal y archivar.** La primera sentencia de las dos transacciones es
  `lockStoreForCashData` (tienda `KEY SHARE`, T26). Después `lockBranchesForUpdate`, el chequeo de órdenes, los bloqueos
  de S7 (lecturas simples) y, al final, `archiveBranchCashRegistersData` (un `UPDATE`, o sea `NO KEY UPDATE`, nunca
  `FOR UPDATE` sobre `cash_registers`). Antes de la transacción las acciones solo leen. `setBranchAsMainData` y
  `deleteBranchData` no vuelven a tomar la tienda, así que no hay subida de `KEY SHARE` a `FOR UPDATE`.
- **Que el `UPDATE` de las cajas no quede esperando en un ciclo.** Seguí cada camino que puede tener una caja sin tener
  la sucursal: cerrar un turno y el cierre sin conteo de una baja (el turno sigue `OPEN` para la lectura de S7, que
  rechaza antes de tocar cajas), retirar efectivo (si hay efectivo, S7 rechaza; si no hay, el retiro no tiene qué
  retirar) y pagar un pendiente (necesita un turno abierto). Abrir, aportar, asignar un pendiente, renombrar y archivar
  caja toman la sucursal `KEY SHARE` antes que la caja: o terminaron antes o esperan al archivado.
- **Cerrar tienda.** Tienda `FOR UPDATE` como antes; el turno abierto y lo que queda (efectivo, pendientes) son lecturas
  simples detrás de ese bloqueo. Toda apertura toma la tienda `KEY SHARE` primero, así que la lectura es estable.
- **Cierre automático.** `autoCloseStoreCashShiftsService` corre **antes** de la transacción de la tienda, con una
  transacción por turno (`runCashLifecycleTransactionData`: `SET LOCAL lock_timeout`, tienda `KEY SHARE`, y
  `autoCloseCashShiftService` toma caja → turno y relee el estado). Adentro de la transacción de la tienda, después del
  `FOR UPDATE` y del chequeo de `deletedAt`, `hasOpenCashShiftsData` relee: si queda un turno, devuelve `false` y la
  tienda se reintenta en la próxima corrida (T16). Con la tienda en `FOR UPDATE` no se toca ninguna caja ni turno.

### 2. Sin la bandera de cajas

Lo que cambia en una tienda sin la bandera es exactamente lo que declaró el implementador, con una corrección:

- Archivar sucursal (los dos servicios): toma la tienda `KEY SHARE` (espera hasta 10 s si en ese instante se cierra la
  tienda, se crea una sucursal o se cambia la principal), usa `STOCK_TRANSACTION_OPTIONS` y marca `deletedAt` en las
  cajas de la sucursal. Los bloqueos de S7 no leen nada.
- Cerrar tienda y cierre automático: **nada cambia**. No leen cajas, no cierran turnos, y **siguen con las opciones de
  transacción por defecto** (5 s y 2 s). El informe del implementador decía que los cuatro servicios usan
  `STOCK_TRANSACTION_OPTIONS`: solo lo usan los dos de sucursal (hallazgo 3).
- El resultado de `deleteStoreService` no suma claves (`...{}`), y la `metadata` de `STORE_DELETED` es igual que antes.

**El cambio de 5 s / 2 s a 20 s / 5 s en los dos servicios de sucursal es correcto y está en alcance:** 4.0 lo pide
para cada fila de su tabla y "Archivar sucursal" es una de ellas; es lo mismo que se aceptó en la 14a para empleados.
Además corrige una incoherencia que ya existía: con 5 s de transacción y 10 s de `lock_timeout`, una espera de 6 s por
la sucursal moría con el error de transacción vencida de Prisma (genérico) y no con el de bloqueo. El costo: una
transacción de archivado lenta (por ejemplo, un traslado de mucho stock) puede retener la sucursal `FOR UPDATE` hasta
20 s en vez de 5 s, y en ese rato las ventas del POS de esa sucursal (y de la de destino) esperan, hasta 10 s, y si no
alcanza reciben "Hay otra operación en curso". Antes ese archivado fallaba a los 5 s. Lo considero aceptable.

### 3. `action-wrapper.ts`: correcto

- **Va antes de las ramas de Prisma y no adentro de `normalizePrismaError`, y está bien.** Leí el cliente de Prisma
  7.2.0 (`node_modules/@prisma/client/runtime/client.js`) y el adaptador (`@prisma/adapter-pg/dist/index.js`): el
  adaptador no tiene un caso para `55P03` y lo entrega como `kind: 'postgres'` con `originalCode` y `code`. Una consulta
  cruda lo recibe como `PrismaClientKnownRequestError` `P2010` con `meta.driverAdapterError.cause`; una consulta de
  modelo recibe el error del adaptador **tal cual**, que no es un `PrismaClientKnownRequestError`. Adentro de
  `normalizePrismaError` el segundo caso se perdería. `isLockTimeoutError` lee las dos formas, más `code` directo y el
  texto como último recurso. Falta confirmarlo con una base real (lo cubre el `dbtest` del tester).
- **No se pisa con otros códigos.** Los errores de negocio son `Error` con una clave `errors.*` en el mensaje: no tienen
  `code`, `cause` ni el texto de Postgres. `P2002` (SKU, turno ya abierto) sigue por `normalizePrismaError`. No hay
  ningún `NOWAIT` ni `SKIP LOCKED` en `features/`, `app/` ni `lib/` (que también dan `55P03`), y nadie más lee ese código.
- **Cola sin conexión de ventas.** `classifySyncError` manda a "revisión" solo `errors.order.*`, `errors.store.*`,
  `errors.branch.*` y los textos de stock y variantes; `errors.cashRegisters.busy` cae en "reintentar". Antes de la
  etapa el mismo error llegaba como `global.prisma.operationFailed` o como el texto crudo de Postgres, que también
  caían en "reintentar": no cambia la decisión.
- Vale para todas las acciones de la app. Lo que no pasa por `actionWrapper` (crons, webhooks, rutas de `app/api`) no
  cambia.

### 4. Falta de `SET LOCAL lock_timeout = '10s'` en los cuatro servicios de tiendas: alcanza con `lib/prisma.ts`

`lib/prisma.ts:16` pone `lock_timeout=10000ms` en cada conexión del pool, el mismo valor que pediría el `SET LOCAL`. No
cambia el comportamiento, y agregarlo obligaría a escribir Prisma crudo en dos servicios que hoy no lo tienen o a sumar
otro archivo de datos. No lo pido. Queda anotado como diferencia con 4.0 en `spec.md`, igual que las de las etapas 8a y
8b. Dos consecuencias (hallazgo 4): el JSDoc de `cash-locks.data.ts:79-81` dice que **todas** las transacciones de la
tabla lo corren, y ya no es cierto; y el test de orden de 9.1 no tiene que esperar esa línea en estos cuatro caminos.

Queda una duda que no es de esta etapa: si `PRISMA_DATABASE_URL` apunta a un pooler en modo transacción, las `options`
de arranque de la conexión podrían no aplicarse y el único tope real sería el `SET LOCAL`. No leí `.env`. Conviene que
el `dbtest` del bloqueo vencido se pruebe también una vez contra la conexión real (pregunta 3).

### 5. Convenciones: bien en lo nuevo

- Prisma solo en `*.data.ts` en todo lo nuevo. `auto-close-store-cash-shifts.service.ts` abre su transacción con
  `runCashLifecycleTransactionData` (un `data` que recibe la función, como `runEmployeeLifecycleTransactionData`).
- Los seis `data` nuevos tienen una función por archivo y tipan `tx` con `PrismaTransactionClient`.
- Tipos nuevos en `types/cash-registers.types.ts`; constantes en `constants/`; ninguna interfaz ni constante suelta en
  los servicios nuevos ni en el diálogo. Imports con `@/`. Textos en `es.json` y `en.json`, al lado de sus hermanos.
- Los cuatro servicios de tiendas siguen con `prisma.$transaction` directo, como ya estaban.

### 6. Zonas ajenas

Archivos tocados que 11.1 no nombraba, todos necesarios; los sumé a la tabla de 11.1:
- `features/stores/actions/get-branch-cash-blockers.action.ts` (**nuevo**). El plan decía sumar los bloqueos de caja en
  `get-branch-has-open-orders.action.ts`; se hizo una acción hermana y la existente no se tocó. Es mejor así: la
  existente devuelve un booleano y cambiarle la forma rompía a su llamador.
- `features/stores/components/delete-branch-dialog.tsx` (11.1 decía "su diálogo", sin nombre).
- `features/global/utils/lock-timeout-error.ts` (nuevo) y `features/global/constants/transaction.constants.ts`.
- `messages/*.json`: `errors.store.hasOpenCashShifts`, tres claves en `errors.branch.*` y cinco en el diálogo.
- Faltan, por el hallazgo 1: `features/stores/actions/delete-branch.action.ts` y
  `transfer-main-and-delete-branch.action.ts`. Ya quedaron en 11.1, marcados como pendientes de la corrección.

### 7. Diálogo y resultado nuevo de `deleteStoreService`

- `deleteStoreService` devuelve `{ subdomain, name, unresolvedBatchItems, ...cashLeftovers }` y `cashLeftovers` es `{}`
  sin la bandera: no hay claves nuevas, ni siquiera con valor `undefined`. El `toEqual` de `delete-store-service.test.ts`
  pasa. `delete-store.action.ts` arma la `metadata` con una copia de `unresolvedBatchItems`, igual en contenido, y no
  manda `metadata` si no hay nada. `delete-store-action.test.ts` pasa.
- El diálogo suma una cuarta llamada al `Promise.all`. Si falla, sigue el flujo de siempre y el servicio rechaza al
  confirmar. Sin la bandera la acción responde "nada bloquea" sin leer. El paso nuevo usa `Item` y `Button` globales.
  No tiene test propio.

## Hallazgos

### 1. Importante · `features/stores/actions/delete-branch.action.ts:94` y `transfer-main-and-delete-branch.action.ts:88`

**Qué está mal:** las dos acciones ahora archivan las cajas de la sucursal, pero solo revalidan
`STORES_REVALIDATE_DASHBOARD_PATH`. La pantalla de Cajas puede seguir mostrando la sucursal archivada y sus cajas hasta
que alguien recargue. Es lo que la nota de la etapa 6 dejó "para la etapa que los conecta", y lo mismo que se pidió en
la 14a (decisión del coordinador).

**Qué tiene que cambiar el implementador:** en los dos archivos, importar `CASH_REGISTERS_SCREEN_ROUTE_PATTERN` de
`@/features/cash-registers/constants/cash-registers-routes.constants` y agregar, al lado del `revalidatePath` que ya
está y sin ninguna condición:

```ts
revalidatePath(CASH_REGISTERS_SCREEN_ROUTE_PATTERN, 'page');
```

### 2. Menor · `features/cash-registers/services/auto-close-store-cash-shifts.service.ts:29`

**Qué está mal:** `listOpenCashShiftsOfStoreData` está fuera del `try`. Si esa lectura falla, la excepción corta el
cron entero y no se cierra ninguna de las tiendas que faltaban. El cron ya tenía ese problema con su propia transacción
(`docs/store-delete.md`, hallazgo 98, abierto); esto le suma un punto de falla, solo para tiendas con la bandera.

**Qué propone:** meter la lectura en un `try` que registre y vuelva. La relectura adentro de la transacción de la
tienda ya cubre el caso (si quedó un turno, esa tienda no se cierra en esa corrida).

### 3. Menor · `features/stores/services/delete-store.service.ts:111` y `force-close-abandoned-stores.service.ts:105`

**Qué está mal:** 4.0 pide `STOCK_TRANSACTION_OPTIONS` en todas las filas de su tabla y estos dos caminos siguen con
5 s. El informe del implementador dice que los cuatro servicios lo usan. Con 5 s de transacción y 10 s de
`lock_timeout`, una espera de más de 5 s por la tienda termina con el error genérico de Prisma y no con `busy`.

**Qué propone:** dejarlo así. Es el comportamiento de antes, estos caminos tienen la tienda en `FOR UPDATE` (frenan
todas las ventas de la tienda) y conviene que sean cortos. Quedó anotado en `spec.md`. Corregir el informe.

### 4. Menor · `features/cash-registers/data/cash-locks.data.ts:79-81`

**Qué está mal:** el JSDoc dice que todas las transacciones de la tabla corren `SET LOCAL lock_timeout = '10s'` y
`STOCK_TRANSACTION_OPTIONS`. No es cierto para archivar sucursal (sin `SET LOCAL`), cerrar tienda ni la transacción de
la tienda del cierre automático (ni uno ni otro).

**Qué propone:** una línea en ese JSDoc con las excepciones, que remita a "Lo que cambió al implementar" de `spec.md`.

### 5. Menor · `features/global/utils/action-wrapper.ts:77` y `features/cash-registers/constants/messages.ts:36`

**Qué está mal:** la clave que ve cualquier acción de la app ante un bloqueo vencido se llama
`errors.cashRegisters.busy` y la constante vive en cajas. El texto ya es neutro; el nombre confunde.

**Qué propone:** nada en esta etapa (la tarea aprobada por Horacio nombra esa clave). Si se renombra, que sea a una
clave de la raíz de `errors`, cuidando que no empiece con `errors.order.`, `errors.store.` ni `errors.branch.`, porque
`classifySyncError` la mandaría a "revisión".

### 6. Menor · `messages/es.json` y `en.json` (`errors.branch.hasOpenCashShifts`, `errors.store.hasOpenCashShifts`, `cashBlockerOpenShifts`)

**Qué está mal:** dicen "Cerralos desde el POS". Desde el POS cada uno cierra solo su turno; el dueño no puede cerrar
el de otra persona hasta la etapa 13 (cerrar un turno ajeno desde Cajas). Hoy el dueño tiene que pedirle a cada cajero
que cierre.

**Qué propone:** dejarlo y, en la etapa 13, cambiar los tres textos para que nombren también la pantalla de Cajas.

### 7. Menor · `features/stores/actions/get-branch-cash-blockers.action.ts:32`

**Qué está mal:** chequea acceso a la tienda pero no un permiso, así que cualquier empleado puede saber si una sucursal
tiene turnos abiertos, efectivo o pendientes (tres booleanos, sin montos). Es igual que sus hermanas
(`getBranchHasOpenOrdersAction`, `getBranchStockSummaryAction`), y sí verifica que la sucursal sea de esa tienda.

**Qué propone:** pasar `'can_manage_branches'` a `requireStoreAccessForAction`, que es el permiso del diálogo que la
llama. Si se prefiere mantenerla igual a las hermanas, dejarlo.

### 8. Menor · `features/stores/components/delete-branch-dialog.tsx:254-279`

**Qué está mal:** tres bloques `Item` iguales salvo la condición y el texto.

**Qué propone:** armar la lista de textos y recorrerla con un `map`.

### 9. Menor · `features/cash-registers/data/has-open-cash-shifts.data.ts:14` y `get-branch-cash-blockers.data.ts:27`

**Qué está mal:** miran solo `status = OPEN`. Cuando la etapa 19 empiece a escribir turnos `CONFLICT`, un turno en ese
estado no va a frenar ni el archivado ni el cierre de la tienda.

**Qué propone:** nada ahora; anotado para la etapa 19 en `HALLAZGOS.md`.

### 10. Menor · `features/cash-registers/services/auto-close-store-cash-shifts.service.ts:41-49`

**Qué está mal:** el aviso `SHIFT_AUTO_CLOSED` del cierre automático lleva como actor al dueño, que ya está anonimizado,
y es de una tienda que se cierra segundos después. Hoy solo escribe en el historial. Con la etapa 15 ese `kind` va a
mandar notificaciones y un mail.

**Qué propone:** nada ahora; que la etapa 15 decida si `AUTO_STORE_CLOSED` avisa a alguien. Anotado en `HALLAZGOS.md`.

### 11. Menor · `tasks.md`, tarea agregada el 2026-11-13

**Qué está mal:** la tarea dice "en `normalizePrismaError`" y la traducción quedó antes de las ramas de Prisma. Es lo
correcto (punto 3), pero difería del texto.

**Qué propone:** ya anotado en `tasks.md` y en `spec.md`. Avisarle a Horacio, que aprobó la tarea con el otro texto.

## Las dos preguntas de producto abiertas: riesgo técnico de cada opción

### (1) Los bloqueos de caja, ¿solo en tiendas con la bandera (así quedó) o siempre?

- **Solo con la bandera.** Sin la bandera no se puede abrir un turno ni mover efectivo, así que no debería haber nada
  que frenar. El riesgo es una tienda que **sale** de la lista de prueba con un turno abierto, efectivo o un pendiente:
  se podría archivar la sucursal (con sus cajas) o cerrar la tienda con un turno `OPEN` colgado, sin aviso. Hoy solo
  pasa si alguien edita la constante a mano.
- **Siempre.** Tres lecturas más por archivado y una más por cierre de tienda, en todas las tiendas reales, para un
  resultado que hoy es siempre "nada". El riesgo es el inverso: si una tienda sin la bandera tiene datos de caja
  viejos, el archivado se rechaza con un mensaje que manda a una pantalla que esa tienda no ve, y "Retirar efectivo"
  responde `notAvailable`. Queda trabada y solo se destraba a mano en la base.
- Cuando `CASH_REGISTERS_RELEASED` pase a `true`, las dos opciones son la misma.

### (2) Archivar las cajas de la sucursal, ¿también sin la bandera (así quedó) o solo con ella?

- **Siempre.** Un `UPDATE` más en cada archivado de las tiendas reales, sobre filas que nadie más toca (sin turnos, con
  `lastClosedCash = 0`), detrás de la sucursal en `FOR UPDATE`: no puede esperar a nadie. Es tan irreversible como el
  archivado de la sucursal. El estado queda coherente (toda caja activa está en una sucursal activa).
- **Solo con la bandera.** Las tiendas reales acumularían cajas activas en sucursales archivadas. Cuando la bandera se
  prenda, esas cajas existirían para toda consulta que filtre por `deletedAt` de la caja y no por el de la sucursal. La
  pantalla de Cajas parte de las sucursales activas y no las mostraría, pero cada lectura nueva tendría que acordarse,
  o haría falta un script de limpieza antes de prender. Es el mismo estado que ya tienen las 5 cajas de tiendas cerradas
  de la etapa 1, pero creciendo con cada archivado.
- No encontré ningún riesgo de bloqueos ni de datos en la opción que quedó.

## Preguntas para el usuario

1. **Bloqueos de caja al archivar una sucursal y al cerrar la tienda:** (a) solo en tiendas con la bandera, como
   quedó; (b) siempre. **Recomendación: (a).**
2. **Archivar las cajas de una sucursal archivada en tiendas sin la bandera:** (a) sí, como quedó; (b) solo con la
   bandera. **Recomendación: (a).**
3. **Para Horacio o Arturo, de criterio:** ¿`PRISMA_DATABASE_URL` es una conexión directa o un pooler en modo
   transacción? Si es un pooler, conviene confirmar una vez que los 10 s de `lib/prisma.ts` se aplican de verdad.
   (a) confirmarlo antes de prender la bandera para todos; (b) no hacer nada. **Recomendación: (a).**

## Documentación puesta al día

- `tasks.md`: casillas de la etapa verificadas; la del aviso previo y la de `action-wrapper` con una nota de cómo
  quedaron; una casilla nueva sin marcar para el hallazgo 1. `Estado: en revisión`.
- `spec.md`: bloque "Etapa 14b" en "Lo que cambió al implementar"; fila de 11.1 con los archivos sumados.
- `HALLAZGOS.md`: entradas de esta revisión; el hueco de `busy` de las etapas 3 y 14a pasa a "resuelto, falta el
  `dbtest`".
- `docs/branch-delete.md` y `docs/store-delete.md`: notas con fecha y enlace al spec.
- `agent-os/refactor-log.md`: sin fila. La etapa no agrega ni reemplaza componentes; el paso nuevo del diálogo usa
  `Item` y `Button` globales.

## Archivos tocados por esta revisión

- `agent-os/specs/2026-11-10-cajas/reviews/stage-14b-code-review-1.md` (nuevo)
- `agent-os/specs/2026-11-10-cajas/tasks.md`
- `agent-os/specs/2026-11-10-cajas/spec.md`
- `agent-os/specs/2026-11-10-cajas/HALLAZGOS.md`
- `docs/branch-delete.md`
- `docs/store-delete.md`
