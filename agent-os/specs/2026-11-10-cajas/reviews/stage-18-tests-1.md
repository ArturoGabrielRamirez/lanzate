# Etapa 18 (Gastos fuera de caja): tests, vuelta 1

Fecha: 2026-11-15. Rama `feature/cash-store-expenses`, sin commits. Revisión de código previa: `reviews/stage-18-code-review-2.md` (`LISTO`).

## Resultado

**BLOQUEADO**, solo por la base de pruebas. Los tests unitarios y de componentes, nuevos y de regresión, pasan. `tsc` no da
errores y `eslint` tampoco. **No encontré errores en el código de la app.** El `dbtest` nuevo está escrito pero no se pudo
correr: la base local (`127.0.0.1:54322`) no responde, porque Docker Desktop está apagado
(`failed to connect to the docker API at npipe:////./pipe/dockerDesktopLinuxEngine`). Hay que levantarla con
`E:\personal-dev\lanzate-testdb\start-test-db.ps1` y repetir la corrida de `test:db` (ver "Cómo cerrar la vuelta").

La etapa queda `en tests` hasta que pase el `dbtest`.

## Tests escritos

### 1. `__tests__/features/cash-registers/store-expense.schema.test.ts` (nuevo, 43 tests)

Es el esquema del gasto que pide tasks.md, más `isStoreReceiptUrl`. El reloj se fija con `setSystemTime` y la URL de
Supabase con `process.env`; los dos se restauran después de cada test.
- **Categoría:** acepta las 5 categorías de egreso. Rechaza `CLOSING_WITHDRAWAL`, las 4 de ingreso, una que no existe y una
  vacía.
- **Monto:** acepta 0,01, dos decimales y `ORDER_MAX_TOTAL` exacto. Rechaza 0, negativos, 3 decimales y el tope + 0,01. Sin
  monto, da `errors.required`.
- **Fecha (decisión de Horacio):**
  - acepta hoy y un día pasado;
  - rechaza mañana y el año que viene con `storeExpenseDateFuture`;
  - una fecha inválida (`2026-02-31`, `2099-13-01`, `15/11/2026`) da **un solo** error, `storeExpenseDateInvalid`, y no
    además "futura";
  - sin fecha, da requerida;
  - **día argentino:** a las 23:30 ART del 15 (02:30 UTC del 16), el 16 sigue siendo futuro y el 15 vale;
  - **"hoy" se calcula en cada validación:** el mismo esquema, ya cargado, rechaza el 16 y lo acepta cuando el reloj pasa
    las 00:05 ART del 16. Lo mismo vale para el esquema del diálogo.
- **Campos opcionales:** si la sucursal, la descripción y la foto vienen vacías, quedan en `null`. Si falta la sucursal,
  es toda la tienda. El motivo es requerido (también si viene solo con espacios) y llega hasta 500. La descripción llega
  hasta 1000. La tienda es requerida.
- **Foto en el esquema:** acepta la URL de esta tienda. Rechaza la de otra tienda, la de otro bucket y un texto que no es
  URL.
- **`storeExpenseFormSchema`:** acepta el formulario completo y comparte las reglas de fecha futura, monto y categoría.
  `NaN`, que es lo que manda el campo vacío, da requerido.
- **`voidStoreExpenseSchema`:** el motivo y el gasto son requeridos, y el motivo llega hasta 500.
- **`isStoreReceiptUrl(url, storeId, supabaseUrl)`:**
  - **Acepta:** la URL real (con `_` y `-` del nanoid) y una con query. Si falta el tercer parámetro, lee
    `NEXT_PUBLIC_SUPABASE_URL`; si esa variable tampoco está, rechaza.
  - **Rechaza:**
    - `http:`;
    - otro host, `<ref>.supabase.co.evil.com` y otro proyecto;
    - la carpeta de otra tienda y `st10` contra `st1`;
    - la carpeta sola, con o sin `/`;
    - `/receipts/` en otra parte del path, el bucket `avatars` y `object/sign`;
    - `../` y `%2e%2e/`;
    - sin tienda, sin URL de Supabase, una ruta relativa y una URL de Supabase inválida.
  - El caso `%2F` (menor 1 de la revisión 2) **no se fija** a propósito: hoy pasa la validación, y si se corrige, el
    test tiene que cambiar.

