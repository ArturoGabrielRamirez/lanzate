# Etapa 12 · Tests, vuelta 2

Rama `feature/cash-pos-last-orders-and-ticket`, cambios sin commitear (2026-11-14). Esta vuelta diagnostica por qué
`__tests__/features/cash-registers/drawer-scope.dbtest.ts` falló y se colgó cuando el coordinador lo corrió con la
base local ya levantada. No se tocó código de la app ni `supabase/.temp/`.

## Resultado

**LISTO.** La causa era **un error del test**: no eran filas sucias del intento colgado ni un error del código de la
etapa. Lo corregí, y ahora:

| Corrida | Resultado |
|---|---|
| `drawer-scope.dbtest.ts` | 21/21, termina solo en 1,5 s (corrido dos veces seguidas) |
| `later-payments.dbtest.ts` | 22/22 |
| `tsc` | 0 |
| `eslint` sobre el archivo | 0 |

La etapa pasa a `lista para QA manual`. La prueba manual sigue siendo la de `stage-12-tests-1.md`, sin cambios.

## Causa

### Las fallas: los `beforeAll` anidados corrían antes de tiempo

El archivo tenía un `beforeAll` dentro de cada `describe`. Cada uno arrancaba con `resetSales()`, que borra las órdenes
y los turnos de las tiendas del dueño de prueba, y después cargaba sus propias filas. En el log del coordinador
(`scratchpad/drawer.log`) todos los bloques ven **la misma única orden**, `cmwgft4sd001d9sj6fg7vz6g2`:

- es el id más alto de la corrida;
- es la única orden que crea el **último** bloque (el del ticket, la del pago de $99.999).

Es decir: cuando corrieron los tests del primer bloque, el `beforeAll` del último ya había borrado todo lo de los
bloques anteriores y dejado solo lo suyo. Eso explica cada falla:

- **"el alcance es el turno propio"** recibe `{ kind: 'store' }`: el turno abierto del cajero ya no existía. En el
  último bloque el turno abierto es del otro cajero, y el del cajero está cerrado.
- **"las dos sucursales de hoy"**, **"la de las 23:30"** y **"Sin cajas con turno viejo"** reciben solo esa orden: las
  suyas ya se habían borrado.
- **"la tienda fuera de la bandera"** recibe `[]`: su orden también se había borrado.
- **"el otro cajero ve las suyas"** recibe `[]`: tiene turno (el del último bloque), pero ninguna venta en él.

Con bun 1.2.2, en este archivo, los `beforeAll` anidados no corrieron justo antes de los tests de su bloque.
`drawer-scope` es el único archivo de cajas que usa `beforeAll` anidados que borran y vuelven a cargar datos. Los
vecinos (`sale-to-shift`, `cash-shift-close`) cargan todo en un único `beforeAll` de arriba.

### El código de la etapa responde bien

Con los datos que de verdad había en la base, cada resultado del log es el correcto:

- sin turno propio, el alcance es "tienda";
- el cajón no muestra la orden de otra tienda;
- el ticket lee lo congelado.

Ninguna falla apunta a `getPosOrdersScopeData`, `buildPosOrdersWhere` ni las funciones `get-last-orders-*.data.ts`.
Corregido el test, los 21 casos pasan sin tocar la app.

### El cuelgue

El cuelgue no se repitió: después del arreglo, las tres corridas (dos de `drawer-scope` y una de `later-payments`)
terminaron solas, en 3 a 6 segundos.

El archivo nunca tuvo las causas conocidas de cuelgue:

- ni `expect().rejects` contra la base;
- ni consultas en un `afterEach` asíncrono.

La explicación más probable (no confirmada) es la misma causa de arriba. Los `beforeAll` anidados (`resetSales`,
`deleteMany` y `create` en las mismas tablas) se ejecutaban fuera de orden, posiblemente al mismo tiempo que el
`beforeAll` de arriba (`cleanup`, que crea la tienda y los usuarios). Así quedaban borrados y creaciones en carrera
sobre las mismas filas.

El arreglo saca todos los hooks anidados. Quedan solo el `beforeAll` y el `afterAll` de arriba, y la carga de datos
se hace secuencial dentro de los tests.

### Filas del intento colgado

No hizo falta nada aparte. El `beforeAll` de arriba arranca con `cleanup()`, que borra todo lo del dueño de prueba
(`drawer-scope-owner@test.com`): tiendas (incluida la de `CASH_REGISTERS_PREVIEW_STORE_IDS[0]` si quedó a su nombre),
órdenes, pagos, turnos, cajas, movimientos, pagos a proveedor, empleados y usuarios. La primera corrida de esta vuelta
limpió lo que había quedado. Su `afterAll` terminó (exit 0), así que la base de pruebas queda sin filas de este
archivo.

## Qué cambié en el test

`__tests__/features/cash-registers/drawer-scope.dbtest.ts`:

- Saqué los cinco `beforeAll` anidados y el `afterAll` anidado del bloque "Sin cajas", que volvía el modo a
  "Opcional". Ese `afterAll` ya no hace falta, porque cada bloque fija su modo al cargar sus datos.
- Cada bloque arma sus filas con `const seed = once(async () => { … })`. Todos sus tests empiezan con
  `await seed()`: el primero carga los datos y los demás reusan la misma promesa.
- Los tests corren en orden, así que cada bloque limpia y carga justo antes de sus propios casos.
- Hay un comentario en el archivo que explica por qué.
- Los casos y las aserciones no cambiaron.

## Hallazgos

1. **menor** · `__tests__/features/cash-registers/drawer-scope.dbtest.ts` (corregido en esta vuelta)
   - **Qué:** los `beforeAll` anidados que borran y recargan datos no corrieron a su tiempo con bun 1.2.2.
   - **Qué propone:** sumar a `agent-os/test-database.md` (o a la memoria del proyecto) una línea: "en un `*.dbtest.ts`,
     no usar `beforeAll` dentro de un `describe` para limpiar y cargar datos; cargar todo en el `beforeAll` de arriba
     o con una carga por bloque llamada desde los tests". Es documentación, no código de la app.

## Preguntas para el usuario

Ninguna nueva. Sigue en pie la pregunta 1 de `stage-12-tests-1.md` (dos POS abiertos a la vez).

## Archivos tocados

- `__tests__/features/cash-registers/drawer-scope.dbtest.ts`
- `agent-os/specs/2026-11-10-cajas/tasks.md` (`Estado` de la etapa 12: `lista para QA manual`)
- `agent-os/specs/2026-11-10-cajas/reviews/stage-12-tests-2.md` (este informe)