### 2. `__tests__/features/cash-registers/lock-order/store-expense-lock-order.test.ts` (nuevo, 11 tests, 9.1)

Usa una transacción falsa que anota cada consulta, con el mismo estilo que `admin-lock-order.test.ts`. `fireLog` se
reemplaza por un espía.
- **Con sucursal**, la secuencia exacta es
  `lock_timeout → stores FOR KEY SHARE → branches FOR KEY SHARE → branch.findFirst → storeExpense.create`. El test afirma
  que `isBranchOfStoreData` (`branch.findFirst`, con `{ id, storeId }`) va **después** del bloqueo de la sucursal y
  **antes** del insert. No hay ningún `FOR UPDATE`.
- **Lo que guarda el insert:** `spentAt = 2026-11-15T03:00:00Z`, que es la medianoche argentina, más quién lo cargó y la
  tienda.
- **Historial de actividad:** `STORE_EXPENSE_CREATED` con la categoría, el monto y la sucursal.
- **Sucursal archivada:** rechaza con `errors.branch.notFound` justo después del bloqueo de la sucursal, sin insert y sin
  log. Una sucursal que no existe da el mismo rechazo.
- **Sucursal de otra tienda:** rechaza después del bloqueo y del `findFirst`, sin insert.
- **Sin sucursal:** `tienda → insert`, sin ninguna consulta de `branches`.
- **Anular con éxito:** `tienda → updateMany`, sin `findFirst`. El `where` es
  `{ id, storeId, voidedAt: null }`, y se guardan quién anuló, el motivo y la fecha. Deja el log `STORE_EXPENSE_VOIDED`.
- **Anular cuando el `updateMany` no cambia nada:** hace un `findFirst` en la **misma** transacción (se abre una sola),
  con `{ id, storeId }`. Si el gasto existe, `STORE_EXPENSE_ALREADY_VOIDED`; si no, `STORE_EXPENSE_NOT_FOUND`. En los dos
  casos, sin log.
- **Bandera:** con una tienda fuera de la lista, crear y anular dan `notAvailable` sin abrir la transacción.

### 3. `__tests__/features/cash-registers/store-expense-actions.test.ts` (nuevo, 15 tests, permisos)

Se simulan `requireAuth`, `requireStoreAccessForAction`, los servicios y `store-expense.data`.
- **Crear:**
  - un empleado sin `can_view_reports` queda rechazado antes del servicio, y se pide el acceso con ese permiso;
  - un empleado con el permiso pasa;
  - el dueño siempre pasa, y el actor sale de la sesión;
  - supervisar cajas, operar caja o administrar la tienda **no alcanzan**.
- **Crear, validación:**
  - el servicio recibe lo validado: la sucursal vacía pasa a `null`, la descripción vacía pasa a `null` y las claves de
    más (`createdByUserId`, `voidedAt`) se descartan;
  - la sucursal y la foto de la tienda llegan tal cual;
  - una fecha futura da `storeExpenseDateFuture` sin llamar al servicio;
  - `CLOSING_WITHDRAWAL`, el monto 0 y la foto de otra tienda se rechazan sin llamar al servicio;
  - un error del servicio (sucursal archivada) vuelve como error de la acción.
- **Anular:**
  - un empleado sin el permiso queda rechazado;
  - con el permiso, el servicio recibe **la tienda leída en el servidor**, aunque el cliente mande otra, y el motivo
    recortado;
  - el dueño siempre puede;
  - si el gasto es de una tienda donde no tiene permiso, se pide el acceso a **esa** tienda y se rechaza;
  - un gasto que no existe da `storeExpenseNotFound` sin pedir acceso;
  - sin motivo, lo rechaza el esquema.

### 4. `__tests__/features/cash-registers/store-expense-components.test.tsx` (nuevo, 25 tests)

Usa `render-with-intl`. `MediaField` se reemplaza por un sustituto que escribe el valor del campo (`local`, `uploading` o
`uploaded`). Las acciones, `deleteMediaFiles` y `sonner` son espías. El reloj está fijado en las 23:30 ART del 15.
- **`StoreExpenseDialog`:**
  - el campo de la foto es `MediaField` con `name="receipt"`, `uploadType: 'receipt'`, `entityId = storeId` y la cámara
    habilitada;
  - la fecha arranca en `2026-11-15` (el día argentino, aunque en UTC ya sea el 16) y tiene `max="2026-11-15"`;
  - las categorías son las 5 de egreso, sin el retiro al cierre. Las sucursales son "Toda la tienda" y las de la tienda;
  - **registrar:** "Toda la tienda" se manda como `branchId: null`, junto con la URL de la foto subida. Se llama a
    `onDone` y el diálogo cierra **sin borrar** la foto;
  - con sucursal y sin foto, manda el id de la sucursal y `receiptUrl: null`. El monto se escribe con coma (`1500,5`);
  - si el servidor da error, el diálogo queda abierto, sin `onDone`, y muestra un aviso;
  - una fecha futura muestra el error del campo y no llega a la acción;
  - **con la foto subiendo:** no manda y avisa `receiptUploading`;
  - **con la foto en `uploading` o en `local`:** "Cancelar" no cierra ni borra, y avisa. Escape tampoco cierra;
  - **cancelar con la foto ya subida:** se llama a `deleteMediaFiles([{ url, uploadType: 'receipt' }])` y el diálogo
    cierra;
  - cancelar sin foto cierra y no borra nada.
- **`StoreExpenseList`:**
  - un gasto vigente muestra la categoría, "Toda la tienda" y el monto. "Anular" llama a `onVoid` con el gasto. Sin foto,
    no aparece el botón del comprobante;
  - **un gasto anulado** sale tachado (la categoría y el monto), con el badge "Anulado" y "Motivo de la anulación: …", y
    sin "Anular";
  - con foto, aparece "Ver comprobante".
- **`VoidStoreExpenseDialog`:**
  - sin motivo, no anula;
  - con motivo, manda `{ expenseId, reason }`, recarga y cierra;
  - con "ya anulado" o "no existe", recarga y cierra, porque la lista estaba vieja;
  - con otro error, queda abierto y no recarga.
- **`BalancePageContent`:**
  - "Nuevo gasto" abre el diálogo;
  - si hay gastos, se ve la lista, y "Anular" abre el diálogo de anulación;
  - con filtro de caja o de cajero, la lista se oculta;
  - sin gastos, no hay lista.

### 5. `__tests__/features/cash-registers/store-expenses.dbtest.ts` (nuevo, 14 tests, **no ejecutado**)

Cumple las reglas de los `dbtest`:
- usa un dueño propio (`cash-store-expenses-owner@test.com`). La tienda principal tiene el id fijo de la bandera, como
  todos los `dbtest` de cajas, y la otra tienda tiene un id generado;
- la limpieza filtra **siempre** por el mail del dueño, en `beforeAll` y `afterAll`;
- ninguna consulta corre en un `afterEach`;
- los errores se leen con un helper `try/catch`;
- cada bloque carga sus datos con `once()` desde su primer test, no con un `beforeAll` anidado (por lo que pasó con bun
  1.2.2).

Casos:
- **Crear:**
  - **sin sucursal:** guarda `branchId = null`, el monto, `spentAt = 03:00Z` del día, el creador, la descripción y la
    foto, y deja el log `STORE_EXPENSE_CREATED` (se espera en un bucle con tope, porque se escribe después de la
    transacción);
  - **con sucursal:** el gasto queda en esa sucursal;
  - **sucursal archivada:** `errors.branch.notFound`, sin filas nuevas;
  - **sucursal de otra tienda:** el mismo rechazo, sin filas nuevas en ninguna de las dos tiendas;
  - **carrera con un archivado (spec §8):** una transacción toma la sucursal `FOR UPDATE`, el gasto arranca y espera, y
    el archivado pone `deletedAt` y confirma. Se juntan con `Promise.allSettled`: el archivado se cumple, el gasto se
    rechaza con `notFound`, y la invariante es que no queda ningún gasto en esa sucursal.
- **Balance según la categoría (criterio de terminado):**
  - **con costos:** las líneas de gasto son exactamente `STORE_EXPENSE`, `SALARY_ADVANCE` y `OTHER_EXPENSE` con
    `source: 'OUTSIDE'` y signo negativo, y el total es la suma. El bloque de información tiene `SUPPLIER_PAYMENT`
    (`INFO_ALREADY_IN_COST`) y `OWNER_WITHDRAWAL` (`INFO_CASH_OUT`), los dos `OUTSIDE`;
  - **sin costos:** ninguna línea de gasto, y el bloque de información igual;
  - **flujo:** la suma incluye los 5 gastos del período y deja afuera el del día 9. La lista viene ordenada del día más
    nuevo al más viejo, con "Toda la tienda" (`branchName = null`), la sucursal y la foto;
  - **filtro de sucursal:** solo los gastos de Centro; el de toda la tienda queda afuera;
  - otra tienda no ve ninguno.
- **Anular:**
  - deja de restar y de sumar, sigue en la lista con `voidedAt` y el motivo, y deja el log `STORE_EXPENSE_VOIDED`;
  - anular de nuevo da `STORE_EXPENSE_ALREADY_VOIDED` y no pisa el motivo;
  - un gasto de otra tienda (o uno que no existe) anulado desde esta da `storeExpenseNotFound` y el gasto no cambia;
  - **dos anulaciones a la vez** (`Promise.allSettled` de los dos servicios reales): una se cumple y la otra da "ya
    anulado". Queda el motivo de la que ganó.

### 6. `__tests__/features/global/utils/can-manage-media.test.ts` (actualizado)

La aserción vieja (`receipt` con `null` y cualquier usuario → `true`) pasó a la regla `'store'`:
- dueño y empleado de la tienda → `true`;
- alguien de afuera de la tienda → `false`;
- una carpeta que no es una tienda → `false`;
- sin carpeta → `false`.

"Solo pide iniciar sesión" queda únicamente para `payment-qr`.

## Corridas

| Comando | Resultado |
|---|---|
| `bun run test store-expense can-manage-media` (los 5 archivos nuevos o tocados) | 5/5 archivos, 106 tests, 0 fallas |
| `bun run test cash-registers activity-log can-manage-media` (lista previa: 58 archivos, ningún `.integration.`) | **58/58 archivos, 878 tests, 0 fallas**. Incluye los del balance de la etapa 17 (`balance-components`, `balance-filters`, `balance-page-guard`, `build-balance-csv`, `compute-balance-result`, `balance-flow`), todos los `lock-order/` y los 5 de `activity-log` |
| `bun run test media input-field` (10 archivos, ningún `.integration.`) | 6/10. Fallan solo los 4 que ya fallan en `dev`: `use-media-manager` (2), `use-discard-unsaved-media-on-close` (3), `use-store-media-slot` (7) y `media-manager-dialogs` (3). No son de esta etapa |
| `TEST_DATABASE_URL=… bun run test:db store-expenses` (lista previa: solo `store-expenses.dbtest.ts`) | **No conecta:** `P1001 Can't reach database server`, y Docker Desktop está apagado. dbtests escritos, no ejecutados |
| `bunx tsc --noEmit` | 0 errores en todo el repo |
| `bunx eslint` sobre los 6 archivos de test | sin errores ni advertencias |

## Hallazgos

1. **bloqueante (de entorno, no de código)**, `__tests__/features/cash-registers/store-expenses.dbtest.ts`. **No se pudo
   correr el `dbtest` de la etapa.**
   - **Qué pasa:** la base de pruebas local no responde, porque Docker Desktop está apagado.
   - **Por qué importa:** quedan sin ejecutar los casos que pide tasks.md (con y sin sucursal, sucursal archivada, anulado
     fuera del balance), el criterio de terminado contra filas reales y las dos carreras.
   - **Qué propongo:** levantar la base con `start-test-db.ps1` y correr
     `TEST_DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:54322/lanzate_test" bun run test:db store-expenses`.
     Si la tabla `store_expenses` todavía no está en la base de pruebas, primero hay que aplicarle las migraciones
     (`PRISMA_DIRECT_URL=… bunx prisma migrate deploy`, leyendo que diga `127.0.0.1:54322`).
2. **menor (ya conocido)**, `features/cash-registers/utils/is-store-receipt-url.ts:28-33`. Un `%2F` pasa la validación
   (revisión 2, menor 1). No lo fijé en un test. Si no se corrige, conviene anotarlo en `HALLAZGOS.md`.
3. **menor (ya conocido)**, `features/cash-registers/components/balance/store-expense-dialog.tsx:59`. El `max` de la
   fecha se calcula al abrir el diálogo (revisión 2, menor 2). El test fija lo que pasa hoy al abrir, y el servidor
   valida "hoy" en cada llamada, que también está probado.

No encontré errores en el código de la app.

## Prueba manual

Se hace en el servidor que ya tenés levantado, en la tienda `lo-de-mauri`, en
`/stores/lo-de-mauri/analytics/balance` (con el prefijo de idioma si tu servidor lo usa, por ejemplo `/es/...`).
Necesitás:
- el dueño;
- un empleado **con** "Ver reportes";
- un empleado **sin** "Ver reportes";
- una foto cualquiera (un ticket);
- un celular con cámara.

### A. Camino feliz y foto (dueño, en la compu)
1. Entrá como dueño a Balance y tocá **"Nuevo gasto"** (está al lado de "Exportar CSV").
   - Se abre "Nuevo gasto fuera de caja".
   - Sucursal: "Toda la tienda".
   - Fecha: hoy.
2. Completá Categoría "Gastos del local", Monto `300.000`, Motivo "Alquiler de noviembre", y subí una foto en "Foto del
   comprobante".
   - Mientras sube, tocá **Cancelar**: el diálogo **no** se cierra y aparece "Esperá a que termine de subirse la foto."
   - Esperá a que la miniatura quede subida.
3. Tocá **"Registrar gasto"**.
   - Aparece "Gasto registrado" y el diálogo se cierra.
   - La página se recarga sola.
4. Pasá a la vista **"Resultado"**, con "con costos y gastos".
   - Aparece la línea "Gastos del local", fuera de caja, con −$ 300.000, y el total baja en esa cifra.
   - Con "sin costos y gastos", esa línea no aparece.
5. Debajo de la vista, en **"Detalle de gastos fuera de caja"**:
   - aparece el gasto con la fecha de hoy y "Toda la tienda", el motivo y $ 300.000;
   - tiene un ícono de imagen ("Ver comprobante").
6. Tocá el ícono: la foto **se ve** en grande.
   - Si sale rota, el bucket `receipts` no es público o falta su host en `next.config`. Copiá la URL de la foto, abrila en
     otra pestaña y verificá que tenga la forma
     `https://<proyecto>.supabase.co/storage/v1/object/public/receipts/<id de la tienda>/...`.

### B. Anular (dueño)
1. En el detalle, tocá **"Anular"** en el gasto del paso A.
   - Se abre "Anular gasto", con la categoría y el monto.
   - Tocá "Anular gasto" sin escribir motivo: pide el motivo.
2. Escribí "Cargado de prueba" y confirmá.
   - Aparece "Gasto anulado" y la página se recarga.
   - En "Resultado" ya no está la línea de −$ 300.000.
   - En "Flujo de caja", el total de gastos fuera de caja bajó.
   - En el detalle, el gasto sigue **tachado**, con el badge "Anulado", "Motivo de la anulación: Cargado de prueba" y sin
     botón "Anular".
3. Abrí la misma página en otra pestaña **antes** de anular otro gasto, anulalo en una pestaña e intentá anularlo en la
   otra.
   - La segunda avisa que ya estaba anulado, cierra el diálogo y recarga la lista.

### C. Categorías, sucursal y cancelar con foto
1. **"Nuevo gasto"** con Sucursal = una sucursal (por ejemplo Centro), Categoría "Pago a proveedor", $ 15.000.
   - En "Resultado" **no resta**: aparece en "Información (no resta)" como fuera de caja.
2. Lo mismo con "Retiro del dueño": va a información, no resta.
3. Lo mismo con "Adelanto de sueldo" y "Otro": restan, cada uno en su línea de fuera de caja.
4. Filtrá por la sucursal Centro.
   - En el detalle se ven solo los gastos de Centro; el de "Toda la tienda" no aparece.
5. Filtrá por una caja o un cajero.
   - El detalle de gastos desaparece, y el bloque de gastos avisa que se ven sin esos filtros.
6. **"Nuevo gasto"**, subí una foto, esperá a que quede subida y tocá **Cancelar** (o Escape).
   - El diálogo cierra.
   - En Supabase Storage → `receipts/<id de la tienda>/`, ese archivo **ya no está**.
7. En la lista de categorías, no aparece "Retiro al cierre" ni ninguna de ingreso.

### D. Fecha futura
1. **"Nuevo gasto"**: en el selector de fecha no se puede elegir mañana.
2. Escribí mañana a mano en el campo y tocá "Registrar gasto".
   - El navegador (o el formulario) lo rechaza y no se crea nada.
3. Opcional, con DevTools: sacale el atributo `max` al input de fecha, poné mañana y registrá.
   - Tiene que salir "La fecha del gasto no puede ser posterior a hoy.", y no aparece ningún gasto.
4. Una fecha pasada (por ejemplo, hace 3 días) se registra y aparece en ese día, si el período la incluye.

### E. Celular y cámara
1. En el celular, entrá como dueño a Balance y tocá **"Nuevo gasto"**: abre como panel desde abajo (drawer).
2. En "Foto del comprobante", tocá el botón de **cámara**.
   - Pide permiso y abre la cámara trasera.
3. Sacá la foto del ticket: queda subida en la miniatura.
4. Registrá el gasto y abrí "Ver comprobante" en el celular: la foto se ve.
5. Volvé a la compu y recargá Balance: el gasto está, con su foto.

### F. Permisos
1. **Empleado con "Ver reportes":** entra a Balance, crea un gasto con foto y lo anula. Todo funciona igual que con el
   dueño.
2. **Empleado sin "Ver reportes"** (sacáselo en Empleados y volvé a entrar con él):
   - entrar a `/stores/lo-de-mauri/analytics/balance` da **404**;
   - el menú o la tarjeta de Analíticas no lleva al balance.
3. (Opcional) Con el empleado sin permiso, cualquier llamada a crear o anular la rechaza el servidor. Esto ya está
   cubierto por los tests unitarios.

### G. Sin conexión
1. Con Balance abierto, abrí "Nuevo gasto", completalo y poné el navegador en **modo avión** (DevTools → Network →
   Offline).
2. Tocá "Registrar gasto".
   - Aparece un error y el diálogo **queda abierto**, con los datos.
   - No se crea nada. Los gastos fuera de caja no se encolan sin conexión; eso es de la etapa 19, y solo para turnos.
3. Volvé a tener conexión y registrá de nuevo: se crea **uno solo**.
4. Sin conexión, subir una foto falla y la miniatura queda en error. Podés cerrar el diálogo, y no queda ningún archivo
   en Storage.

### H. Historial de actividad
1. En la página de actividad de la tienda, aparecen "Gasto fuera de caja registrado" y "Gasto fuera de caja anulado"
   (con el texto en español), con su usuario.

## Cómo cerrar la vuelta

1. `E:\personal-dev\lanzate-testdb\start-test-db.ps1`.
2. `TEST_DATABASE_URL="postgresql://postgres:postgres@127.0.0.1:54322/lanzate_test" bun run test:db store-expenses`.
3. Si pasa, la etapa queda `lista para QA manual` con estos pasos. Si falla, decidir si el error está en el test o en el
   código (en ese caso, se le devuelve al implementador).

## Archivos tocados

- `__tests__/features/cash-registers/store-expense.schema.test.ts` (nuevo)
- `__tests__/features/cash-registers/lock-order/store-expense-lock-order.test.ts` (nuevo)
- `__tests__/features/cash-registers/store-expense-actions.test.ts` (nuevo)
- `__tests__/features/cash-registers/store-expense-components.test.tsx` (nuevo)
- `__tests__/features/cash-registers/store-expenses.dbtest.ts` (nuevo, no ejecutado)
- `__tests__/features/global/utils/can-manage-media.test.ts` (aserción de `receipt` actualizada a la regla `'store'`)
- `agent-os/specs/2026-11-10-cajas/reviews/stage-18-tests-1.md` (este informe)
